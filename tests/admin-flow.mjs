import { readFile } from "node:fs/promises";
import { generateTotp } from "../lib/auth-crypto.js";

const base = process.env.TEST_BASE_URL || "http://localhost:3000";
const vars = Object.fromEntries((await readFile(new URL("../.dev.vars", import.meta.url), "utf8")).split(/\r?\n/).filter(Boolean).map(line => line.split(/=(.*)/s).slice(0, 2)));
const account = { name: "Teste Administrativo", email: "admin-flow@toldotintas.local", password: "Teste-Seguro-Admin-123!", activationToken: vars.ADMIN_SETUP_TOKEN };

async function api(path, { method = "GET", body, cookie, csrf, form } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      Origin: base,
      ...(form ? {} : body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrf ? { "x-csrf-token": csrf } : {})
    },
    body: form || (body ? JSON.stringify(body) : undefined)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${payload.error || "erro"}`);
  return { payload, response };
}

const invalidSetup = await fetch(base + "/api/admin/setup", {
  method: "POST",
  headers: { Origin: base, "Content-Type": "application/json" },
  body: JSON.stringify({ ...account, password: "curta" })
});
const invalidPayload = await invalidSetup.json();
if (invalidSetup.status !== 400 || !invalidPayload.error?.toLowerCase().includes("senha")) {
  throw new Error("A validação de senha não retornou uma mensagem clara.");
}

const setup = await api("/api/admin/setup", { method: "POST", body: account });
const confirmation = await api("/api/admin/setup/confirm", { method: "POST", body: { activationToken: vars.ADMIN_SETUP_TOKEN, code: await generateTotp(setup.payload.secret) } });
const cookie = confirmation.response.headers.get("set-cookie").split(";")[0];
const csrf = confirmation.payload.csrfToken;
if (confirmation.payload.admin.role !== "owner") throw new Error("A primeira conta não foi definida como proprietária.");
if (confirmation.payload.recoveryCodes.length !== 8) throw new Error("Códigos de recuperação não foram criados.");

const workspace = await api("/api/admin/data", { cookie });
const collaboratorAccount = { name: "Colaborador Teste", email: "colaborador-flow@toldotintas.local", password: "Colaborador-Seguro-123!" };
const invite = await api("/api/admin/collaborators", {
  method: "POST",
  body: { email: collaboratorAccount.email, password: account.password, code: await generateTotp(setup.payload.secret) },
  cookie,
  csrf
});
if (!invite.payload.token || invite.payload.invitation.email !== collaboratorAccount.email) throw new Error("O convite do colaborador não foi criado.");

const invitedSetup = await api("/api/admin/invite", {
  method: "POST",
  body: { token: invite.payload.token, name: collaboratorAccount.name, password: collaboratorAccount.password }
});
const invitedConfirmation = await api("/api/admin/invite/confirm", {
  method: "POST",
  body: { token: invite.payload.token, code: await generateTotp(invitedSetup.payload.secret) }
});
const collaboratorCookie = invitedConfirmation.response.headers.get("set-cookie").split(";")[0];
const collaboratorCsrf = invitedConfirmation.payload.csrfToken;
if (invitedConfirmation.payload.admin.role !== "editor") throw new Error("O colaborador recebeu permissão incorreta.");
if (invitedConfirmation.payload.recoveryCodes.length !== 8) throw new Error("O colaborador não recebeu códigos de recuperação.");
await api("/api/admin/data", { cookie: collaboratorCookie });

const denied = await fetch(base + "/api/admin/collaborators", {
  headers: { Origin: base, Cookie: collaboratorCookie, "x-csrf-token": collaboratorCsrf }
});
if (denied.status !== 403) throw new Error("O colaborador conseguiu gerenciar outras contas.");

const access = await api("/api/admin/collaborators", { cookie });
if (access.payload.admins.length !== 2 || access.payload.admins.filter(item => item.role === "owner").length !== 1) {
  throw new Error("A lista de acessos não contém proprietário e colaborador.");
}
const original = workspace.payload.draft;
const changed = JSON.parse(JSON.stringify(original));
changed.footer.slogan = "Alteração temporária do teste administrativo.";
await api("/api/admin/data", { method: "PUT", body: changed, cookie, csrf });
const beforePublish = await api("/api/site");
if (beforePublish.payload.site.footer.slogan === changed.footer.slogan) throw new Error("O rascunho apareceu antes de ser publicado.");
await api("/api/admin/publish", { method: "POST", cookie, csrf });
const afterPublish = await api("/api/site");
if (afterPublish.payload.site.footer.slogan !== changed.footer.slogan) throw new Error("A publicação não atualizou a loja.");

const imageBytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+XQoXWQAAAABJRU5ErkJggg==", "base64");
const form = new FormData();
form.append("image", new File([imageBytes], "teste.png", { type: "image/png" }));
const upload = await api("/api/admin/media", { method: "POST", form, cookie, csrf });
if (!upload.payload.url.startsWith("/api/media/site/")) throw new Error("A imagem não foi armazenada.");

await api("/api/admin/data", { method: "PUT", body: original, cookie, csrf });
await api("/api/admin/publish", { method: "POST", cookie, csrf });
await api("/api/admin/logout", { method: "POST", cookie: collaboratorCookie, csrf: collaboratorCsrf });
const collaborator = access.payload.admins.find(item => item.role === "editor");
await api("/api/admin/collaborators", {
  method: "DELETE",
  body: { adminId: collaborator.id, password: account.password, code: await generateTotp(setup.payload.secret) },
  cookie,
  csrf
});
const accessAfterRemoval = await api("/api/admin/collaborators", { cookie });
if (accessAfterRemoval.payload.admins.length !== 1) throw new Error("O acesso removido continuou ativo.");

await api("/api/admin/logout", { method: "POST", cookie, csrf });

const login = await api("/api/admin/login", { method: "POST", body: { email: account.email, password: account.password, code: await generateTotp(setup.payload.secret) } });
if (!login.payload.csrfToken) throw new Error("Novo login não criou uma sessão.");

console.log("Fluxo administrativo completo: OK");
