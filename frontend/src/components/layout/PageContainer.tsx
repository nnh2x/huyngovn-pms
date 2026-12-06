import type { ReactNode } from 'react';

type PageContainerProps = {
  children: ReactNode;
  /** Kept for callers. Content is always the full width of the workspace. */
  fullWidth?: boolean;
};

export function PageContainer({ children }: PageContainerProps) {
  return <div className="page-container">{children}</div>;
}
