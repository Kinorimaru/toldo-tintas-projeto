import {
  createOtpAuthUrl,
  createRecoveryCodes,
  createTotpSecret,
  decryptSecret,
  encryptSecret,
  hashPassword,
  hashRecoveryCode,
  randomToken,
  sha256,
  timingSafeEqual,
  verifyPassword,
  verifyTotp
} from "./auth-crypto.js";
import { getRequiredSecret } from "./runtime-env.js";
import { addAudit, mutateAppState, readAppState } from "./site-store.js";
import { validateAdminIdentity, validatePassword } from "./site-validation.js";

export const SESSION_COOKIE = "tt_admin_session";
const SESSION_MS = 12 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function cookieValue(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export function sessionCookie(token, request, maxAge = Math.floor(SESSION_MS / 1000)) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookie(request) {
  return sessionCookie("", request, 0);
}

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
  constructor(message, status = 401) {
    super(message);
    this.status = status;
  }
}

async function validActivationToken(token) {
  const configured = await getRequiredSecret("ADMIN_SETUP_TOKEN");
  return timingSafeEqual(configured, String(token || ""));
}

function clientKey(request, email = "") {
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${ip}:${String(email).toLowerCase()}`.slice(0, 240);
}

function checkAttempts(state, key) {
  const current = state.attempts[key];
  if (!current) return;
  if (Date.now() - current.startedAt > ATTEMPT_WINDOW_MS) {
    delete state.attempts[key];
    return;
  }
  if (current.count >= MAX_ATTEMPTS) {
    const seconds = Math.max(1, Math.ceil((ATTEMPT_WINDOW_MS - (Date.now() - current.startedAt)) / 1000));
    const error = new AuthError("Muitas tentativas. Aguarde alguns minutos e tente novamente.", 429);
    error.retryAfter = seconds;
    throw error;
  }
}

function recordFailure(state, key) {
  const current = state.attempts[key];
  if (!current || Date.now() - current.startedAt > ATTEMPT_WINDOW_MS) state.attempts[key] = { count: 1, startedAt: Date.now() };
  else current.count += 1;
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
  state.sessions.push({
    tokenHash: await sha256(token),
    csrfToken,
    adminId: admin.id,
    createdAt: now,
    expiresAt: now + SESSION_MS
  });
  return { token, csrfToken, expiresAt: now + SESSION_MS };
}

export async function getAdminStatus(request) {
  const state = await readAppState();
  const auth = await findSession(state, request);
  return {
    needsSetup: !state.admin?.totpEnabled,
    authenticated: Boolean(auth),
    admin: auth ? { name: state.admin.name, email: state.admin.email } : null,
    csrfToken: auth?.session.csrfToken || null
  };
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
    if (state.admin?.totpEnabled) throw new AuthError("O administrador já foi configurado.", 409);
    state.admin = {
      id: randomToken(16),
      name,
      email,
      passwordHash: password.hash,
      passwordSalt: password.salt,
      passwordIterations: password.iterations,
      totpEncrypted: encryptedTotp,
      totpEnabled: false,
      recoveryHashes: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    addAudit(state, email, "Configuração do administrador iniciada");
  });
  return { secret, otpAuthUrl: createOtpAuthUrl({ secret, email }) };
}

export async function confirmAdminSetup(input, request) {
  assertSameOrigin(request);
  if (!await validActivationToken(input.activationToken)) throw new AuthError("Chave de ativação inválida.", 403);
  let response;
  await mutateAppState(async state => {
    if (!state.admin || state.admin.totpEnabled) throw new AuthError("Não há configuração pendente.", 409);
    const secret = await decryptSecret(state.admin.totpEncrypted);
    if (!await verifyTotp(secret, input.code)) throw new AuthError("Código de autenticação inválido.", 400);
    const recoveryCodes = createRecoveryCodes();
    state.admin.recoveryHashes = await Promise.all(recoveryCodes.map(hashRecoveryCode));
    state.admin.totpEnabled = true;
    state.admin.updatedAt = new Date().toISOString();
    const session = await createSession(state, state.admin);
    addAudit(state, state.admin.email, "Autenticação em dois fatores ativada");
    response = { session, recoveryCodes, admin: { name: state.admin.name, email: state.admin.email } };
  });
  return response;
}

export async function loginAdmin(input, request) {
  assertSameOrigin(request);
  const email = String(input.email || "").trim().toLowerCase();
  const key = clientKey(request, email);
  let response;
  await mutateAppState(async state => {
    checkAttempts(state, key);
    const admin = state.admin;
    const passwordOk = Boolean(admin?.totpEnabled) && email === admin.email && await verifyPassword(String(input.password || ""), admin);
    let secondFactorOk = false;
    let usedRecoveryIndex = -1;
    if (passwordOk) {
      const secret = await decryptSecret(admin.totpEncrypted);
      secondFactorOk = await verifyTotp(secret, input.code);
      if (!secondFactorOk) {
        const recoveryHash = await hashRecoveryCode(input.code);
        usedRecoveryIndex = admin.recoveryHashes.findIndex(hash => timingSafeEqual(hash, recoveryHash));
        secondFactorOk = usedRecoveryIndex >= 0;
      }
    }
    if (!passwordOk || !secondFactorOk) {
      recordFailure(state, key);
      throw new AuthError("E-mail, senha ou código de autenticação inválido.", 401);
    }
    delete state.attempts[key];
    if (usedRecoveryIndex >= 0) admin.recoveryHashes.splice(usedRecoveryIndex, 1);
    const session = await createSession(state, admin);
    addAudit(state, admin.email, usedRecoveryIndex >= 0 ? "Login com código de recuperação" : "Login realizado");
    response = { session, admin: { name: admin.name, email: admin.email }, recoveryCodesLeft: admin.recoveryHashes.length };
  });
  return response;
}

async function findSession(state, request) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const session = state.sessions.find(item => item.expiresAt > Date.now() && timingSafeEqual(item.tokenHash, tokenHash));
  if (!session || !state.admin || session.adminId !== state.admin.id) return null;
  return { session, admin: state.admin };
}

export async function requireAdmin(request, { csrf = false } = {}) {
  const state = await readAppState();
  const auth = await findSession(state, request);
  if (!auth) throw new AuthError("Sua sessão expirou. Entre novamente.", 401);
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
    state.sessions = state.sessions.filter(session => !timingSafeEqual(session.tokenHash, tokenHash));
    if (state.admin) addAudit(state, state.admin.email, "Sessão encerrada");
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
    state.admin.passwordHash = next.hash;
    state.admin.passwordSalt = next.salt;
    state.admin.passwordIterations = next.iterations;
    state.admin.updatedAt = new Date().toISOString();
    state.sessions = state.sessions.filter(session => session.adminId !== state.admin.id);
    addAudit(state, state.admin.email, "Senha alterada; outras sessões encerradas");
  });
}

export async function regenerateRecoveryCodes(input, request) {
  const { admin } = await requireAdmin(request, { csrf: true });
  if (!await verifyPassword(String(input.password || ""), admin)) throw new AuthError("A senha está incorreta.", 400);
  const secret = await decryptSecret(admin.totpEncrypted);
  if (!await verifyTotp(secret, input.code)) throw new AuthError("Código de autenticação inválido.", 400);
  const recoveryCodes = createRecoveryCodes();
  const hashes = await Promise.all(recoveryCodes.map(hashRecoveryCode));
  await mutateAppState(state => {
    state.admin.recoveryHashes = hashes;
    addAudit(state, state.admin.email, "Códigos de recuperação renovados");
  });
  return recoveryCodes;
}
