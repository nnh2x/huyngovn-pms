import { useMemo } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'antd';
import type { MenuProps } from 'antd';
import { PageHeader } from '../components/ui/PageHeader';
import { useI18n } from '../i18n/LocaleProvider';
import { MASTER_NAV_ITEMS } from './nav-config';
import { navIconForPath } from './nav-icons';

export function BuyerMasterDataLayout() {
  const { t } = useI18n();
  const location = useLocation();

  const items = useMemo<MenuProps['items']>(
    () =>
      MASTER_NAV_ITEMS.map((item) => ({
        key: item.to,
        icon: navIconForPath(item.to),
        label: <Link to={item.to}>{t(item.labelKey)}</Link>,
      })),
    [t],
  );

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.buyer')}
        title={t('nav.group.master')}
      />
      <div className="ws-master">
        <nav className="ws-master__nav" aria-label={t('nav.group.master')}>
          <Menu
            mode="inline"
            selectedKeys={[location.pathname]}
            items={items}
            style={{ background: 'transparent' }}
          />
        </nav>
        <div className="ws-master__content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
