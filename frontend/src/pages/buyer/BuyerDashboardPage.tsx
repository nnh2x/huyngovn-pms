import {
  buyerKpis,
  pipelineStages,
  recentActivity,
} from '../../data/mock/dashboard';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { MockBanner } from '../shared/MockBanner';
import '../../components/ui/ui.css';
import '../shared/page-widgets.css';

export function BuyerDashboardPage() {
  return (
    <>
      <MockBanner />
      <PageHeader
        title="Procurement dashboard"
        description="Tổng quan chuỗi PR → sourcing → award → PO. Dữ liệu demo (PMS-78)."
      />
      <div className="ui-grid-4">
        {buyerKpis.map((k) => (
          <StatCard key={k.id} stat={k} />
        ))}
      </div>
      <div className="ui-grid-2" style={{ marginTop: '1rem' }}>
        <section className="ui-card">
          <h2>Pipeline</h2>
          <ul className="pipeline-list">
            {pipelineStages.map((s) => (
              <li key={s.id}>
                <span>{s.label}</span>
                <div className="pipeline-bar">
                  <div style={{ width: `${s.pct}%` }} />
                </div>
                <strong>{s.count}</strong>
              </li>
            ))}
          </ul>
        </section>
        <section className="ui-card">
          <h2>Hoạt động gần đây</h2>
          <ul className="activity-list">
            {recentActivity.map((a) => (
              <li key={a.id}>
                <time>{a.time}</time>
                <p>{a.text}</p>
                <span className="muted">{a.actor}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}