import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { baseApi } from "../api/baseApi";
import { useAppDispatch } from "../store/hooks";
import { setSessionContext } from "../store/sessionSlice";
import type { AuthSession, PortalRole } from "../types/auth";

const SESSION_KEY = "pms.session";

type AuthContextValue = {
  session: AuthSession | null;
  setSession: (session: AuthSession | null) => void;
  portal: PortalRole;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed.portal) parsed.portal = "buyer";
    return parsed;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const [session, setSessionState] = useState<AuthSession | null>(
    readStoredSession,
  );

  const setSession = useCallback(
    (next: AuthSession | null) => {
      if (next) sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      else sessionStorage.removeItem(SESSION_KEY);
      dispatch(baseApi.util.resetApiState());
      dispatch(
        setSessionContext({
          tenantId: next?.tenantId ?? null,
          portal: next?.portal ?? null,
        }),
      );
      setSessionState(next);
    },
    [dispatch],
  );

  useEffect(() => {
    dispatch(
      setSessionContext({
        tenantId: session?.tenantId ?? null,
        portal: session?.portal ?? null,
      }),
    );
  }, [dispatch, session?.tenantId, session?.portal]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      setSession,
      portal: session?.portal ?? "buyer",
    }),
    [session, setSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
