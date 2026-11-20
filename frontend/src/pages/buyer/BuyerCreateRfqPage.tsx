import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  createSourcingEvent,
  listEligiblePrLines,
} from '../../api/sourcing-events';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import type { EligiblePrLine } from '../../types/sourcing';
import '../../components/ui/ui.css';

type LineDraft = EligiblePrLine & { selected: boolean; amount: string };

export function BuyerCreateRfqPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [prId, setPrId] = useState('');
  const [title, setTitle] = useState('');
  const [deadline, setDeadline] = useState('');
  const [eventType, setEventType] = useState<'rfq' | 'rfp'>('rfq');
  const [evaluationCriteria, setEvaluationCriteria] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadingLines, setLoadingLines] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function loadLines(): Promise<void> {
    if (!session?.token || !prId.trim()) return;
    setLoadingLines(true);
    setError(null);
    try {
      const rows = await listEligiblePrLines(session.token, prId.trim());
      setLines(
        rows.map((row) => ({
          ...row,
          selected: true,
          amount: row.remainingAmount,
        })),
      );
      if (rows.length === 0) {
        setError('No eligible lines on this approved PR (or already fully sourced).');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lines');
      setLines([]);
    } finally {
      setLoadingLines(false);
    }
  }

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!session?.token) return;
    const chosen = lines.filter((l) => l.selected);
    if (chosen.length === 0) {
      setError('Select at least one line.');
      return;
    }
    if (!title.trim() || !deadline) {
      setError('Title and response deadline are required.');
      return;
    }
    if (eventType === 'rfp' && !evaluationCriteria.trim()) {
      setError('Evaluation criteria is required for RFP.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const event = await createSourcingEvent(session.token, {
        eventType,
        title: title.trim(),
        responseDeadline: new Date(deadline).toISOString(),
        idempotencyKey: crypto.randomUUID(),
        evaluationCriteria:
          eventType === 'rfp' ? evaluationCriteria.trim() : undefined,
        lines: chosen.map((l) => ({
          purchaseRequisitionLineId: l.purchaseRequisitionLineId,
          amount: l.amount,
        })),
      });
      void navigate(`/buyer/sourcing/${event.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        kicker="Procurement / Sourcing"
        title="Create RFQ / RFP"
        description="Source approved purchase requisition lines into a new event"
        actions={
          <Link to="/buyer/sourcing" className="ui-btn ui-btn--ghost">
            Cancel
          </Link>
        }
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}

      <form className="ui-data-panel" onSubmit={(ev) => void onSubmit(ev)}>
        <div className="ui-form-grid">
          <label>
            Purchase requisition ID
            <input
              value={prId}
              onChange={(e) => setPrId(e.target.value)}
              placeholder="UUID from PR detail"
              required
            />
          </label>
          <div className="ui-form-actions">
            <button
              type="button"
              className="ui-btn ui-btn--ghost"
              disabled={loadingLines}
              onClick={() => void loadLines()}
            >
              {loadingLines ? 'Loading…' : 'Load eligible lines'}
            </button>
          </div>
        </div>

        <hr
          style={{
            margin: '1rem 0',
            border: 0,
            borderTop: '1px solid var(--ui-border)',
          }}
        />

        <div className="ui-form-grid">
          <label>
            Event type
            <select
              value={eventType}
              onChange={(e) =>
                setEventType(e.target.value as 'rfq' | 'rfp')
              }
            >
              <option value="rfq">RFQ</option>
              <option value="rfp">RFP</option>
            </select>
          </label>
          <label>
            Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>
          <label>
            Response deadline
            <input
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              required
            />
          </label>
          {eventType === 'rfp' ? (
            <label className="ui-form-span-2">
              Evaluation criteria
              <textarea
                value={evaluationCriteria}
                onChange={(e) => setEvaluationCriteria(e.target.value)}
                rows={3}
              />
            </label>
          ) : null}
        </div>

        {lines.length > 0 ? (
          <div className="ui-table-wrap" style={{ marginTop: '1rem' }}>
            <table className="ui-table">
              <thead>
                <tr>
                  <th />
                  <th>#</th>
                  <th>Line amount</th>
                  <th>Remaining</th>
                  <th>Source amount</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => (
                  <tr key={line.purchaseRequisitionLineId}>
                    <td>
                      <input
                        type="checkbox"
                        checked={line.selected}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((r) =>
                              r.purchaseRequisitionLineId ===
                              line.purchaseRequisitionLineId
                                ? { ...r, selected: e.target.checked }
                                : r,
                            ),
                          )
                        }
                      />
                    </td>
                    <td>{line.lineNumber}</td>
                    <td>{line.lineAmount}</td>
                    <td>{line.remainingAmount}</td>
                    <td>
                      <input
                        value={line.amount}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((r) =>
                              r.purchaseRequisitionLineId ===
                              line.purchaseRequisitionLineId
                                ? { ...r, amount: e.target.value }
                                : r,
                            ),
                          )
                        }
                        style={{ width: '8rem' }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <div className="ui-form-actions" style={{ marginTop: '1rem' }}>
          <button
            type="submit"
            className="ui-btn ui-btn--primary"
            disabled={submitting || lines.length === 0}
          >
            {submitting ? 'Creating…' : 'Create event'}
          </button>
        </div>
      </form>
    </>
  );
}