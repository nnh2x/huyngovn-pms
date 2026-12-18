import { createContext, useContext, type ReactNode } from "react";

export type ShellStatus = {
  health: string;
  meta: { name: string; version: string } | null;
};

const ShellStatusContext = createContext<ShellStatus | null>(null);

export function ShellStatusProvider({
  value,
  children,
}: {
  value: ShellStatus;
  children: ReactNode;
}) {
  return (
    <ShellStatusContext.Provider value={value}>
      {children}
    </ShellStatusContext.Provider>
  );
}

export function useShellStatus(): ShellStatus {
  const ctx = useContext(ShellStatusContext);
  if (!ctx) {
    return { health: "…", meta: null };
  }
  return ctx;
}
