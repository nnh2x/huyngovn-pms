export function payloadFromToken(
  accessToken: string,
): { tenantId?: string | null; role?: string } | null {
  try {
    const segment = accessToken.split('.')[1];
    if (!segment) return null;
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return JSON.parse(atob(padded)) as { tenantId?: string | null; role?: string };
  } catch {
    return null;
  }
}

export function tenantFromToken(accessToken: string): string | null {
  return payloadFromToken(accessToken)?.tenantId ?? null;
}

export function errorMessage(err: unknown): string {
  const message = (err as { message?: unknown } | null)?.message;
  return typeof message === 'string' && message.trim() ? message : 'Auth failed';
}

/** Backend anti-spam rejections (lockout/throttler) arrive as English
 * messages; surface the localized "too many attempts" copy instead. */
export function authErrorMessage(err: unknown, tooManyText: string): string {
  const raw = errorMessage(err);
  return /too many/i.test(raw) || /throttler/i.test(raw) ? tooManyText : raw;
}
