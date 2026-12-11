import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card } from 'antd';
import { PageHeader } from '../ui/PageHeader';

export function ListWorkspace({
  kicker,
  title,
  description,
  actions,
  tabs,
  summary,
  filters,
  alert,
  children,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  tabs?: ReactNode;
  summary?: ReactNode;
  /** Optional CollapsibleSearchPanel between summary and the table card. */
  filters?: ReactNode;
  alert?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={kicker}
        title={title}
        description={description}
        actions={actions}
      />
      {alert}
      {tabs}
      {summary ? <div className="ws-summary">{summary}</div> : null}
      {filters}
      {children}
    </div>
  );
}

export function SummaryChip({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <span className="ws-summary__chip">
      <span>{label}</span>
      <strong>{value}</strong>
    </span>
  );
}

export function DetailWorkspace({
  backTo,
  backLabel = 'Back',
  kicker,
  title,
  description,
  actions,
  status,
  summary,
  aside,
  children,
}: {
  backTo?: string;
  backLabel?: string;
  kicker?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Status indicator rendered next to the document title. */
  status?: ReactNode;
  summary?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="ws-detail">
      {backTo ? (
        <Link className="ws-back" to={backTo}>
          {backLabel}
        </Link>
      ) : null}
      <PageHeader
        kicker={kicker}
        title={title}
        description={description}
        actions={actions}
        status={status}
      />
      <div className={aside ? 'ws-detail__grid has-aside' : 'ws-detail__grid'}>
        <div className="ws-detail__main">
          {summary}
          {children}
        </div>
        {aside ? <aside className="ws-detail__aside">{aside}</aside> : null}
      </div>
    </div>
  );
}

export function FormWorkspace({
  kicker,
  title,
  description,
  actions,
  alert,
  children,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  alert?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="ws-form">
      <PageHeader
        kicker={kicker}
        title={title}
        description={description}
        actions={actions}
      />
      {alert}
      <Card variant="borderless">{children}</Card>
    </div>
  );
}

export function FormSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="ws-form__section">
      <h2 className="ws-form__section-title">{title}</h2>
      {children}
    </section>
  );
}
