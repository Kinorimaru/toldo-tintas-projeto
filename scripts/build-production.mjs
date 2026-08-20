import { access, mkdtemp, readdir, readFile, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";

const projectRoot = process.cwd();
const localSecrets = join(projectRoot, ".dev.vars");
const generatedSecrets = join(projectRoot, "dist", "server", ".dev.vars");
let privateDirectory;
let privateSecrets;
let secretValues = [];
let moved = false;

try {
  await access(localSecrets);
  const content = await readFile(localSecrets, "utf8");
  secretValues = content.split(/\r?\n/).map(line => line.match(/^[A-Z_]+=(.*)$/)?.[1]?.trim().replace(/^"|"$/g, "")).filter(value => value?.length >= 12);
  privateDirectory = await mkdtemp(join(tmpdir(), "toldo-tintas-build-"));
  privateSecrets = join(privateDirectory, ".dev.vars");
  await rename(localSecrets, privateSecrets);
  moved = true;
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

try {
  await new Promise((resolve, reject) => {
    const vinextCli = join(projectRoot, "node_modules", "vinext", "dist", "cli.js");
    const child = spawn(process.execPath, [vinextCli, "build"], { cwd: projectRoot, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", code => code === 0 ? resolve() : reject(new Error("A compilação terminou com erro.")));
  });
} finally {
  if (moved) await rename(privateSecrets, localSecrets);
  if (privateDirectory) await rm(privateDirectory, { recursive: true, force: true });
}

await rm(generatedSecrets, { force: true });

async function filesInside(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? filesInside(path) : [path];
  }));
  return nested.flat();
}

for (const file of await filesInside(join(projectRoot, "dist"))) {
  let content;
  try { content = await readFile(file, "utf8"); } catch { continue; }
  if (secretValues.some(value => content.includes(value))) throw new Error("Uma credencial local foi encontrada no pacote de produção.");
}

console.log("Pacote de produção verificado sem credenciais locais.");
