import { NextResponse } from "next/server";
import { getRuntimeEnv } from "./lib/runtime-env.js";

const SENSITIVE_AUTH_PATHS = new Set([
  "/api/admin/login",
  "/api/admin/setup",
  "/api/admin/setup/confirm",
  "/api/admin/invite",
  "/api/admin/invite/confirm"
]);

function createNonce() {
  return crypto.randomUUID().replaceAll("-", "");
}

function contentSecurityPolicy(nonce) {
  const production = process.env.NODE_ENV === "production";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(production ? ["upgrade-insecure-requests"] : [])
  ].join("; ");
}

function securityHeaders(response, policy) {
  const production = process.env.NODE_ENV === "production";
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  if (production) response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  return response;
}

async function rateLimit(request) {
  const pathname = request.nextUrl.pathname;
  if (!pathname.startsWith("/api/")) return true;
  const env = await getRuntimeEnv();
  const limiter = SENSITIVE_AUTH_PATHS.has(pathname) ? env.AUTH_RATE_LIMITER : env.API_RATE_LIMITER;
  if (!limiter?.limit) return true;
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  try {
    const result = await limiter.limit({ key: `${ip}:${pathname}` });
    return result.success;
  } catch (error) {
    console.error(JSON.stringify({
      event: "rate_limiter.error",
      path: pathname,
      cfRay: request.headers.get("cf-ray") || null,
      errorType: error?.name || "Error",
      at: new Date().toISOString()
    }));
    return true;
  }
}

export async function proxy(request) {
  const nonce = createNonce();
  const policy = contentSecurityPolicy(nonce);
  if (!await rateLimit(request)) {
    return securityHeaders(NextResponse.json(
      { error: "Muitas solicitações. Tente novamente em instantes." },
      { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } }
    ), policy);
  }
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  return securityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), policy);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
