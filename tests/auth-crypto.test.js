import test from "node:test";
import assert from "node:assert/strict";
import {
  PASSWORD_ITERATIONS,
  createRecoveryCodes,
  createTotpSecret,
  decryptSecret,
  encryptSecret,
  generateTotp,
  hashPassword,
  hashRecoveryCode,
  passwordNeedsUpgrade,
  verifyPassword,
  verifyRecoveryCode,
  verifyTotp
} from "../lib/auth-crypto.js";

process.env.AUTH_SECRET = "segredo-de-teste-com-mais-de-vinte-e-quatro-caracteres";

test("protege senhas com salt e rejeita senha incorreta", async () => {
  const result = await hashPassword("Senha-Forte-123!");
  const record = { passwordHash: result.hash, passwordSalt: result.salt, passwordIterations: result.iterations };
  assert.equal(await verifyPassword("Senha-Forte-123!", record), true);
  assert.equal(await verifyPassword("Senha-Incorreta-123!", record), false);
  assert.notEqual(result.hash, "Senha-Forte-123!");
  assert.equal(result.iterations, PASSWORD_ITERATIONS);
  assert.equal(passwordNeedsUpgrade({ passwordIterations: 310_000 }), true);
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

test("mantem 2FA e recuperacao durante rotacao controlada da chave", async () => {
  const original = process.env.AUTH_SECRET;
  const oldSecret = "segredo-antigo-com-mais-de-vinte-e-quatro-caracteres";
  const newSecret = "segredo-novo-com-mais-de-vinte-e-quatro-caracteres";
  try {
    process.env.AUTH_SECRET = oldSecret;
    delete process.env.AUTH_SECRET_PREVIOUS;
    const totpSecret = createTotpSecret();
    const encryptedWithOldKey = await encryptSecret(totpSecret);

    process.env.AUTH_SECRET = newSecret;
    process.env.AUTH_SECRET_PREVIOUS = oldSecret;
    assert.equal(await decryptSecret(encryptedWithOldKey), totpSecret);

    const recoveryCode = "ABCD-EFGH-JKLM";
    process.env.AUTH_SECRET = oldSecret;
    const oldRecoveryHash = await hashRecoveryCode(recoveryCode);
    process.env.AUTH_SECRET = newSecret;
    assert.equal(await verifyRecoveryCode(recoveryCode, oldRecoveryHash), true);
  } finally {
    process.env.AUTH_SECRET = original;
    delete process.env.AUTH_SECRET_PREVIOUS;
  }
});
