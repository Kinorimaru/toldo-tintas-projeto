import { apiError } from "@/lib/api-response";
import { getMedia } from "@/lib/site-store";

export const dynamic = "force-dynamic";

export async function GET(request, context) {
  try {
    const params = await context.params;
    const key = Array.isArray(params.key) ? params.key.join("/") : String(params.key || "");
    const media = await getMedia(key);
    if (!media) return new Response("Imagem não encontrada.", { status: 404 });
    return new Response(media.body, {
      headers: {
        "Content-Type": media.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        ...(media.etag ? { ETag: media.etag } : {})
      }
    });
  } catch (error) {
    return apiError(error, request);
  }
}
