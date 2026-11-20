import { NavLink, Outlet } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader';
import '../components/ui/ui.css';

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
  return (
    <>
      <PageHeader
        kicker="Master data"
        title="Tenant master data"
        description="Catalog, org structure, fiscal/budget setup, and procurement defaults"
      />
      <nav
        className="ui-data-panel__controls"
        style={{ marginBottom: '1rem', flexWrap: 'wrap' }}
        aria-label="Master data sections"
      >
        {LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) =>
              isActive ? 'ui-btn ui-btn--primary' : 'ui-btn ui-btn--ghost'
            }
            end={false}
          >
            {link.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}