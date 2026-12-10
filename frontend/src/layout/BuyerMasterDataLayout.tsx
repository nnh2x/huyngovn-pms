import { Outlet, useLocation } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader';
import { useI18n } from '../i18n/LocaleProvider';
import { MASTER_NAV_ITEMS } from './nav-config';

/**
 * Master-data screens are separate pages reached from the "Master Data"
 * dropdown in the main sidebar (see AppShell). This layout only renders
 * the per-item header + the routed panel — no second in-page nav.
 */
export function BuyerMasterDataLayout() {
  const { t } = useI18n();
  const location = useLocation();

  const active = MASTER_NAV_ITEMS.find((item) => item.to === location.pathname || location.pathname.startsWith(`${item.to}/`));

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.buyer')}
        title={active ? t(active.labelKey) : t('nav.group.master')}
      />
      <Outlet />
    </div>
  );
}
