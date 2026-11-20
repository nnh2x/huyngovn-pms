import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Segmented, Space } from 'antd';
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
      <Card className="login-card" bordered={false}>
        <Segmented
          block
          value={portal}
          onChange={(v) => setPortal(v as PortalRole)}
          options={[
            { label: 'Buyer', value: 'buyer' },
            { label: 'Supplier', value: 'supplier' },
          ]}
          aria-label="Portal"
        />
        <form className="login-form" onSubmit={(e) => void submit(e, 'login')}>
          <Form layout="vertical" component={false}>
            <Form.Item label="Tenant ID (khi đăng ký)">
              <Input
                id="tenant"
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
                autoComplete="organization"
                placeholder="UUID — bắt buộc cho Register"
              />
            </Form.Item>
            <Form.Item label="Email" required>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Form.Item>
            <Form.Item label="Password" required>
              <Input.Password
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Form.Item>
          </Form>
          {error ? (
            <Alert type="error" message={error} showIcon style={{ marginBottom: 12 }} />
          ) : null}
          <Space className="login-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
            <Button disabled={busy} onClick={(e) => void submit(e, 'register')}>
              Register
            </Button>
            <Button type="primary" htmlType="submit" loading={busy}>
              Đăng nhập
            </Button>
          </Space>
        </form>
      </Card>
    </div>
  );
}