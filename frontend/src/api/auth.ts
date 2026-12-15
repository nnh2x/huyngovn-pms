import { useMemo } from "react";
import { createAsyncThunk } from "@reduxjs/toolkit";
import { http } from "./client";
import { useAppDispatch } from "../store/hooks";

export type AuthTokenResult = {
  accessToken: string;
  tenantId?: string;
  mustChangePassword?: boolean;
};

export type LoginBody = {
  email: string;
  password: string;
};

export type RegisterBody = {
  email: string;
  password: string;
  role: string;
  tenantId: string;
};

export type LoginLockout = {
  email: string;
  tenantId: string | null;
  role: string | null;
  failures: number;
  lastFailureAt: string;
  lockedUntil: string;
};

export type UnlockLoginResult = {
  email: string;
  unlocked: boolean;
  clearedFailures: number;
};

export const loginRequest = createAsyncThunk(
  "auth/login",
  async (body: LoginBody, { signal }) => {
    return (await http.post<AuthTokenResult>("/auth/login", body, { signal }))
      .data;
  },
);

export const supplierLoginRequest = createAsyncThunk(
  "auth/supplierLogin",
  async (body: LoginBody, { signal }) => {
    return (
      await http.post<AuthTokenResult>("/auth/supplier/login", body, { signal })
    ).data;
  },
);

export const registerRequest = createAsyncThunk(
  "auth/register",
  async (body: RegisterBody, { signal }) => {
    return (
      await http.post<AuthTokenResult>("/auth/register", body, { signal })
    ).data;
  },
);

export function useAuthApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      login: (body: LoginBody) => dispatch(loginRequest(body)).unwrap(),
      loginSupplier: (body: LoginBody) =>
        dispatch(supplierLoginRequest(body)).unwrap(),
      register: (body: RegisterBody) =>
        dispatch(registerRequest(body)).unwrap(),
      changePassword: (body: {
        currentPassword: string;
        newPassword: string;
      }) =>
        http
          .post<AuthTokenResult>("/auth/change-password", body)
          .then((response) => response.data),
      getLoginLockouts: () =>
        http
          .get<LoginLockout[]>("/auth/admin/login-lockouts")
          .then((response) => response.data),
      unlockLogin: (email: string) =>
        http
          .post<UnlockLoginResult>("/auth/admin/unlock-login", { email })
          .then((response) => response.data),
    }),
    [dispatch],
  );
}
