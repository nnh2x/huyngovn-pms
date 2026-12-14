import type { ConnectionOptions } from 'bullmq';

export function redisConnection(
  url = process.env.REDIS_URL ?? 'redis://127.0.0.1:16379',
): ConnectionOptions {
  console.log(`Redis URL: ${url}`);
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 6379),
    ...(parsed.password
      ? { password: decodeURIComponent(parsed.password) }
      : {}),
    ...(parsed.username
      ? { username: decodeURIComponent(parsed.username) }
      : {}),
    ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}
