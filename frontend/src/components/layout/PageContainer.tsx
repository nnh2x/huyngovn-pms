import type { ReactNode } from 'react';

const CONTENT_MAX_PX = 1152;
const PAGE_PADDING_PX = 24;

type PageContainerProps = {
  children: ReactNode;
  /** Full-bleed tables (no max-width). */
  fullWidth?: boolean;
};

export function PageContainer({
  children,
  fullWidth = false,
}: PageContainerProps) {
  return (
    <div
      style={{
        width: '100%',
        maxWidth: fullWidth ? undefined : CONTENT_MAX_PX,
        margin: fullWidth ? undefined : '0 auto',
        padding: PAGE_PADDING_PX,
        boxSizing: 'border-box',
      }}
    >
      {children}
    </div>
  );
}