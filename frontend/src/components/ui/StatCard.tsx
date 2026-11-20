import type { KpiStat } from '../../data/mock/dashboard';
import './ui.css';

export function StatCard({ stat }: { stat: KpiStat }) {
  return (
    <article className="ui-card ui-stat">
      <span className="ui-stat__label">{stat.label}</span>
      <span className="ui-stat__value">{stat.value}</span>
      <span className="ui-stat__hint">{stat.hint}</span>
    </article>
  );
}