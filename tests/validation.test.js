import test from "node:test";
import assert from "node:assert/strict";
import { products } from "../lib/catalog.js";
import { onlyDigits, validateOrder } from "../lib/validation.js";

test("aceita um pedido válido", () => {
  const result = validateOrder({ items: [{ id: "acrilica-premium", quantity: 2 }] }, products);
  assert.equal(result.ok, true);
  assert.equal(result.items[0].quantity, 2);
  assert.equal(result.items[0].name, "Acrílica Premium");
});

test("rejeita produto desconhecido e quantidade inválida", () => {
  assert.equal(validateOrder({ items: [{ id: "nao-existe", quantity: 1 }] }, products).ok, false);
  assert.equal(validateOrder({ items: [{ id: "acrilica-premium", quantity: 0 }] }, products).ok, false);
  assert.equal(validateOrder({ items: [{ id: "acrilica-premium", quantity: 100 }] }, products).ok, false);
});

test("rejeita duplicidade e payload fora do formato", () => {
  const duplicated = { items: [{ id: "selador", quantity: 1 }, { id: "selador", quantity: 2 }] };
  assert.equal(validateOrder(duplicated, products).ok, false);
  assert.equal(validateOrder(null, products).ok, false);
  assert.equal(validateOrder({ items: [] }, products).ok, false);
});

test("normaliza apenas números de WhatsApp e usa fallback seguro", () => {
  assert.equal(onlyDigits("+55 (11) 98888-7777"), "5511988887777");
  assert.equal(onlyDigits("inválido"), "5511999999999");
});
