import { supplierKpis } from '../../data/mock/dashboard';
import { StatCard } from '../../components/ui/StatCard';
import { PageHeader } from '../../components/ui/PageHeader';
import { MockBanner } from '../shared/MockBanner';
import '../../components/ui/ui.css';

export function SupplierDashboardPage() {
  return (
    <>
      <MockBanner />
      <PageHeader
        title="Supplier dashboard"
        description="Tổng quan lời mời, báo giá và PO (mock)."
      />
      <div className="ui-grid-4">
        {supplierKpis.map((k) => (
          <StatCard
            key={k.id}
            label={k.label}
            value={k.value}
            hint={k.hint}
          />
        ))}
      </div>
    </>
  );
}