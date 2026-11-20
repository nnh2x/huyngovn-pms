import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listMyPurchaseOrders } from '../../api/purchase-orders';
import { useAuth } from '../../context/AuthContext';
import { useMocks } from '../../config/features';
import { mockPurchaseOrders } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { PurchaseOrderListItem } from '../../types/purchase-order';
import '../../components/ui/ui.css';

function formatMoney(v: string, currency: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: currency || 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

export function SupplierPurchaseOrdersPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<PurchaseOrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      if (useMocks) {
        setRows(
          mockPurchaseOrders
            .filter((m) => m.status === 'issued')
            .map((m) => ({
              id: m.id,
              documentNumber: m.documentNumber,
              status: m.status,
              approvalStatus: 'approved',
              supplierConfirmationStatus: m.supplierConfirmationStatus,
              supplierTenantId: session.tenantId,
              currency: 'VND',
              totalAmount: m.totalAmount,
              issuedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            })),
        );
      } else {
        setRows(await listMyPurchaseOrders(session.token));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, session?.tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <PageHeader
        kicker="Supplier / Fulfillment"
        title="Purchase orders"
        description="Issued POs awaiting confirmation, shipment and invoicing"
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}

      <section className="ui-data-panel">
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>PO number</th>
                <th>Total</th>
                <th>Your ACK</th>
                <th>Issued</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link to={`/supplier/purchase-orders/${row.id}`}>
                      <strong>{row.documentNumber}</strong>
                    </Link>
                  </td>
                  <td>{formatMoney(row.totalAmount, row.currency)}</td>
                  <td>
                    <Badge status={row.supplierConfirmationStatus} />
                  </td>
                  <td>
                    {row.issuedAt
                      ? new Date(row.issuedAt).toLocaleDateString()
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 ? (
          <p className="ui-muted">No issued purchase orders.</p>
        ) : null}
      </section>
    </>
  );
}