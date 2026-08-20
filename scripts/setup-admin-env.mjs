import { randomBytes } from "node:crypto";
import { access, writeFile } from "node:fs/promises";

const target = new URL("../.dev.vars", import.meta.url);

try {
  await access(target);
  console.log("A configuração privada já existe em .dev.vars. Nenhum segredo foi substituído.");
} catch {
  const authSecret = randomBytes(48).toString("base64url");
  const setupToken = randomBytes(18).toString("base64url");
  await writeFile(target, `AUTH_SECRET=${authSecret}\nADMIN_SETUP_TOKEN=${setupToken}\n`, { encoding: "utf8", mode: 0o600 });
  console.log("Configuração administrativa criada com sucesso.");
  console.log(`Sua chave de ativação inicial é: ${setupToken}`);
  console.log("Guarde essa chave em um local seguro. Ela será usada apenas no primeiro acesso.");
}
