import { apiError, noStoreJson } from "@/lib/api-response";
import { getAdminStatus } from "@/lib/admin-auth";
import { storageStatus } from "@/lib/site-store";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const [status, storage] = await Promise.all([getAdminStatus(request), storageStatus()]);
    return noStoreJson({ ...status, storage });
  } catch (error) {
    return apiError(error);
  }
}
