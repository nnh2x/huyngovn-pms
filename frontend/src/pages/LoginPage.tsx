
import { useAuthApi } from '../api/auth';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Form, Input } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { LanguageSwitch } from '../i18n/LanguageSwitch';
import { useI18n } from '../i18n/LocaleProvider';

import { useAuth } from '../context/AuthContext';
import { tenantLoginPath, tenantRegisterPath } from '../utils/login-path';
import { authErrorMessage, payloadFromToken, tenantFromToken } from '../utils/auth-token';
import type { AuthSession } from '../types/auth';
import { PortalRole } from '../types/enums';
import './login.css';

export function LoginPage({ portal = PortalRole.Buyer }: { portal?: PortalRole }) {
  const isSupplier = portal === PortalRole.Supplier;
  const { login, loginSupplier } = useAuthApi();
  const { session, setSession } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { tenantId: pathTenantId } = useParams();
  const [searchParams] = useSearchParams();
  const tenantId = pathTenantId ?? searchParams.get('tenantId') ?? searchParams.get('tenant_id') ?? '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  if (session) {
    if (session.mustChangePassword) return <Navigate to="/change-password" replace />;
    const home =
      session.portal === 'supplier' ? '/supplier/dashboard' : '/buyer/dashboard';
    return <Navigate to={home} replace />;
  }

  async function submit(e: { preventDefault(): void }) {
    e.preventDefault();
    const cleanEmail = email.trim();
    setBusy(true);
    setError(null);
    try {
      const role = portal === 'supplier' ? 'supplier' : 'buyer';
      const res =
        portal === 'supplier'
          ? await loginSupplier({ email: cleanEmail, password })
          : await login({ email: cleanEmail, password });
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
        email: cleanEmail,
        portal,
        mustChangePassword: res.mustChangePassword ?? false,
      };
      setSession(next);
      navigate(res.mustChangePassword ? '/change-password' : portal === 'supplier' ? '/supplier/dashboard' : '/buyer/dashboard');
    } catch (err) {
      setError(authErrorMessage(err, t('login.tooManyAttempts')));
    } finally {
      setBusy(false);
    }
  }

  const flowSteps = isSupplier
    ? [
        t('login.supplierStepInvitations'),
        t('login.supplierStepQuotations'),
        t('login.supplierStepOrders'),
        t('login.supplierStepDelivery'),
      ]
    : [
        t('login.stepPr'),
        t('login.stepApproval'),
        t('login.stepSourcing'),
        t('login.stepPo'),
        t('login.stepMatch'),
      ];
  const ownPath = tenantLoginPath(tenantId, portal);
  const switchPath = tenantLoginPath(tenantId, isSupplier ? PortalRole.Buyer : PortalRole.Supplier);
  const registerPath = tenantRegisterPath(tenantId, portal);

  return (
    <div className={`login-page login-page--${portal}`}>
      <section className="login-hero" aria-labelledby="login-title">
        <a className="login-brand" href={ownPath} aria-label="PMS home">
          <span className="login-brand-mark" aria-hidden="true">P</span>
          <span>{t('login.brand')}</span>
        </a>
        <div className="login-hero-copy">
          <h1 id="login-title">
            {t(isSupplier ? 'login.supplierHeroTitle' : 'login.heroTitle').split('\n').map((line, i) => (
              <span key={line}>
                {i > 0 ? <br /> : null}
                {line}
              </span>
            ))}
          </h1>
          <p className="login-lede">{t(isSupplier ? 'login.supplierLede' : 'login.lede')}</p>
          <ol className="login-flow" aria-label={t('login.kicker')}>
            {flowSteps.map((step) => (
              <li key={step} className="login-flow-item">
                <span className="login-flow-dot" aria-hidden="true" />
                <span className="login-flow-label">{step}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="login-hero-note">
          <span className="login-note-dot" aria-hidden="true" />
          <span>{t('login.note')}</span>
        </div>
      </section>
      <main className="login-main">
        <div className="login-topbar">
          <span className="login-mobile-brand" aria-hidden="true">
            <span className="login-brand-mark login-brand-mark--mobile">P</span>
            <span>{t('login.brand')}</span>
          </span>
          <span className="login-lang">
            <LanguageSwitch />
          </span>
        </div>
        <div className="login-main-center">
          <div className="login-form-wrap">
          <Card className="login-card" variant="borderless">
            <div className="login-card-heading">
              <h2>{t(isSupplier ? 'login.supplierHeading' : 'login.heading')}</h2>
              <p>{t(isSupplier ? 'login.supplierSub' : 'login.sub')}</p>
            </div>
            <form className="login-form" onSubmit={(e) => void submit(e)}>
              <Form layout="vertical" component={false}>
                <Form.Item label={t('login.email')} htmlFor="email" required>
                  <Input
                    id="email"
                    type="email"
                    size="large"
                    prefix={<MailOutlined aria-hidden="true" />}
                    value={email}
                    disabled={busy}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    autoComplete="email"
                    autoFocus
                    inputMode="email"
                    spellCheck={false}
                    placeholder={t('login.emailPh')}
                    required
                  />
                </Form.Item>
                <Form.Item label={t('login.password')} htmlFor="password" required>
                  <Input.Password
                    id="password"
                    size="large"
                    prefix={<LockOutlined aria-hidden="true" />}
                    value={password}
                    disabled={busy}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    autoComplete="current-password"
                    placeholder={t('login.passwordPh')}
                    required
                  />
                </Form.Item>
              </Form>
              {error ? (
                <div ref={errorRef} tabIndex={-1} className="login-error" role="alert">
                  <Alert type="error" message={error} showIcon closable onClose={() => setError(null)} />
                </div>
              ) : null}
              <Button className="login-submit" type="primary" size="large" htmlType="submit" loading={busy} disabled={busy}>
                {t('login.submit')}
              </Button>
            </form>
            <div className="login-register">
              <span>{t('login.noAccount')}</span>
              <Link className="login-register-link" to={registerPath}>
                {t('login.register')}
              </Link>
            </div>
            <div className="login-switch">
              <span>{t(isSupplier ? 'login.switchQuestionBuyer' : 'login.switchQuestionSupplier')}</span>
              <Link to={switchPath}>{t(isSupplier ? 'login.switchToBuyer' : 'login.switchToSupplier')}</Link>
            </div>
          </Card>
          <p className="login-footnote">
            <LockOutlined aria-hidden="true" /> {t('login.secure')}
          </p>
          </div>
        </div>
      </main>
    </div>
  );
}

export function BuyerLoginPage() {
  return <LoginPage portal={PortalRole.Buyer} />;
}

export function SupplierLoginPage() {
  return <LoginPage portal={PortalRole.Supplier} />;
}
