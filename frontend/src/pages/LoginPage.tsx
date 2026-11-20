import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AuthSession, PortalRole } from '../types/auth';
import '../components/ui/ui.css';
import './login.css';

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

export function LoginPage() {
  const { session, setSession } = useAuth();
  const navigate = useNavigate();
  const [portal, setPortal] = useState<PortalRole>('buyer');
  const [tenantId, setTenantId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('SecurePass123!');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (session) {
    const home =
      session.portal === 'supplier' ? '/supplier/dashboard' : '/buyer/dashboard';
    return <Navigate to={home} replace />;
  }

  async function submit(e: FormEvent, mode: 'login' | 'register') {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const role = portal === 'supplier' ? 'supplier' : 'buyer';
      if (mode === 'register' && !tenantId.trim()) {
        throw new Error('Tenant ID required to register');
      }
      const body =
        mode === 'register'
          ? { email, password, role, tenantId: tenantId.trim() }
          : { email, password };
      const res = await apiFetch<{
        accessToken: string;
        tenantId?: string;
      }>(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!res.accessToken) throw new Error('Missing access token');
      const tid = res.tenantId ?? tenantFromToken(res.accessToken) ?? tenantId;
      if (!tid) throw new Error('Tenant required');
      const next: AuthSession = {
        token: res.accessToken,
        tenantId: tid,
        email,
        portal,
      };
      setSession(next);
      navigate(portal === 'supplier' ? '/supplier/dashboard' : '/buyer/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auth failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-hero">
        <p className="login-kicker">PMS · Enterprise Procurement</p>
        <h1>Buyer & supplier trên một nền tảng</h1>
        <p className="login-lede">
          Giao diện theo Figma <em>Buyer + Supplier Portal</em>. Dữ liệu demo cho
          các module chưa nối API.
        </p>
      </div>
      <section className="ui-card login-card">
        <div className="login-portal-tabs" role="tablist" aria-label="Portal">
          {(['buyer', 'supplier'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={portal === p}
              className={portal === p ? 'active' : ''}
              onClick={() => setPortal(p)}
            >
              {p === 'buyer' ? 'Buyer' : 'Supplier'}
            </button>
          ))}
        </div>
        <form className="login-form" onSubmit={(e) => void submit(e, 'login')}>
          <div className="ui-field">
            <label htmlFor="tenant">Tenant ID (khi đăng ký)</label>
            <input
              id="tenant"
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
              autoComplete="organization"
              placeholder="UUID — bắt buộc cho Register"
            />
          </div>
          <div className="ui-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="ui-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error ? <p className="error-text">{error}</p> : null}
          <div className="login-actions">
            <button
              type="button"
              className="ui-btn ui-btn--ghost"
              disabled={busy}
              onClick={(e) => void submit(e, 'register')}
            >
              Register
            </button>
            <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
              {busy ? '…' : 'Đăng nhập'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}