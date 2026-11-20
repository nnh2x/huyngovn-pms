import { apiUrl } from './config.js';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
    readonly path: string,
  ) {
    super(`API ${path} → ${status}: ${body.slice(0, 200)}`);
  }
}

export async function apiJson<T>(
  method: string,
  path: string,
  token: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new ApiError(res.status, text, path);
  return text ? (JSON.parse(text) as T) : ({} as T);
}

export async function login(
  email: string,
  password: string,
): Promise<string> {
  const res = await fetch(`${apiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const text = await res.text();
  if (!res.ok) throw new ApiError(res.status, text, '/auth/login');
  const data = JSON.parse(text) as { accessToken: string };
  if (!data.accessToken) throw new Error('login missing accessToken');
  return data.accessToken;
}

export async function registerUser(
  email: string,
  password: string,
  role: string,
  tenantId?: string,
): Promise<string> {
  const res = await fetch(`${apiUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      tenantId
        ? { email, password, role, tenantId }
        : { email, password, role },
    ),
  });
  const text = await res.text();
  if (!res.ok) throw new ApiError(res.status, text, '/auth/register');
  return (JSON.parse(text) as { accessToken: string }).accessToken;
}

export function userIdFromToken(token: string): string {
  const payload = JSON.parse(
    Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'),
  ) as { sub: string };
  return payload.sub;
}

export async function approveInboxForInstance(
  token: string,
  instanceId: string,
  comment?: string,
): Promise<void> {
  const inbox = await apiJson<
    { id: string; instanceId: string; status: string }[]
  >('GET', '/approval-instances/tasks/inbox', token);
  const task = inbox.find(
    (t) => t.instanceId === instanceId && t.status === 'pending',
  );
  if (!task) throw new Error(`inbox task missing for instance ${instanceId}`);
  await apiJson('POST', `/approval-instances/tasks/${task.id}/approve`, token, {
    idempotencyKey: `wf-approve-${Date.now()}`,
    comment,
  });
}