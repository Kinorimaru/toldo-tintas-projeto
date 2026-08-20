import { apiError, noStoreJson, readJson } from "@/lib/api-response";
import { loginAdmin, sessionCookie } from "@/lib/admin-auth";

export async function POST(request) {
  try {
    const result = await loginAdmin(await readJson(request, 8_192), request);
    return noStoreJson({ admin: result.admin, csrfToken: result.session.csrfToken, recoveryCodesLeft: result.recoveryCodesLeft }, {
      headers: { "Set-Cookie": sessionCookie(result.session.token, request) }
    });
  } catch (error) {
    return apiError(error, request);
  }
}
