import { apiError, noStoreJson, readJson } from "@/lib/api-response";
import {
  createCollaboratorInvite,
  listCollaborators,
  removeCollaborator,
  revokeCollaboratorInvite
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    return noStoreJson(await listCollaborators(request));
  } catch (error) {
    return apiError(error, request);
  }
}

export async function POST(request) {
  try {
    const result = await createCollaboratorInvite(await readJson(request, 8_192), request);
    return noStoreJson(result, { status: 201 });
  } catch (error) {
    return apiError(error, request);
  }
}

export async function DELETE(request) {
  try {
    const input = await readJson(request, 8_192);
    if (input.invitationId) await revokeCollaboratorInvite(input, request);
    else await removeCollaborator(input, request);
    return noStoreJson({ ok: true });
  } catch (error) {
    return apiError(error, request);
  }
}
