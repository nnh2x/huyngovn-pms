import { isIP } from 'node:net';

export type LoginRequestContext = {
  ipAddress: string | null;
  userAgent: string | null;
};

type ClientIpRequestLike = {
  ip?: string | null;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string | null } | null;
};

export function normalizeIp(value: string | null | undefined): string | null {
  if (!value) return null;
  let candidate = value.trim();
  if (candidate.startsWith('::ffff:')) {
    candidate = candidate.slice('::ffff:'.length);
  }
  const zoneIndex = candidate.indexOf('%');
  if (zoneIndex >= 0) candidate = candidate.slice(0, zoneIndex);
  return isIP(candidate) ? candidate : null;
}

/**
 * X-Forwarded-For is only trusted when the app runs behind a reverse
 * proxy (`trustProxy`) — otherwise clients could spoof their IP.
 */
export function extractClientIp(
  req: ClientIpRequestLike,
  options?: { trustProxy?: boolean },
): string | null {
  const candidates: Array<string | null | undefined> = [];
  if (options?.trustProxy) {
    const forwarded = req.headers?.['x-forwarded-for'];
    candidates.push(
      Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0],
    );
  }
  candidates.push(req.ip, req.socket?.remoteAddress);
  for (const candidate of candidates) {
    const normalized = normalizeIp(candidate);
    if (normalized) return normalized;
  }
  return null;
}

export function extractUserAgent(req: ClientIpRequestLike): string | null {
  const header = req.headers?.['user-agent'];
  const value = (Array.isArray(header) ? header[0] : header)?.trim();
  return value ? value.slice(0, 512) : null;
}

export function buildLoginRequestContext(
  req: ClientIpRequestLike,
  options?: { trustProxy?: boolean },
): LoginRequestContext {
  return {
    ipAddress: extractClientIp(req, options),
    userAgent: extractUserAgent(req),
  };
}
