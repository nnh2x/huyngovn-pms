import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listBudgetAccounts } from '../../api/budget-accounts';
import { listItems } from '../../api/items';
import type { ItemMaster } from '../../types/item';
import { listFiscalYears, type FiscalPeriod } from '../../api/fiscal';
import {
  createPurchaseRequisition,
  submitPurchaseRequisition,
} from '../../api/purchase-requisitions';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import '../../components/ui/ui.css';

type LineDraft = {
  lineNumber: number;
  budgetAccountId: string;
  itemMasterId: string;
  amount: string;
  description: string;
};

export function BuyerCreatePurchaseRequisitionPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<FiscalPeriod[]>([]);
  const [fiscalPeriodId, setFiscalPeriodId] = useState('');
  const [accounts, setAccounts] = useState<{ id: string; label: string }[]>(
    [],
  );
  const [title, setTitle] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([
    {
      lineNumber: 1,
      budgetAccountId: '',
      itemMasterId: '',
      amount: '1000.00',
      description: 'Line 1',
    },
  ]);

  useEffect(() => {
    if (!session?.token) return;
    void listItems(session.token)
      .then(setCatalogItems)
      .catch(() => setCatalogItems([]));
  }, [session?.token]);
  const [catalogItems, setCatalogItems] = useState<ItemMaster[]>([]);
  const [alsoSubmit, setAlsoSubmit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session?.token) return;
    void (async () => {
      try {
        const years = await listFiscalYears(session.token);
        const open = years.flatMap((y) =>
          y.periods.filter((p) => p.status === 'open'),
        );
        setPeriods(open);
        if (open[0]) setFiscalPeriodId(open[0].id);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load fiscal');
      }
    })();
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token || !fiscalPeriodId) return;
    void (async () => {
      try {
        const rows = await listBudgetAccounts(session.token, fiscalPeriodId);
        setAccounts(
          rows.map((a) => ({
            id: a.id,
            label: `${a.code} — ${a.name}`,
          })),
        );
        if (rows[0]) {
          setLines((prev) =>
            prev.map((l) => ({
              ...l,
              budgetAccountId: l.budgetAccountId || rows[0]!.id,
            })),
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load budgets');
      }
    })();
  }, [session?.token, fiscalPeriodId]);

  function addLine(): void {
    setLines((prev) => [
      ...prev,
      {
        lineNumber: prev.length + 1,
        budgetAccountId: accounts[0]?.id ?? '',
        itemMasterId: '',
        amount: '500.00',
        description: `Line ${prev.length + 1}`,
      },
    ]);
  }

  function onItemPick(index: number, itemId: string): void {
    const item = catalogItems.find((i) => i.id === itemId);
    setLines((prev) =>
      prev.map((l, i) =>
        i === index
          ? {
              ...l,
              itemMasterId: itemId,
              description: item ? `${item.itemCode} — ${item.name}` : l.description,
            }
          : l,
      ),
    );
  }

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!session?.token || !fiscalPeriodId) return;
    if (lines.some((l) => !l.budgetAccountId || !l.amount)) {
      setError('Each line needs a budget account and amount.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let pr = await createPurchaseRequisition(session.token, {
        fiscalPeriodId,
        title: title.trim() || undefined,
        lines: lines.map((l) => ({
          lineNumber: l.lineNumber,
          budgetAccountId: l.budgetAccountId,
          amount: l.amount,
          description: l.description.trim() || undefined,
          itemMasterId: l.itemMasterId || undefined,
        })),
      });
      if (alsoSubmit) {
        pr = await submitPurchaseRequisition(session.token, pr.id);
      }
      void navigate(`/buyer/purchase-requisitions/${pr.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title="New purchase requisition"
        description="Draft with budget-backed lines on an open fiscal period"
        actions={
          <>
            <Link to="/buyer/master/items" className="ui-btn ui-btn--ghost">
              Item catalog
            </Link>
            <Link to="/buyer/purchase-requisitions" className="ui-btn ui-btn--ghost">
              Cancel
            </Link>
          </>
        }
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}

      <form className="ui-data-panel" onSubmit={(ev) => void onSubmit(ev)}>
        <div className="ui-form-grid">
          <label>
            Fiscal period
            <select
              value={fiscalPeriodId}
              onChange={(e) => setFiscalPeriodId(e.target.value)}
              required
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  Period {p.periodNumber} ({p.startDate} → {p.endDate})
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional"
            />
          </label>
        </div>

        <div className="ui-table-wrap" style={{ marginTop: '1rem' }}>
          <table className="ui-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Catalog item</th>
                <th>Budget account</th>
                <th>Amount</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={line.lineNumber}>
                  <td>{line.lineNumber}</td>
                  <td>
                    <select
                      value={line.itemMasterId}
                      onChange={(e) => onItemPick(index, e.target.value)}
                    >
                      <option value="">— Free text —</option>
                      {catalogItems
                        .filter((i) => i.status === 'active')
                        .map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.itemCode} — {i.name}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td>
                    <select
                      value={line.budgetAccountId}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((r, i) =>
                            i === index
                              ? { ...r, budgetAccountId: e.target.value }
                              : r,
                          ),
                        )
                      }
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      value={line.amount}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((r, i) =>
                            i === index ? { ...r, amount: e.target.value } : r,
                          ),
                        )
                      }
                    />
                  </td>
                  <td>
                    <input
                      value={line.description}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((r, i) =>
                            i === index
                              ? { ...r, description: e.target.value }
                              : r,
                          ),
                        )
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ui-form-actions" style={{ marginTop: '1rem' }}>
          <button
            type="button"
            className="ui-btn ui-btn--ghost"
            onClick={addLine}
          >
            Add line
          </button>
          <label>
            <input
              type="checkbox"
              checked={alsoSubmit}
              onChange={(e) => setAlsoSubmit(e.target.checked)}
            />{' '}
            Submit for approval after save
          </label>
          <button
            type="submit"
            className="ui-btn ui-btn--primary"
            disabled={busy || periods.length === 0}
          >
            {busy ? 'Saving…' : 'Create requisition'}
          </button>
        </div>
      </form>
    </>
  );
}