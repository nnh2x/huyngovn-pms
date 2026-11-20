import type { ReactNode } from 'react';
import './ui.css';

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="ui-page-header">
      <div className="ui-page-header__intro">
        {kicker ? <p className="ui-page-header__kicker">{kicker}</p> : null}
        <h1>{title}</h1>
        {description ? (
          <p className="ui-page-header__lede">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="ui-page-header__actions">{actions}</div> : null}
    </header>
  );
}