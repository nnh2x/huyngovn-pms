import { apiUrl, feUrl } from './config.js';

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function waitForServices(timeoutMs = 90_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastErr = '';

  while (Date.now() < deadline) {
    try {
      const health = await fetch(`${apiUrl}/health`);
      if (!health.ok) throw new Error(`API health ${health.status}`);
      const fe = await fetch(feUrl, { redirect: 'follow' });
      if (!fe.ok) throw new Error(`FE ${fe.status}`);
      return;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      await sleep(1500);
    }
  }
  throw new Error(
    `Services not ready (FE ${feUrl}, API ${apiUrl}/health). Last: ${lastErr}`,
  );
}