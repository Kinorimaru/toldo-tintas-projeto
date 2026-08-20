import { apiError, noStoreJson } from "@/lib/api-response";
import { clearSessionCookie, logoutAdmin, requireAdmin } from "@/lib/admin-auth";

export async function POST(request) {
  try {
    await requireAdmin(request, { csrf: true });
    await logoutAdmin(request);
    return noStoreJson({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie(request) } });
  } catch (error) {
    return apiError(error, request);
  }
}
