import axios, { type AxiosError } from 'axios';

const apiBase = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

type ErrorBody = { message?: string | string[]; statusCode?: number };

export const http = axios.create({
  baseURL: apiBase,
  headers: { Accept: 'application/json' },
});

http.interceptors.request.use((config) => {
  const raw = sessionStorage.getItem('pms.session');
  if (!raw) return config;
  try {
    const session = JSON.parse(raw) as { token?: string };
    if (session.token) {
      config.headers.Authorization = `Bearer ${session.token}`;
    }
  } catch {
    /* ignore malformed session */
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ErrorBody>) => {
    const raw = error.response?.data?.message;
    const message = Array.isArray(raw)
      ? raw.join(', ')
      : raw || error.message || 'Request failed';
    return Promise.reject(new Error(message));
  },
);
