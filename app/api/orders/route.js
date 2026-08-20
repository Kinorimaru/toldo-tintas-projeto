import { apiError, noStoreJson, readJson } from "@/lib/api-response";
import { onlyDigits, validateOrder } from "@/lib/validation";
import { getPublishedSite } from "@/lib/site-store";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export async function POST(request) {
  try {
    const body = await readJson(request, 16_384);
    const site = await getPublishedSite();
    const products = site.products.filter(product => product.active !== false);
    const result = validateOrder(body, products);
    if (!result.ok) return noStoreJson({ error: result.error }, { status: 400 });

    const total = result.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const lines = result.items.map(item => `• ${item.quantity}x ${item.name} (${item.size}) — ${money.format(item.price * item.quantity)}`);
    const message = `Olá, Toldo Tintas! Gostaria de confirmar este orçamento:\n\n${lines.join("\n")}\n\nTotal estimado: ${money.format(total)}`;
    const number = onlyDigits(site.identity.whatsapp);

    return noStoreJson({
      items: result.items.map(({ id, name, size, price, quantity }) => ({ id, name, size, price, quantity })),
      total: Number(total.toFixed(2)),
      whatsappUrl: `https://wa.me/${number}?text=${encodeURIComponent(message)}`
    }, { status: 201 });
  } catch (error) {
    return apiError(error, request);
  }
}
