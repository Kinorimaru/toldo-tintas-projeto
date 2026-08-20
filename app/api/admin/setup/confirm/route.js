import { apiError, noStoreJson, readJson } from "@/lib/api-response";
import { confirmAdminSetup, sessionCookie } from "@/lib/admin-auth";

export async function POST(request) {
  try {
    const result = await confirmAdminSetup(await readJson(request, 8_192), request);
    return noStoreJson({ admin: result.admin, csrfToken: result.session.csrfToken, recoveryCodes: result.recoveryCodes }, {
      status: 201,
      headers: { "Set-Cookie": sessionCookie(result.session.token, request) }
    });
  } catch (error) {
    return apiError(error, request);
  }
}
