import "server-only";

import { buildAuthCallbackUrl } from "@/lib/portal/access-auth";
import { resolveSiteUrl } from "@/lib/site-config";

export function getSiteUrl(): string {
  return resolveSiteUrl();
}

/** Redirect de Supabase Auth → callback → next (ej. /auth/set-password).
 *  En plantillas de email (Invite / Recovery) conviene usar token_hash en query:
 *  {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite&next=%2Fauth%2Fset-password
 *
 *  Producción: Site URL en Supabase = https://app.cli-logistica.lat
 */
export function getAuthCallbackUrl(next: string): string {
  return buildAuthCallbackUrl(getSiteUrl(), next);
}

/** @deprecated Usar getAuthCallbackUrl('/auth/set-password') */
export function getPortalInviteRedirectUrl(): string {
  return getAuthCallbackUrl("/auth/set-password");
}
