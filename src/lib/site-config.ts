/** URL canónica de producción del sistema (app + portal cliente). */
export const PRODUCTION_SITE_URL = "https://app.cli-logistica.lat";

/** Resuelve la URL pública del sitio para metadata, auth redirects y links absolutos. */
export function resolveSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`.replace(/\/$/, "");
  }

  return "http://localhost:3000";
}
