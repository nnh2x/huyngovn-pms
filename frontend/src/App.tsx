import { useEffect, useState } from 'react';
import './App.css';

type ApiMeta = {
  product: string;
  name: string;
  version: string;
};

const apiBase = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export default function App() {
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [health, setHealth] = useState<string>('checking…');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const metaRes = await fetch(`${apiBase}`);
        const metaJson = (await metaRes.json()) as ApiMeta;
        setMeta(metaJson);
        const healthRes = await fetch(`${apiBase}/health`);
        setHealth(healthRes.ok ? 'ok' : `HTTP ${healthRes.status}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to reach API');
      }
    })();
  }, []);

  return (
    <main className="shell">
      <header>
        <p className="eyebrow">PMS — Purchasing Management System</p>
        <h1>Frontend shell</h1>
        <p className="lede">
          React + Vite workspace. Business UI will grow under <code>frontend/</code>.
        </p>
      </header>
      <section className="panel">
        <h2>Backend status</h2>
        {error ? <p className="error">{error}</p> : null}
        <dl>
          <div>
            <dt>API</dt>
            <dd>
              <code>{apiBase}</code>
            </dd>
          </div>
          <div>
            <dt>Meta</dt>
            <dd>{meta ? `${meta.name} v${meta.version}` : '…'}</dd>
          </div>
          <div>
            <dt>Health</dt>
            <dd>{health}</dd>
          </div>
        </dl>
      </section>
    </main>
  );
}