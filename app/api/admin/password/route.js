import { apiError, noStoreJson, readJson } from "@/lib/api-response";
import { changeAdminPassword, clearSessionCookie } from "@/lib/admin-auth";

export async function PUT(request) {
  try {
    await changeAdminPassword(await readJson(request, 8_192), request);
    return noStoreJson({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie(request) } });
  } catch (error) {
    return apiError(error, request);
  }
}
