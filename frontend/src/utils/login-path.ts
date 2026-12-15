function tenantPrefix(tenantId: string | null | undefined): string {
  return tenantId ? `/${encodeURIComponent(tenantId)}` : '';
}

/** Canonical sign-in URL for a tenant: `/{tenantId}/login` (buyer) or
 * `/{tenantId}/supplier/login` (supplier). Falls back to the generic
 * portal login when the tenant is unknown. */
export function tenantLoginPath(
  tenantId: string | null | undefined,
  portal: string | null | undefined,
): string {
  const prefix = tenantPrefix(tenantId);
  return portal === 'supplier' ? `${prefix}/supplier/login` : `${prefix}/login`;
}

/** Canonical registration URL for a tenant: `/{tenantId}/register` (buyer)
 * or `/{tenantId}/supplier/register` (supplier), with generic fallbacks. */
export function tenantRegisterPath(
  tenantId: string | null | undefined,
  portal: string | null | undefined,
): string {
  const prefix = tenantPrefix(tenantId);
  return portal === 'supplier' ? `${prefix}/supplier/register` : `${prefix}/register`;
}
