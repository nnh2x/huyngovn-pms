import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listSourcingEvents } from '../../api/sourcing-events';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SourcingEventListItem } from '../../types/sourcing';
import '../../components/ui/ui.css';

type Props = {
  kicker: string;
  title: string;
  description: string;
  defaultTab: 'evaluation' | 'quotes';
};

export function BuyerSourcingHubPage({
  kicker,
  title,
  description,
  defaultTab,
}: Props) {
  const { session } = useAuth();
  const [rows, setRows] = useState<SourcingEventListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      const res = await listSourcingEvents(session.token, { limit: 50 });
      setRows(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <PageHeader kicker={kicker} title={title} description={description} />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}
      <section className="ui-data-panel">
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Title</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.documentNumber}</td>
                  <td>{row.title}</td>
                  <td>
                    <Badge status={row.status} />
                  </td>
                  <td>
                    <Link
                      to={`/buyer/sourcing/${row.id}?tab=${defaultTab}`}
                      className="ui-btn ui-btn--ghost"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}