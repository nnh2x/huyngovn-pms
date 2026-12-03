import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Segmented } from 'antd';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AuthSession, PortalRole } from '../types/auth';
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
  const [password, setPassword] = useState('');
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
      <section className="login-hero" aria-labelledby="login-title">
        <a className="login-brand" href="/login" aria-label="PMS home">
          <span className="login-brand-mark" aria-hidden="true">P</span>
          <span>Procurement Management</span>
        </a>
        <div className="login-hero-copy">
          <p className="login-kicker">PMS · ENTERPRISE PROCUREMENT</p>
          <h1 id="login-title">Mua sắm minh bạch.<br />Vận hành hiệu quả.</h1>
          <p className="login-lede">
            Một không gian làm việc kết nối đội ngũ mua hàng và nhà cung cấp,
            từ yêu cầu đến đơn hàng.
          </p>
        </div>
        <div className="login-hero-note">
          <span className="login-note-dot" aria-hidden="true" />
          <span>Nền tảng quản lý mua sắm doanh nghiệp</span>
        </div>
      </section>
      <Card className="login-card" bordered={false}>
        <div className="login-card-heading">
          <p className="login-card-eyebrow">CHÀO MỪNG TRỞ LẠI</p>
          <h2>Đăng nhập tài khoản</h2>
          <p>Chọn không gian làm việc để tiếp tục.</p>
        </div>
        <Segmented
          block
          value={portal}
          onChange={(v) => setPortal(v as PortalRole)}
          options={[
            { label: 'Buyer · Mua hàng', value: 'buyer' },
            { label: 'Supplier · Nhà cung cấp', value: 'supplier' },
          ]}
          aria-label="Chọn cổng làm việc"
        />
        <form className="login-form" onSubmit={(e) => void submit(e, 'login')}>
          <Form layout="vertical" component={false}>
            <Form.Item label="Email" required>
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
            <Form.Item label="Password" required>
              <Input.Password
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                required
              />
            </Form.Item>
          </Form>
          {error ? (
            <Alert type="error" message={error} showIcon />
          ) : null}
          <Button className="login-submit" type="primary" htmlType="submit" loading={busy}>
            Đăng nhập
          </Button>
        </form>
        <div className="login-register">
          <span>Chưa có tài khoản?</span>
          <Button type="link" disabled={busy} onClick={(e) => void submit(e, 'register')}>
            Đăng ký ngay
          </Button>
        </div>
        <details className="login-tenant">
          <summary>Đăng ký với Tenant ID</summary>
          <Input
            id="tenant"
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            autoComplete="organization"
            placeholder="Nhập Tenant ID"
            aria-label="Tenant ID"
          />
        </details>
      </Card>
    </div>
  );
}
