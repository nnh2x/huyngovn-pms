import type { ReactNode } from "react";
import { TableToolbar } from "../ui/TableToolbar";

export function FilterBar({ children }: { children: ReactNode }) {
  return <TableToolbar>{children}</TableToolbar>;
}
