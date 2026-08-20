export async function getRuntimeEnv() {
  try {
    const cloudflare = await import("cloudflare:workers");
    return cloudflare.env || {};
  } catch {
    return typeof process !== "undefined" ? process.env : {};
  }
}

export async function getOptionalSecret(name) {
  const env = await getRuntimeEnv();
  const value = env[name] || (typeof process !== "undefined" ? process.env?.[name] : undefined);
  return value ? String(value) : "";
}

export async function getRequiredSecret(name) {
  const value = await getOptionalSecret(name);
  if (!value || String(value).length < 24) throw new Error(`O segredo ${name} não foi configurado.`);
  return value;
}
