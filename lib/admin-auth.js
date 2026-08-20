import {
  createOtpAuthUrl, createRecoveryCodes, createTotpSecret, decryptSecret, encryptSecret,
  hashPassword, hashRecoveryCode, passwordNeedsUpgrade, randomToken, sha256, timingSafeEqual, verifyPassword, verifyRecoveryCode, verifyTotp
} from "./auth-crypto.js";
import { getRequiredSecret } from "./runtime-env.js";
import { addAudit, mutateAppState, readAppState } from "./site-store.js";
import { validateAdminIdentity, validatePassword } from "./site-validation.js";

export const SESSION_COOKIE = "tt_admin_session";
const SESSION_MS = 12 * 60 * 60 * 1000;
const INVITATION_MS = 72 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ACCOUNT_ATTEMPTS = 8;
const MAX_IP_ATTEMPTS = 30;
const MAX_ATTEMPT_BUCKETS = 2_000;
const MAX_ADMINS = 20;
const MAX_SESSIONS_PER_ADMIN = 5;
const MAX_TOTAL_SESSIONS = MAX_ADMINS * MAX_SESSIONS_PER_ADMIN;

function cookieValue(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}
function publicAdmin(admin) {
  return { id: admin.id, name: admin.name, email: admin.email, role: admin.role === "owner" ? "owner" : "editor" };
}
function configuredOwner(state) {
  return state.admins.find(admin => admin.role === "owner" && admin.active !== false && admin.totpEnabled);
}
function activeInvitation(state, tokenHash) {
  const now = Date.now();
  return state.invitations.find(invitation => !invitation.usedAt && invitation.expiresAt > now && timingSafeEqual(invitation.tokenHash, tokenHash));
}
function invitationEmail(input) {
  return validateAdminIdentity({ name: "Convite", email: input.email }).email;
}
export function sessionCookie(token, request, maxAge = Math.floor(SESSION_MS / 1000)) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return SESSION_COOKIE + "=" + encodeURIComponent(token) + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + maxAge + secure;
}
export function clearSessionCookie(request) { return sessionCookie("", request, 0); }
export function assertSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) throw new AuthError("Origem da solicitação não permitida.", 403);
}
export function assertJsonRequest(request, maxBytes = 262_144) {
  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().startsWith("application/json")) throw new AuthError("Envie os dados em JSON.", 415);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > maxBytes) throw new AuthError("Solicitação muito grande.", 413);
}
export class AuthError extends Error {
  constructor(message, status = 401) { super(message); this.status = status; }
}
async function validActivationToken(token) {
  const configured = await getRequiredSecret("ADMIN_SETUP_TOKEN");
  return timingSafeEqual(await sha256(configured), await sha256(String(token || "")));
}
async function clientKeys(request, email = "") {
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return [
    "ip:" + await sha256(ip),
    "account:" + await sha256(String(email).trim().toLowerCase())
  ];
}

