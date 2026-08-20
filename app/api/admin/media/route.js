import { apiError, noStoreJson, readRequestBytes } from "@/lib/api-response";
import { AuthError, assertSameOrigin, requireAdmin } from "@/lib/admin-auth";
import { randomToken } from "@/lib/auth-crypto";
import { putMedia } from "@/lib/site-store";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const TYPES = {
  "image/jpeg": { extension: "jpg", signatures: [[0xff, 0xd8, 0xff]] },
  "image/png": { extension: "png", signatures: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]] },
  "image/webp": { extension: "webp", signatures: [[0x52, 0x49, 0x46, 0x46]] }
};

function startsWith(bytes, signature) {
  return signature.every((byte, index) => bytes[index] === byte);
}

function validSignature(bytes, type) {
  if (!TYPES[type]?.signatures.some(signature => startsWith(bytes, signature))) return false;
  if (type === "image/webp") return String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return true;
}

export async function POST(request) {
  try {
    const { admin } = await requireAdmin(request, { csrf: true });
    assertSameOrigin(request);
    const requestBytes = await readRequestBytes(request, MAX_IMAGE_BYTES + 256_000);
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    headers.delete("transfer-encoding");
    const boundedRequest = new Request(request.url, { method: "POST", headers, body: requestBytes });
    const form = await boundedRequest.formData();
    const file = form.get("image");
    if (!(file instanceof File)) throw new AuthError("Selecione uma imagem.", 400);
    if (!TYPES[file.type] || file.size < 32 || file.size > MAX_IMAGE_BYTES) throw new AuthError("Envie uma imagem JPG, PNG ou WebP de até 5 MB.", 400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!validSignature(bytes, file.type)) throw new AuthError("O conteúdo do arquivo não corresponde a uma imagem válida.", 400);
    const key = `site/${Date.now()}-${randomToken(10)}.${TYPES[file.type].extension}`;
    await putMedia(key, bytes, file.type);
    return noStoreJson({ url: `/api/media/${key}`, uploadedBy: admin.email }, { status: 201 });
  } catch (error) {
    return apiError(error, request);
  }
}
