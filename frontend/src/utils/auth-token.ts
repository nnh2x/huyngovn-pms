export function payloadFromToken(
  accessToken: string,
): { tenantId?: string | null; role?: string } | null {
  try {
    const segment = accessToken.split(".")[1];
    if (!segment) return null;
    const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    return JSON.parse(atob(padded)) as {
      tenantId?: string | null;
      role?: string;
    };
  } catch {
    return null;
  }
}

export function tenantFromToken(accessToken: string): string | null {
  return payloadFromToken(accessToken)?.tenantId ?? null;
}

export function errorMessage(err: unknown): string {
  const message = (err as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim()
    ? message
    : "Auth failed";
}

import type { MessageKey } from "../i18n/messages";

/**
 * Backend auth errors arrive as English messages regardless of the UI
 * locale. Map the known ones to localized copy; anything else (already
 * localized client-side errors, server detail) passes through unchanged.
 */
export function authErrorMessage(
  err: unknown,
  t: (key: MessageKey) => string,
): string {
  const raw = errorMessage(err);
  if (/failed sign-in attempts/i.test(raw)) return t("login.accountLocked");
  if (/too many/i.test(raw) || /throttler/i.test(raw))
    return t("login.tooManyAttempts");
  if (/invalid credentials/i.test(raw)) return t("login.invalidCredentials");
  if (/account is inactive|account_inactive/i.test(raw))
    return t("login.accountInactive");
  if (/email already (registered|exists)/i.test(raw))
    return t("register.emailExists");
  return raw;
}
