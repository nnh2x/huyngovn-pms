import { mockInvitations } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { MockBanner } from '../shared/MockBanner';
import '../../components/ui/ui.css';

export function SupplierInvitationsPage() {
  return (
    <>
      <MockBanner />
      <PageHeader
        title="Lời mời sourcing"
        description="Inbox invitation — accept/decline (PMS-82, mock)."
      />
      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Sự kiện</th>
              <th>Buyer</th>
              <th>Deadline</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {mockInvitations.map((row) => (
              <tr key={row.id}>
                <td>{row.event}</td>
                <td>{row.buyer}</td>
                <td>{row.deadline}</td>
                <td>
                  <Badge status={row.status} />
                </td>
                <td>
                  {row.status === 'invited' ? (
                    <button type="button" className="ui-btn ui-btn--primary">
                      Phản hồi
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}