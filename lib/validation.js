const MAX_ITEMS = 20;
const MAX_QUANTITY = 99;

export function validateOrder(input, catalog) {
  if (!input || typeof input !== "object" || !Array.isArray(input.items)) {
    return { ok: false, error: "Formato de pedido inválido." };
  }
  if (input.items.length < 1 || input.items.length > MAX_ITEMS) {
    return { ok: false, error: `O pedido deve ter entre 1 e ${MAX_ITEMS} produtos.` };
  }
  const seen = new Set();
  const items = [];
  for (const raw of input.items) {
    if (!raw || typeof raw.id !== "string" || !/^[a-z0-9-]{1,60}$/.test(raw.id)) {
      return { ok: false, error: "Produto inválido." };
    }
    if (seen.has(raw.id)) return { ok: false, error: "Produto duplicado." };
    const product = catalog.find(item => item.id === raw.id);
    if (!product) return { ok: false, error: "Produto não encontrado." };
    if (!Number.isInteger(raw.quantity) || raw.quantity < 1 || raw.quantity > MAX_QUANTITY) {
      return { ok: false, error: `A quantidade deve estar entre 1 e ${MAX_QUANTITY}.` };
    }
    seen.add(raw.id);
    items.push({ ...product, quantity: raw.quantity });
  }
  return { ok: true, items };
}

export function onlyDigits(value, fallback = "5511999999999") {
  const digits = String(value || "").replace(/\D/g, "");
  return /^\d{10,15}$/.test(digits) ? digits : fallback;
}
