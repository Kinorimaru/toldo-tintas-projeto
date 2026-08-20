import { apiError, noStoreJson } from "@/lib/api-response";
import { getAdminStatus } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    return noStoreJson(await getAdminStatus(request));
  } catch (error) {
    return apiError(error, request);
  }
}
