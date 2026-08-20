import { cloneDefaultSiteData } from "./site-defaults.js";
import { getRuntimeEnv } from "./runtime-env.js";

const LOCAL_DATA_PATH = "data/site-data.json";
const LOCAL_MEDIA_PATH = "data/uploads";
const MAX_WRITE_RETRIES = 8;

function initialState() {
  const site = cloneDefaultSiteData();
  return {
    version: 2,
    published: site,
    draft: JSON.parse(JSON.stringify(site)),
    publishedAt: new Date().toISOString(),
    draftUpdatedAt: new Date().toISOString(),
    admin: null,
    admins: [],
    invitations: [],
    sessions: [],
    attempts: {},
    audit: []
  };
}

function normalizeState(value) {
  const fallback = initialState();
  if (!value || typeof value !== "object") return fallback;
  const legacyAdmin = value.admin && typeof value.admin === "object"
    ? { ...value.admin, role: "owner", active: value.admin.active !== false }
    : null;
  const hasOwner = Array.isArray(value.admins) && value.admins.some(item => item?.role === "owner");
  const admins = Array.isArray(value.admins)
    ? value.admins.map((admin, index) => ({
      ...admin,
      role: admin.role === "owner" || (!index && !hasOwner) ? "owner" : "editor",
      active: admin.active !== false
    }))
    : legacyAdmin ? [legacyAdmin] : [];
  return {
    ...fallback,
    ...value,
    version: 2,
    admin: null,
    admins,
    invitations: Array.isArray(value.invitations) ? value.invitations.slice(-100) : [],
    published: value.published || fallback.published,
    draft: value.draft || value.published || fallback.draft,
    sessions: Array.isArray(value.sessions) ? value.sessions : [],
    attempts: value.attempts && typeof value.attempts === "object" ? value.attempts : {},
    audit: Array.isArray(value.audit) ? value.audit.slice(-100) : []
  };
}

async function d1Database() {
  const env = await getRuntimeEnv();
  return env.SITE_DB && typeof env.SITE_DB.prepare === "function" ? env.SITE_DB : null;
}

async function readD1Snapshot(db) {
  let row = await db.prepare("SELECT data FROM app_state WHERE id = 1").first();
  if (!row?.data) {
    const raw = JSON.stringify(initialState());
    await db.prepare("INSERT INTO app_state (id, data, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO NOTHING")
      .bind(raw, new Date().toISOString()).run();
    row = await db.prepare("SELECT data FROM app_state WHERE id = 1").first();
  }
  if (!row?.data) throw new Error("Nao foi possivel inicializar o armazenamento do site.");
  return { raw: row.data, state: normalizeState(JSON.parse(row.data)) };
}

async function compareAndSwapD1(db, previousRaw, state) {
  const nextRaw = JSON.stringify(normalizeState(state));
  const result = await db.prepare("UPDATE app_state SET data = ?, updated_at = ? WHERE id = 1 AND data = ?")
    .bind(nextRaw, new Date().toISOString(), previousRaw).run();
  return Number(result?.meta?.changes || 0) === 1;
}

async function localModules() {
  const [fs, path] = await Promise.all([import("node:fs/promises"), import("node:path")]);
  return { fs, path };
}

async function readLocalState() {
  const { fs, path } = await localModules();
  const target = path.resolve(LOCAL_DATA_PATH);
  try {
    return normalizeState(JSON.parse(await fs.readFile(target, "utf8")));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    const state = initialState();
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, JSON.stringify(state, null, 2), { encoding: "utf8", mode: 0o600 });
    return state;
  }
}

async function writeLocalState(state) {
  const { fs, path } = await localModules();
  const target = path.resolve(LOCAL_DATA_PATH);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, JSON.stringify(state, null, 2), { encoding: "utf8", mode: 0o600 });
}

export async function readAppState() {
  const db = await d1Database();
  if (!db) return readLocalState();
  return (await readD1Snapshot(db)).state;
}

