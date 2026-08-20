import { NextResponse } from "next/server.js";
import { AuthError } from "./admin-auth.js";
import { ValidationError } from "./site-validation.js";

export async function readRequestBytes(request, maxBytes) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declared) && declared > maxBytes) throw new AuthError("Solicitação muito grande.", 413);
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new AuthError("Solicitação muito grande.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

export async function readJson(request, maxBytes = 262_144) {
  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().startsWith("application/json")) throw new AuthError("Envie os dados em JSON.", 415);
  try {
    const bytes = await readRequestBytes(request, maxBytes);
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError("Os dados enviados são inválidos.", 400);
  }
}

export function noStoreJson(body, init = {}) {
  return NextResponse.json(body, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init.headers || {}) }
  });
}

export function apiError(error, request) {
  const status = error instanceof AuthError ? error.status : error instanceof ValidationError ? 400 : 500;
  const message = status >= 500 ? "Não foi possível concluir a operação." : error.message;
  if (status >= 500 || [401, 403, 429].includes(status)) {
    const event = {
      event: status >= 500 ? "api.internal_error" : "api.access_denied",
      status,
      method: request?.method || "UNKNOWN",
      path: request ? new URL(request.url).pathname : "unknown",
      cfRay: request?.headers?.get("cf-ray") || null,
      errorType: error?.name || "Error",
      at: new Date().toISOString()
    };
    (status >= 500 ? console.error : console.warn)(JSON.stringify(event));
  }
  return noStoreJson({ error: message }, {
    status,
    headers: error?.retryAfter ? { "Retry-After": String(error.retryAfter) } : undefined
  });
}
