import type { ReactNode } from 'react';
import './ui.css';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="ui-page-header">
      <div>
        <h1>{title}</h1>
        {description ? (
          <p className="ui-page-header__lede">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </header>
  );
}