function pruneAttempts(state) {
  const now = Date.now();
  for (const [key, value] of Object.entries(state.attempts)) {
    if (!value || now - Number(value.startedAt || 0) > ATTEMPT_WINDOW_MS) delete state.attempts[key];
  }
  const entries = Object.entries(state.attempts);
  if (entries.length <= MAX_ATTEMPT_BUCKETS) return;
  entries.sort((left, right) => Number(left[1]?.startedAt || 0) - Number(right[1]?.startedAt || 0));
  for (const [key] of entries.slice(0, entries.length - MAX_ATTEMPT_BUCKETS)) delete state.attempts[key];
}
function checkAttempts(state, keys) {
  pruneAttempts(state);
  for (const key of keys) {
    const current = state.attempts[key];
    const limit = key.startsWith("account:") ? MAX_ACCOUNT_ATTEMPTS : MAX_IP_ATTEMPTS;
    if (current && current.count >= limit) {
      const seconds = Math.max(1, Math.ceil((ATTEMPT_WINDOW_MS - (Date.now() - current.startedAt)) / 1000));
      const error = new AuthError("Muitas tentativas. Aguarde alguns minutos e tente novamente.", 429);
      error.retryAfter = seconds;
      throw error;
    }
  }
}
function recordFailure(state, keys) {
  const now = Date.now();
  for (const key of keys) {
    const current = state.attempts[key];
    if (!current || now - current.startedAt > ATTEMPT_WINDOW_MS) state.attempts[key] = { count: 1, startedAt: now };
    else current.count += 1;
  }
  pruneAttempts(state);
}
function cleanSessions(state) {
  const now = Date.now();
  state.sessions = state.sessions.filter(session => session.expiresAt > now);
}
async function createSession(state, admin) {
  const token = randomToken(32);
  const csrfToken = randomToken(24);
  const now = Date.now();
  cleanSessions(state);
  const ownSessions = state.sessions
    .filter(session => session.adminId === admin.id)
    .sort((left, right) => left.createdAt - right.createdAt)
    .slice(-(MAX_SESSIONS_PER_ADMIN - 1));
  state.sessions = state.sessions.filter(session => session.adminId !== admin.id).concat(ownSessions);
  state.sessions.push({ tokenHash: await sha256(token), csrfToken, adminId: admin.id, createdAt: now, expiresAt: now + SESSION_MS });
  state.sessions = state.sessions.slice(-MAX_TOTAL_SESSIONS);
  return { token, csrfToken, expiresAt: now + SESSION_MS };
}
async function verifySensitiveAction(admin, input) {
  if (!await verifyPassword(String(input.password || ""), admin)) throw new AuthError("A senha está incorreta.", 400);
  const secret = await decryptSecret(admin.totpEncrypted);
  if (!await verifyTotp(secret, input.code)) throw new AuthError("Código de autenticação inválido.", 400);
}

