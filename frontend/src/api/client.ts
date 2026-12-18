import axios, { type AxiosError } from "axios";
import { notifyRequestError } from "../utils/notify";

const apiBase = import.meta.env.VITE_API_BASE_URL || "/api/v1";

type ErrorBody = { message?: string | string[]; statusCode?: number };

export const http = axios.create({
  baseURL: apiBase,
  headers: { Accept: "application/json" },
});

console.log("API BASE =", import.meta.env.VITE_API_BASE_URL);

http.interceptors.request.use((config) => {
  const raw = sessionStorage.getItem("pms.session");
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
      ? raw.join(", ")
      : raw || error.message || "Request failed";
    const status = error.response?.status;
    // Server/network failures are surfaced globally as an Ant Design
    // notification; 4xx business errors stay with the calling form.
    if (
      error.code !== "ERR_CANCELED" &&
      (status === undefined || status >= 500)
    ) {
      notifyRequestError(status, message);
    }
    return Promise.reject(new Error(message));
  },
);
