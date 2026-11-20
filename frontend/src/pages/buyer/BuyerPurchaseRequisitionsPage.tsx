import { mockPurchaseRequisitions } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { MockBanner } from '../shared/MockBanner';
import '../shared/page-widgets.css';
import '../../components/ui/ui.css';

export function BuyerPurchaseRequisitionsPage() {
  return (
    <>
      <MockBanner />
      <PageHeader
        title="Purchase requisitions"
        description="Danh sách PR — tạo mới & chi tiết (FE-04 / mock)."
        actions={
          <button type="button" className="ui-btn ui-btn--primary">
            Tạo PR
          </button>
        }
      />
      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Số chứng từ</th>
              <th>Tiêu đề</th>
              <th>Người yêu cầu</th>
              <th>Giá trị (VND)</th>
              <th>Trạng thái</th>
              <th>Cập nhật</th>
            </tr>
          </thead>
          <tbody>
            {mockPurchaseRequisitions.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong>{row.number}</strong>
                </td>
                <td>{row.title}</td>
                <td>{row.requester}</td>
                <td>{row.amount}</td>
                <td>
                  <Badge status={row.status} />
                </td>
                <td>{row.updated}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}