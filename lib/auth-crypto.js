import { getOptionalSecret, getRequiredSecret } from "./runtime-env.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const PASSWORD_ITERATIONS = 600_000;

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

export function randomToken(size = 32) {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(size)));
}

export function timingSafeEqual(left, right) {
  const a = encoder.encode(String(left));
  const b = encoder.encode(String(right));
  let mismatch = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) mismatch |= (a[index % a.length] || 0) ^ (b[index % b.length] || 0);
  return mismatch === 0;
}

export async function sha256(value) {
  return bytesToBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(String(value)))));
}

export async function hashPassword(password, salt = randomToken(18), iterations = PASSWORD_ITERATIONS) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations }, key, 256);
  return { hash: bytesToBase64Url(new Uint8Array(bits)), salt, iterations };
}

export async function verifyPassword(password, record) {
  const candidate = await hashPassword(password, record.passwordSalt, record.passwordIterations);
  return timingSafeEqual(candidate.hash, record.passwordHash);
}

export function passwordNeedsUpgrade(record) {
  return Number(record?.passwordIterations || 0) < PASSWORD_ITERATIONS;
}

function encodeBase32(bytes) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32[(value << (5 - bits)) & 31];
  return output;
}

function decodeBase32(value) {
  const clean = String(value).toUpperCase().replace(/=|\s/g, "");
  let bits = 0;
  let buffer = 0;
  const output = [];
  for (const character of clean) {
    const index = BASE32.indexOf(character);
    if (index < 0) throw new Error("Segredo TOTP inválido.");
    buffer = (buffer << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((buffer >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(output);
}

export function createTotpSecret() {
  return encodeBase32(crypto.getRandomValues(new Uint8Array(20)));
}

export function createOtpAuthUrl({ secret, email, issuer = "Toldo Tintas" }) {
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

async function totpAt(secret, counter) {
  const key = await crypto.subtle.importKey("raw", decodeBase32(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const message = new Uint8Array(8);
  let remaining = BigInt(counter);
  for (let index = 7; index >= 0; index -= 1) {
    message[index] = Number(remaining & 255n);
    remaining >>= 8n;
  }
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  const offset = signature[signature.length - 1] & 15;
  const number = ((signature[offset] & 127) << 24) | (signature[offset + 1] << 16) | (signature[offset + 2] << 8) | signature[offset + 3];
  return String(number % 1_000_000).padStart(6, "0");
}

export async function generateTotp(secret, now = Date.now()) {
  return totpAt(secret, Math.floor(now / 30_000));
}

export async function verifyTotp(secret, code, now = Date.now()) {
  const clean = String(code || "").replace(/\D/g, "");
  if (clean.length !== 6) return false;
  const counter = Math.floor(now / 30_000);
  for (const drift of [-1, 0, 1]) {
    if (timingSafeEqual(await totpAt(secret, counter + drift), clean)) return true;
  }
  return false;
}

async function authSecrets() {
  const current = await getRequiredSecret("AUTH_SECRET");
  const previous = await getOptionalSecret("AUTH_SECRET_PREVIOUS");
  return previous.length >= 24 && previous !== current ? [current, previous] : [current];
}

async function encryptionKey(secret) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const [current] = await authSecrets();
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await encryptionKey(current), encoder.encode(value));
  return `${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(encrypted))}`;
}

export async function decryptSecret(value) {
  const [rawIv, rawData] = String(value).split(".");
  if (!rawIv || !rawData) throw new Error("Segredo protegido inválido.");
  for (const secret of await authSecrets()) {
    try {
      const decrypted = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: base64UrlToBytes(rawIv) },
        await encryptionKey(secret),
        base64UrlToBytes(rawData)
      );
      return decoder.decode(decrypted);
    } catch {
      // Try the previous key during a controlled rotation window.
    }
  }
  throw new Error("Protected secret could not be decrypted.");
}

export function createRecoveryCodes(count = 8) {
  return Array.from({ length: count }, () => {
    const value = crypto.getRandomValues(new Uint8Array(8));
    const code = encodeBase32(value).slice(0, 12);
    return `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}`;
  });
}

export async function hashRecoveryCode(code) {
  const [current] = await authSecrets();
  return sha256(`${current}:${String(code || "").replace(/[^A-Z0-9]/gi, "").toUpperCase()}`);
}

export async function verifyRecoveryCode(code, expectedHash) {
  const normalized = String(code || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  let match = false;
  for (const secret of await authSecrets()) {
    const candidate = await sha256(`${secret}:${normalized}`);
    match = timingSafeEqual(candidate, expectedHash) || match;
  }
  return match;
}