export async function getAdminStatus(request) {
  const state = await readAppState();
  const auth = await findSession(state, request);
  return { needsSetup: !configuredOwner(state), authenticated: Boolean(auth), admin: auth ? publicAdmin(auth.admin) : null, csrfToken: auth?.session.csrfToken || null };
}
export async function beginAdminSetup(input, request) {
  assertSameOrigin(request);
  const { name, email } = validateAdminIdentity(input);
  validatePassword(input.password);
  if (!await validActivationToken(input.activationToken)) throw new AuthError("Chave de ativação inválida.", 403);
  const secret = createTotpSecret();
  const password = await hashPassword(input.password);
  const encryptedTotp = await encryptSecret(secret);
  await mutateAppState(state => {
    if (configuredOwner(state)) throw new AuthError("O proprietário já foi configurado.", 409);
    state.admins = state.admins.filter(admin => admin.totpEnabled || admin.role !== "owner");
    const now = new Date().toISOString();
    state.admins.push({
      id: randomToken(16), name, email, role: "owner", active: true,
      passwordHash: password.hash, passwordSalt: password.salt, passwordIterations: password.iterations,
      totpEncrypted: encryptedTotp, totpEnabled: false, recoveryHashes: [], createdAt: now, updatedAt: now
    });
    addAudit(state, email, "Configuração do proprietário iniciada");
  });
  return { secret, otpAuthUrl: createOtpAuthUrl({ secret, email }) };
}
export async function confirmAdminSetup(input, request) {
  assertSameOrigin(request);
  if (!await validActivationToken(input.activationToken)) throw new AuthError("Chave de ativação inválida.", 403);
  let response;
  await mutateAppState(async state => {
    const admin = state.admins.find(item => item.role === "owner" && item.active !== false && !item.totpEnabled);
    if (!admin || configuredOwner(state)) throw new AuthError("Não há configuração pendente.", 409);
    const secret = await decryptSecret(admin.totpEncrypted);
    if (!await verifyTotp(secret, input.code)) throw new AuthError("Código de autenticação inválido.", 400);
    const recoveryCodes = createRecoveryCodes();
    admin.recoveryHashes = await Promise.all(recoveryCodes.map(hashRecoveryCode));
    admin.totpEnabled = true;
    admin.updatedAt = new Date().toISOString();
    const session = await createSession(state, admin);
    addAudit(state, admin.email, "Autenticação em dois fatores ativada");
    response = { session, recoveryCodes, admin: publicAdmin(admin) };
  });
  return response;
}
export async function loginAdmin(input, request) {
  assertSameOrigin(request);
  const email = String(input.email || "").trim().toLowerCase();
  const keys = await clientKeys(request, email);
  const passwordInput = String(input.password || "");
  const outcome = await mutateAppState(async state => {
    checkAttempts(state, keys);
    const admin = state.admins.find(item => item.active !== false && item.totpEnabled && item.email === email);
    const passwordRecord = admin || {
      passwordSalt: "toldo-tintas-login-padding",
      passwordIterations: 600_000,
      passwordHash: "invalid"
    };
    const passwordOk = await verifyPassword(passwordInput, passwordRecord) && Boolean(admin);
    let secondFactorOk = false;
    let usedRecoveryIndex = -1;
    if (passwordOk) {
      const secret = await decryptSecret(admin.totpEncrypted);
      secondFactorOk = await verifyTotp(secret, input.code);
      if (!secondFactorOk) {
        for (let index = 0; index < admin.recoveryHashes.length; index += 1) {
          if (await verifyRecoveryCode(input.code, admin.recoveryHashes[index])) {
            usedRecoveryIndex = index;
            break;
          }
        }
        secondFactorOk = usedRecoveryIndex >= 0;
      }
      if (secondFactorOk) admin.totpEncrypted = await encryptSecret(secret);
    }
    if (!passwordOk || !secondFactorOk) {
      recordFailure(state, keys);
      return { authenticationFailed: true };
    }
    for (const key of keys) delete state.attempts[key];
    if (passwordNeedsUpgrade(admin)) {
      const upgraded = await hashPassword(passwordInput);
      admin.passwordHash = upgraded.hash;
      admin.passwordSalt = upgraded.salt;
      admin.passwordIterations = upgraded.iterations;
      admin.updatedAt = new Date().toISOString();
    }
    if (usedRecoveryIndex >= 0) admin.recoveryHashes.splice(usedRecoveryIndex, 1);
    const session = await createSession(state, admin);
    addAudit(state, admin.email, usedRecoveryIndex >= 0 ? "Login com código de recuperação" : "Login realizado");
    return { session, admin: publicAdmin(admin), recoveryCodesLeft: admin.recoveryHashes.length };
  });
  if (outcome.authenticationFailed) throw new AuthError("E-mail, senha ou código de autenticação inválido.", 401);
  return outcome;
}
async function findSession(state, request) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const session = state.sessions.find(item => item.expiresAt > Date.now() && timingSafeEqual(item.tokenHash, tokenHash));
  if (!session) return null;
  const admin = state.admins.find(item => item.id === session.adminId && item.active !== false && item.totpEnabled);
  return admin ? { session, admin } : null;
}
export async function requireAdmin(request, { csrf = false, role } = {}) {
  const state = await readAppState();
  const auth = await findSession(state, request);
  if (!auth) throw new AuthError("Sua sessão expirou. Entre novamente.", 401);
  if (role && auth.admin.role !== role) throw new AuthError("Somente o proprietário pode realizar esta ação.", 403);
  if (csrf) {
    assertSameOrigin(request);
    const provided = request.headers.get("x-csrf-token") || "";
    if (!timingSafeEqual(provided, auth.session.csrfToken)) throw new AuthError("Proteção da sessão inválida. Recarregue o painel.", 403);
  }
  return { admin: auth.admin, session: auth.session };
}
export async function logoutAdmin(request) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return;
  const tokenHash = await sha256(token);
  await mutateAppState(state => {
    const session = state.sessions.find(item => timingSafeEqual(item.tokenHash, tokenHash));
    const admin = session ? state.admins.find(item => item.id === session.adminId) : null;
    state.sessions = state.sessions.filter(item => !timingSafeEqual(item.tokenHash, tokenHash));
    if (admin) addAudit(state, admin.email, "Sessão encerrada");
  });
}
export async function changeAdminPassword(input, request) {
  const { admin } = await requireAdmin(request, { csrf: true });
  validatePassword(input.newPassword);
  if (!await verifyPassword(String(input.currentPassword || ""), admin)) throw new AuthError("A senha atual está incorreta.", 400);
  const secret = await decryptSecret(admin.totpEncrypted);
  if (!await verifyTotp(secret, input.code)) throw new AuthError("Código de autenticação inválido.", 400);
  const next = await hashPassword(input.newPassword);
  await mutateAppState(state => {
    const current = state.admins.find(item => item.id === admin.id);
    if (!current) throw new AuthError("Conta não encontrada.", 404);
    current.passwordHash = next.hash;
    current.passwordSalt = next.salt;
    current.passwordIterations = next.iterations;
    current.updatedAt = new Date().toISOString();
    state.sessions = state.sessions.filter(session => session.adminId !== current.id);
    addAudit(state, current.email, "Senha alterada; outras sessões encerradas");
  });
}
export async function regenerateRecoveryCodes(input, request) {
  const { admin } = await requireAdmin(request, { csrf: true });
  await verifySensitiveAction(admin, input);
  const recoveryCodes = createRecoveryCodes();
  const hashes = await Promise.all(recoveryCodes.map(hashRecoveryCode));
  await mutateAppState(state => {
    const current = state.admins.find(item => item.id === admin.id);
    if (!current) throw new AuthError("Conta não encontrada.", 404);
    current.recoveryHashes = hashes;
    current.updatedAt = new Date().toISOString();
    addAudit(state, current.email, "Códigos de recuperação renovados");
  });
  return recoveryCodes;
}

