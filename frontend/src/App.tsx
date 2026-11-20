import { useEffect, useState } from 'react';
import './App.css';
import { AuthPanel } from './components/AuthPanel';
import { ApprovalInbox } from './components/ApprovalInbox';
import type { AuthSession } from './types/approval';

const SESSION_KEY = 'pms.approval.session';

type ApiMeta = {
  product: string;
  name: string;
  version: string;
};

const apiBase = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as AuthSession) : null;
    } catch {
      return null;
    }
  });
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [health, setHealth] = useState<string>('checking…');

  useEffect(() => {
    void (async () => {
      try {
        const metaRes = await fetch(`${apiBase}`);
        const metaJson = (await metaRes.json()) as ApiMeta;
        setMeta(metaJson);
        const healthRes = await fetch(`${apiBase}/health`);
        setHealth(healthRes.ok ? 'ok' : `HTTP ${healthRes.status}`);
      } catch {
        setHealth('unreachable');
      }
    })();
  }, []);

  function saveSession(next: AuthSession | null): void {
    setSession(next);
    if (next) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }

  return (
    <main className="shell wide">
      <header className="top">
        <div>
          <p className="eyebrow">PMS — Purchasing Management System</p>
          <h1>{session ? 'Approval workspace' : 'Buyer sign-in'}</h1>
        </div>
        <dl className="meta-strip">
          <div>
            <dt>API</dt>
            <dd>
              <code>{apiBase}</code>
            </dd>
          </div>
          <div>
            <dt>Health</dt>
            <dd>{health}</dd>
          </div>
          <div>
            <dt>Build</dt>
            <dd>{meta ? meta.name : '…'}</dd>
          </div>
        </dl>
      </header>

      {session ? (
        <ApprovalInbox
          session={session}
          onSignOut={() => saveSession(null)}
        />
      ) : (
        <AuthPanel onSession={saveSession} />
      )}
    </main>
  );
}