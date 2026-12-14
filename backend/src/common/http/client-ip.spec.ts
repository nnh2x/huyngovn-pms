import {
  buildLoginRequestContext,
  extractClientIp,
  normalizeIp,
} from './client-ip';

describe('client-ip', () => {
  it('strips the IPv4-mapped IPv6 prefix', () => {
    expect(normalizeIp('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(normalizeIp('2001:db8::1')).toBe('2001:db8::1');
    expect(normalizeIp('not-an-ip')).toBeNull();
  });

  it('ignores X-Forwarded-For unless trustProxy is enabled', () => {
    const req = {
      ip: '10.0.0.1',
      headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' },
    };
    expect(extractClientIp(req)).toBe('10.0.0.1');
    expect(extractClientIp(req, { trustProxy: true })).toBe('203.0.113.9');
  });

  it('falls back to the socket address and validates candidates', () => {
    expect(
      extractClientIp({
        ip: 'bogus',
        socket: { remoteAddress: '::ffff:127.0.0.1' },
      }),
    ).toBe('127.0.0.1');
    expect(extractClientIp({})).toBeNull();
  });

  it('builds login context with a truncated user-agent', () => {
    const context = buildLoginRequestContext(
      {
        ip: '198.51.100.4',
        headers: { 'user-agent': ` ${'a'.repeat(600)} ` },
      },
      {},
    );
    expect(context.ipAddress).toBe('198.51.100.4');
    expect(context.userAgent).toHaveLength(512);
  });
});
