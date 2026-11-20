import { useState } from 'react';
import type { FormEvent } from 'react';
import { apiFetch } from '../api/client';
import type { AuthSession } from '../types/approval';

type Props = {
  onSession: (session: AuthSession) => void;
};

function tenantFromToken(accessToken: string): string | null {
  try {
    const segment = accessToken.split('.')[1];
    if (!segment) return null;
    const payload = JSON.parse(atob(segment)) as { tenantId?: string | null };
    return payload.tenantId ?? null;
  } catch {
    return null;
  }
}

export function AuthPanel({ onSession }: Props) {
  const [tenantId, setTenantId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('SecurePass123!');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(
    e: FormEvent,
    mode: 'login' | 'register',
  ): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body =
        mode === 'register'
          ? { email, password, role: 'buyer', tenantId }
          : { email, password };
      const res = await apiFetch<{
        accessToken: string;
        tenantId?: string;
      }>(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!res.accessToken) throw new Error('Missing access token');
      const tid =
        res.tenantId ?? tenantFromToken(res.accessToken) ?? tenantId;
      if (!tid) throw new Error('Tenant required for buyer session');
      onSession({ token: res.accessToken, tenantId: tid, email });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auth failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Sign in (buyer)</h2>
      <p className="hint">
        Use a tenant from the API. Register once, then log in for approval inbox.
      </p>
      <form className="stack" onSubmit={(e) => void submit(e, 'login')}>
        <label>
          Tenant ID
          <input
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            required
            placeholder="UUID from tenants API"
          />
        </label>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <div className="actions">
          <button
            type="button"
            className="ghost"
            disabled={busy}
            onClick={(e) => void submit(e, 'register')}
          >
            Register
          </button>
          <button type="submit" disabled={busy}>
            {busy ? '…' : 'Log in'}
          </button>
        </div>
      </form>
    </section>
  );
}