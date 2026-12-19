import type { ConnectionOptions } from 'bullmq';

export function redisConnection(
  url = process.env.REDIS_URL ?? 'redis://127.0.0.1:16379',
): ConnectionOptions {
  // Never log the raw URL — it often embeds the Redis password.
  const parsed = new URL(url);
  console.log(
    `Redis connection: ${parsed.protocol}//${parsed.hostname}:${parsed.port || 6379}`,
  );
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
