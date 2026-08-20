import { apiError, noStoreJson } from "@/lib/api-response";
import { requireAdmin } from "@/lib/admin-auth";
import { publishDraft } from "@/lib/site-store";

export async function POST(request) {
  try {
    const { admin } = await requireAdmin(request, { csrf: true });
    return noStoreJson({ ok: true, ...(await publishDraft(admin.email)) });
  } catch (error) {
    return apiError(error, request);
  }
}
