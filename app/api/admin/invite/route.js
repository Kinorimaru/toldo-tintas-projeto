import { apiError, noStoreJson, readJson } from "@/lib/api-response";
import { beginInvitationSetup } from "@/lib/admin-auth";

export async function POST(request) {
  try {
    return noStoreJson(await beginInvitationSetup(await readJson(request, 16_384), request), { status: 201 });
  } catch (error) {
    return apiError(error, request);
  }
}
