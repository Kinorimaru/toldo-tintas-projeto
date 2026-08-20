import { apiError, noStoreJson, readJson } from "@/lib/api-response";
import { regenerateRecoveryCodes } from "@/lib/admin-auth";

export async function POST(request) {
  try {
    const recoveryCodes = await regenerateRecoveryCodes(await readJson(request, 8_192), request);
    return noStoreJson({ recoveryCodes });
  } catch (error) {
    return apiError(error, request);
  }
}
