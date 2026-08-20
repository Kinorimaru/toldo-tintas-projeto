import { NextResponse } from "next/server";

const buckets = new Map();
const WINDOW_MS = 60_000;
const LIMIT = 60;

function securityHeaders(response) {
  const production = process.env.NODE_ENV === "production";
  response.headers.set("Content-Security-Policy", [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join("; "));
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  if (production) response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  return response;
}

export function middleware(request) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const now = Date.now();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const key = `${ip}:${request.nextUrl.pathname}`;
    const current = buckets.get(key);
    if (!current || now - current.started > WINDOW_MS) buckets.set(key, { count: 1, started: now });
    else {
      current.count += 1;
      if (current.count > LIMIT) {
        return securityHeaders(NextResponse.json({ error: "Muitas solicitações. Tente novamente em instantes." }, { status: 429, headers: { "Retry-After": "60" } }));
      }
    }
  }
  return securityHeaders(NextResponse.next());
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
