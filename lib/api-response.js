import { NextResponse } from "next/server";
import { AuthError } from "./admin-auth.js";
import { ValidationError } from "./site-validation.js";

export async function readJson(request, maxBytes = 262_144) {
  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().startsWith("application/json")) throw new AuthError("Envie os dados em JSON.", 415);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > maxBytes) throw new AuthError("Solicitação muito grande.", 413);
  try {
    return await request.json();
  } catch {
    throw new AuthError("Os dados enviados são inválidos.", 400);
  }
}

export function noStoreJson(body, init = {}) {
  return NextResponse.json(body, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init.headers || {}) }
  });
}

export function apiError(error) {
  const status = error instanceof AuthError ? error.status : error instanceof ValidationError ? 400 : 500;
  const message = status >= 500 ? "Não foi possível concluir a operação." : error.message;
  if (status >= 500) console.error(error);
  return noStoreJson({ error: message }, {
    status,
    headers: error.retryAfter ? { "Retry-After": String(error.retryAfter) } : undefined
  });
}