export async function listCollaborators(request) {
  const { admin } = await requireAdmin(request, { role: "owner" });
  const state = await readAppState();
  const now = Date.now();
  return {
    admins: state.admins.filter(item => item.active !== false && item.totpEnabled)
      .map(item => ({ ...publicAdmin(item), isCurrent: item.id === admin.id, createdAt: item.createdAt })),
    invitations: state.invitations.filter(item => !item.usedAt && item.expiresAt > now)
      .map(item => ({ id: item.id, email: item.email, role: item.role, expiresAt: item.expiresAt, createdAt: item.createdAt }))
  };
}
export async function createCollaboratorInvite(input, request) {
  const { admin } = await requireAdmin(request, { csrf: true, role: "owner" });
  await verifySensitiveAction(admin, input);
  const email = invitationEmail(input);
  const token = randomToken(32);
  const tokenHash = await sha256(token);
  let invitation;
  await mutateAppState(state => {
    const activeAdmins = state.admins.filter(item => item.active !== false && item.totpEnabled);
    if (activeAdmins.length >= MAX_ADMINS) throw new AuthError("O limite de 20 contas administrativas foi atingido.", 409);
    if (state.admins.some(item => item.active !== false && item.email === email)) throw new AuthError("Já existe uma conta ou cadastro pendente para este e-mail.", 409);
    state.invitations = state.invitations.filter(item => item.email !== email || item.usedAt);
    const now = Date.now();
    invitation = {
      id: randomToken(16), email, role: "editor", tokenHash, expiresAt: now + INVITATION_MS,
      invitedBy: admin.id, createdAt: new Date(now).toISOString(), usedAt: null, pendingAdminId: null
    };
    state.invitations.push(invitation);
    state.invitations = state.invitations.slice(-100);
    addAudit(state, admin.email, "Convite criado para " + email);
  });
  return { token, invitation: { id: invitation.id, email: invitation.email, role: invitation.role, expiresAt: invitation.expiresAt, createdAt: invitation.createdAt } };
}
export async function revokeCollaboratorInvite(input, request) {
  const { admin } = await requireAdmin(request, { csrf: true, role: "owner" });
  await verifySensitiveAction(admin, input);
  await mutateAppState(state => {
    const invitation = state.invitations.find(item => item.id === String(input.invitationId || "") && !item.usedAt);
    if (!invitation) throw new AuthError("Convite não encontrado.", 404);
    invitation.usedAt = Date.now();
    if (invitation.pendingAdminId) state.admins = state.admins.filter(item => item.id !== invitation.pendingAdminId || item.totpEnabled);
    addAudit(state, admin.email, "Convite revogado para " + invitation.email);
  });
}
export async function removeCollaborator(input, request) {
  const { admin } = await requireAdmin(request, { csrf: true, role: "owner" });
  await verifySensitiveAction(admin, input);
  await mutateAppState(state => {
    const target = state.admins.find(item => item.id === String(input.adminId || "") && item.active !== false);
    if (!target) throw new AuthError("Colaborador não encontrado.", 404);
    if (target.role === "owner" || target.id === admin.id) throw new AuthError("A conta do proprietário não pode ser removida.", 409);
    target.active = false;
    target.updatedAt = new Date().toISOString();
    state.sessions = state.sessions.filter(session => session.adminId !== target.id);
    addAudit(state, admin.email, "Acesso removido de " + target.email);
  });
}
export async function beginInvitationSetup(input, request) {
  assertSameOrigin(request);
  const tokenHash = await sha256(String(input.token || ""));
  const state = await readAppState();
  const invitation = activeInvitation(state, tokenHash);
  if (!invitation) throw new AuthError("Este convite é inválido ou expirou.", 403);
  const { name } = validateAdminIdentity({ name: input.name, email: invitation.email });
  validatePassword(input.password);
  const secret = createTotpSecret();
  const password = await hashPassword(input.password);
  const encryptedTotp = await encryptSecret(secret);
  let email;
  await mutateAppState(currentState => {
    const currentInvitation = activeInvitation(currentState, tokenHash);
    if (!currentInvitation) throw new AuthError("Este convite é inválido ou expirou.", 403);
    if (currentState.admins.some(item => item.active !== false && item.totpEnabled && item.email === currentInvitation.email)) throw new AuthError("Já existe uma conta para este e-mail.", 409);
    if (currentInvitation.pendingAdminId) currentState.admins = currentState.admins.filter(item => item.id !== currentInvitation.pendingAdminId || item.totpEnabled);
    const now = new Date().toISOString();
    const pending = {
      id: randomToken(16), inviteId: currentInvitation.id, name, email: currentInvitation.email, role: "editor", active: false,
      passwordHash: password.hash, passwordSalt: password.salt, passwordIterations: password.iterations,
      totpEncrypted: encryptedTotp, totpEnabled: false, recoveryHashes: [], createdAt: now, updatedAt: now
    };
    currentState.admins.push(pending);
    currentInvitation.pendingAdminId = pending.id;
    email = pending.email;
    addAudit(currentState, email, "Cadastro de colaborador iniciado");
  });
  return { secret, email, otpAuthUrl: createOtpAuthUrl({ secret, email }) };
}
export async function confirmInvitationSetup(input, request) {
  assertSameOrigin(request);
  const tokenHash = await sha256(String(input.token || ""));
  let response;
  await mutateAppState(async state => {
    const invitation = activeInvitation(state, tokenHash);
    if (!invitation || !invitation.pendingAdminId) throw new AuthError("Este convite é inválido, expirou ou não foi iniciado.", 403);
    const admin = state.admins.find(item => item.id === invitation.pendingAdminId && !item.totpEnabled);
    if (!admin) throw new AuthError("Não há cadastro de colaborador pendente.", 409);
    const secret = await decryptSecret(admin.totpEncrypted);
    if (!await verifyTotp(secret, input.code)) throw new AuthError("Código de autenticação inválido.", 400);
    const recoveryCodes = createRecoveryCodes();
    admin.recoveryHashes = await Promise.all(recoveryCodes.map(hashRecoveryCode));
    admin.totpEnabled = true;
    admin.active = true;
    admin.updatedAt = new Date().toISOString();
    invitation.usedAt = Date.now();
    const session = await createSession(state, admin);
    addAudit(state, admin.email, "Colaborador ativado com autenticação em dois fatores");
    response = { session, recoveryCodes, admin: publicAdmin(admin) };
  });
  return response;
}
