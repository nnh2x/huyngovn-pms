import { mockSourcingEvents } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { MockBanner } from '../shared/MockBanner';
import '../../components/ui/ui.css';

export function BuyerSourcingPage() {
  return (
    <>
      <MockBanner />
      <PageHeader
        title="Sourcing events"
        description="RFQ/RFP từ PR đã duyệt — mock (PMS-81)."
        actions={
          <button type="button" className="ui-btn ui-btn--primary">
            Tạo RFQ
          </button>
        }
      />
      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Mã</th>
              <th>Tiêu đề</th>
              <th>Loại</th>
              <th>Deadline</th>
              <th>NCC</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {mockSourcingEvents.map((row) => (
              <tr key={row.id}>
                <td>{row.code}</td>
                <td>{row.title}</td>
                <td>{row.type.toUpperCase()}</td>
                <td>{row.deadline}</td>
                <td>{row.suppliers}</td>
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