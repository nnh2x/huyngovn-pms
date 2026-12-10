
import { useAuthApi } from '../api/auth';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Segmented } from 'antd';
import { LanguageSwitch } from '../i18n/LanguageSwitch';
import { useI18n } from '../i18n/LocaleProvider';

import { useAuth } from '../context/AuthContext';
import type { AuthSession } from '../types/auth';
import { PortalRole } from '../types/enums';
import './login.css';

function payloadFromToken(accessToken: string): { tenantId?: string | null; role?: string } | null {
  try {
    const segment = accessToken.split('.')[1];
    if (!segment) return null;
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return JSON.parse(atob(padded)) as { tenantId?: string | null; role?: string };
  } catch {
    return null;
  }
}

function tenantFromToken(accessToken: string): string | null {
  return payloadFromToken(accessToken)?.tenantId ?? null;
}

function errorMessage(err: unknown): string {
  const message = (err as { message?: unknown } | null)?.message;
  return typeof message === 'string' && message.trim() ? message : 'Auth failed';
}

export function LoginPage() {
  const { login, loginSupplier, register } = useAuthApi();
  const { session, setSession } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { tenantId: pathTenantId } = useParams();
  const [searchParams] = useSearchParams();
  const [portal, setPortal] = useState<PortalRole>(PortalRole.Buyer);
  const tenantId = pathTenantId ?? searchParams.get('tenantId') ?? searchParams.get('tenant_id') ?? '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (session) {
    if (session.mustChangePassword) return <Navigate to="/change-password" replace />;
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
      if (mode === 'register' && !tenantId) {
        throw new Error(t('login.missingTenant'));
      }
      const res =
        mode === 'register'
          ? await register({ email, password, role, tenantId })
          : portal === 'supplier'
            ? await loginSupplier({ email, password })
            : await login({ email, password });
      if (!res.accessToken) throw new Error('Missing access token');
      const tokenPayload = payloadFromToken(res.accessToken);
      if (tokenPayload?.role && tokenPayload.role !== role) {
        throw new Error(t('login.portalMismatch'));
      }
      const tid = res.tenantId ?? tokenPayload?.tenantId ?? tenantFromToken(res.accessToken) ?? tenantId;
      if (!tid) throw new Error('Tenant required');
      const next: AuthSession = {
        token: res.accessToken,
        tenantId: tid,
        email,
        portal,
        mustChangePassword: res.mustChangePassword ?? false,
      };
      setSession(next);
      navigate(res.mustChangePassword ? '/change-password' : portal === 'supplier' ? '/supplier/dashboard' : '/buyer/dashboard');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-hero" aria-labelledby="login-title">
        <a className="login-brand" href="/login" aria-label="PMS home">
          <span className="login-brand-mark" aria-hidden="true">P</span>
          <span>{t('login.brand')}</span>
        </a>
        <div className="login-hero-copy">
          <p className="login-kicker">{t('login.kicker')}</p>
          <h1 id="login-title">
            {t('login.heroTitle').split('\n').map((line, i) => (
              <span key={line}>
                {i > 0 ? <br /> : null}
                {line}
              </span>
            ))}
          </h1>
          <p className="login-lede">{t('login.lede')}</p>
        </div>
        <div className="login-hero-note">
          <span className="login-note-dot" aria-hidden="true" />
          <span>{t('login.note')}</span>
        </div>
      </section>
      <Card className="login-card" variant="borderless">
        <div className="login-card-heading">
          <p className="login-card-eyebrow">{t('login.welcome')}</p>
          <h2>{t('login.heading')}</h2>
          <p>{t('login.sub')}</p>
        </div>
        <LanguageSwitch block />
        <Segmented
          className={`login-portal-switch login-portal-switch--${portal}`}
          block
          value={portal}
          onChange={(v) => setPortal(v as PortalRole)}
          options={[
            { label: t('login.buyer'), value: PortalRole.Buyer },
            { label: t('login.supplier'), value: PortalRole.Supplier },
          ]}
          aria-label={t('login.portal')}
        />
        <form className="login-form" onSubmit={(e) => void submit(e, 'login')}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t('login.email')} required>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="name@company.com"
                required
              />
            </Form.Item>
            <Form.Item label={t('login.password')} required>
              <Input.Password
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder={t('login.passwordPh')}
                required
              />
            </Form.Item>
          </Form>
          {error ? (
            <Alert type="error" message={error} showIcon />
          ) : null}
          <Button className="login-submit" type="primary" htmlType="submit" loading={busy}>
            {t('login.submit')}
          </Button>
        </form>
        <div className="login-register">
          <span>{t('login.noAccount')}</span>
          <Button type="link" disabled={busy} onClick={(e) => void submit(e, 'register')}>
            {t('login.register')}
          </Button>
        </div>
      </Card>
    </div>
  );
}
