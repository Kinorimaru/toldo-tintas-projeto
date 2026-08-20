export async function getRuntimeEnv() {
  try {
    const cloudflare = await import("cloudflare:workers");
    return cloudflare.env || {};
  } catch {
    return typeof process !== "undefined" ? process.env : {};
  }
}

export async function getRequiredSecret(name) {
  const env = await getRuntimeEnv();
  const value = env[name] || (typeof process !== "undefined" ? process.env?.[name] : undefined);
  if (!value || String(value).length < 24) throw new Error(`O segredo ${name} não foi configurado.`);
  return String(value);
}