export async function writeAppState(state) {
  const normalized = normalizeState(state);
  const db = await d1Database();
  if (!db) {
    await writeLocalState(normalized);
    return normalized;
  }
  for (let attempt = 0; attempt < MAX_WRITE_RETRIES; attempt += 1) {
    const snapshot = await readD1Snapshot(db);
    if (await compareAndSwapD1(db, snapshot.raw, normalized)) return normalized;
  }
  throw new Error("Conflito ao salvar os dados. Tente novamente.");
}

export async function mutateAppState(mutator) {
  const db = await d1Database();
  if (!db) {
    const state = await readLocalState();
    const result = await mutator(state);
    await writeLocalState(state);
    return result;
  }
  for (let attempt = 0; attempt < MAX_WRITE_RETRIES; attempt += 1) {
    const snapshot = await readD1Snapshot(db);
    const result = await mutator(snapshot.state);
    if (await compareAndSwapD1(db, snapshot.raw, snapshot.state)) return result;
  }
  throw new Error("Conflito ao salvar os dados. Tente novamente.");
}

export async function getPublishedSite() {
  return (await readAppState()).published;
}

export async function getAdminWorkspace({ includeAudit = false } = {}) {
  const state = await readAppState();
  return {
    draft: state.draft,
    published: state.published,
    draftUpdatedAt: state.draftUpdatedAt,
    publishedAt: state.publishedAt,
    audit: includeAudit ? state.audit.slice(-20).reverse() : []
  };
}

export async function saveDraft(data, actor) {
  return mutateAppState(state => {
    state.draft = data;
    state.draftUpdatedAt = new Date().toISOString();
    addAudit(state, actor, "Rascunho salvo");
    return { draftUpdatedAt: state.draftUpdatedAt };
  });
}

export async function publishDraft(actor) {
  return mutateAppState(state => {
    state.published = JSON.parse(JSON.stringify(state.draft));
    state.publishedAt = new Date().toISOString();
    addAudit(state, actor, "Alterações publicadas");
    return { publishedAt: state.publishedAt, published: state.published };
  });
}

export function addAudit(state, actor, action) {
  state.audit.push({ actor: actor || "Sistema", action, at: new Date().toISOString() });
  state.audit = state.audit.slice(-100);
}

function validMediaKey(key) {
  return /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,180}$/.test(key) && !key.includes("..") && !key.startsWith("/");
}

export async function putMedia(key, bytes, contentType) {
  if (!validMediaKey(key)) throw new Error("Nome de arquivo inválido.");
  const env = await getRuntimeEnv();
  if (env.SITE_MEDIA && typeof env.SITE_MEDIA.put === "function") {
    await env.SITE_MEDIA.put(key, bytes, { httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" } });
    return;
  }
  const { fs, path } = await localModules();
  const target = path.resolve(LOCAL_MEDIA_PATH, key);
  const root = path.resolve(LOCAL_MEDIA_PATH);
  if (!target.startsWith(`${root}${path.sep}`)) throw new Error("Nome de arquivo inválido.");
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, new Uint8Array(bytes));
  await fs.writeFile(`${target}.type`, contentType, "utf8");
}

export async function getMedia(key) {
  if (!validMediaKey(key)) return null;
  const env = await getRuntimeEnv();
  if (env.SITE_MEDIA && typeof env.SITE_MEDIA.get === "function") {
    const object = await env.SITE_MEDIA.get(key);
    if (!object) return null;
    return { body: object.body, contentType: object.httpMetadata?.contentType || "application/octet-stream", etag: object.httpEtag };
  }
  const { fs, path } = await localModules();
  const target = path.resolve(LOCAL_MEDIA_PATH, key);
  const root = path.resolve(LOCAL_MEDIA_PATH);
  if (!target.startsWith(`${root}${path.sep}`)) return null;
  try {
    const [body, contentType] = await Promise.all([
      fs.readFile(target),
      fs.readFile(`${target}.type`, "utf8").catch(() => "application/octet-stream")
    ]);
    return { body, contentType, etag: null };
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
