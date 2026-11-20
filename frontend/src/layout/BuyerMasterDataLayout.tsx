import { Menu } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader';

const BASE = '/buyer/master';

const LINKS = [
  { to: 'items', label: 'Items' },
  { to: 'uom', label: 'UOM' },
  { to: 'locations', label: 'Locations' },
  { to: 'cost-centers', label: 'Cost centers' },
  { to: 'organization', label: 'Organization' },
  { to: 'fiscal-budget', label: 'Fiscal & budget' },
  { to: 'company', label: 'Company' },
  { to: 'procurement', label: 'Procurement' },
  { to: 'approvals', label: 'Approval workflows' },
  { to: 'employees', label: 'Employees' },
  { to: 'suppliers', label: 'Suppliers' },
] as const;

export function BuyerMasterDataLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const activeKey = location.pathname.startsWith(BASE)
    ? location.pathname.slice(BASE.length + 1).split('/')[0] || 'items'
    : 'items';

  return (
    <>
      <PageHeader
        kicker="Master data"
        title="Tenant master data"
        description="Catalog, org structure, fiscal/budget setup, and procurement defaults"
      />
      <Menu
        mode="horizontal"
        selectedKeys={[activeKey]}
        items={LINKS.map((link) => ({
          key: link.to,
          label: link.label,
        }))}
        onClick={({ key }) => navigate(key)}
        style={{ marginBottom: 16, lineHeight: 'unset', flexWrap: 'wrap' }}
        aria-label="Master data sections"
      />
      <Outlet />
    </>
  );
}