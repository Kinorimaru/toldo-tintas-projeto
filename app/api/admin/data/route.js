import { apiError, noStoreJson, readJson } from "@/lib/api-response";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminWorkspace, saveDraft } from "@/lib/site-store";
import { validateSiteData } from "@/lib/site-validation";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { admin } = await requireAdmin(request);
    return noStoreJson(await getAdminWorkspace({ includeAudit: admin.role === "owner" }));
  } catch (error) {
    return apiError(error, request);
  }
}

export async function PUT(request) {
  try {
    const { admin } = await requireAdmin(request, { csrf: true });
    const data = validateSiteData(await readJson(request, 524_288));
    return noStoreJson({ ok: true, ...(await saveDraft(data, admin.email)) });
  } catch (error) {
    return apiError(error, request);
  }
}
