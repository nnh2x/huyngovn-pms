import { mockQuotations } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { MockBanner } from '../shared/MockBanner';
import '../../components/ui/ui.css';

export function SupplierQuotationsPage() {
  return (
    <>
      <MockBanner />
      <PageHeader
        title="Báo giá"
        description="Draft, submit, clarify & versions (PMS-83, mock)."
        actions={
          <button type="button" className="ui-btn ui-btn--primary">
            Tạo báo giá
          </button>
        }
      />
      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Số QT</th>
              <th>Sự kiện</th>
              <th>Tổng tiền</th>
              <th>Phiên bản</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {mockQuotations.map((row) => (
              <tr key={row.id}>
                <td>{row.doc}</td>
                <td>{row.event}</td>
                <td>{row.total}</td>
                <td>v{row.version || '—'}</td>
                <td>
                  <Badge status={row.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}