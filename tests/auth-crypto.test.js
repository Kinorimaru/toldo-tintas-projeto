import test from "node:test";
import assert from "node:assert/strict";
import {
  createRecoveryCodes,
  createTotpSecret,
  decryptSecret,
  encryptSecret,
  generateTotp,
  hashPassword,
  verifyPassword,
  verifyTotp
} from "../lib/auth-crypto.js";

process.env.AUTH_SECRET = "segredo-de-teste-com-mais-de-vinte-e-quatro-caracteres";

test("protege senhas com salt e rejeita senha incorreta", async () => {
  const result = await hashPassword("Senha-Forte-123!");
  const record = { passwordHash: result.hash, passwordSalt: result.salt, passwordIterations: result.iterations };
  assert.equal(await verifyPassword("Senha-Forte-123!", record), true);
  assert.equal(await verifyPassword("Senha-Incorreta-123!", record), false);
  assert.notEqual(result.hash, "Senha-Forte-123!");
});

test("gera e valida códigos TOTP apenas dentro da janela permitida", async () => {
  const secret = createTotpSecret();
  const now = 1_700_000_000_000;
  const code = await generateTotp(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(await verifyTotp(secret, code, now), true);
  assert.equal(await verifyTotp(secret, code, now + 120_000), false);
  assert.equal(await verifyTotp(secret, "000000", now), code === "000000");
});

test("criptografa o segredo TOTP e cria códigos de recuperação únicos", async () => {
  const secret = createTotpSecret();
  const encrypted = await encryptSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(await decryptSecret(encrypted), secret);
  const codes = createRecoveryCodes();
  assert.equal(codes.length, 8);
  assert.equal(new Set(codes).size, 8);
  assert.ok(codes.every(code => /^[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/.test(code)));
});
