import test from "node:test";
import assert from "node:assert/strict";
import { cloneDefaultSiteData } from "../lib/site-defaults.js";
import { slugify, validateAdminIdentity, validatePassword, validateSiteData } from "../lib/site-validation.js";

test("aceita e normaliza o conteúdo padrão da loja", () => {
  const result = validateSiteData(cloneDefaultSiteData());
  assert.equal(result.identity.name, "TOLDO");
  assert.equal(result.products.length, 6);
  assert.equal(result.products[0].active, true);
});

test("rejeita scripts, caminhos inseguros e cores inválidas", () => {
  const badImage = cloneDefaultSiteData();
  badImage.hero.image = "https://site-malicioso.example/imagem.svg";
  assert.throws(() => validateSiteData(badImage), /endereço inválido/);
  const badColor = cloneDefaultSiteData();
  badColor.colors.orange = "red; background:url(x)";
  assert.throws(() => validateSiteData(badColor), /cor orange/);
});

test("valida conta administrativa e exige senha forte", () => {
  assert.deepEqual(validateAdminIdentity({ name: "  Responsável  ", email: "LOJA@EXEMPLO.COM" }), { name: "Responsável", email: "loja@exemplo.com" });
  assert.equal(validatePassword("Uma-Senha-Forte-123!"), "Uma-Senha-Forte-123!");
  assert.throws(() => validatePassword("senha-fraca"), /12 e 128/);
  assert.equal(slugify("Tinta Acrílica Premium"), "tinta-acrilica-premium");
});
