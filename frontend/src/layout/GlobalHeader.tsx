import { useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AutoComplete,
  Breadcrumb,
  Button,
  Layout,
  Popover,
  Space,
  Tooltip,
  Typography,
} from 'antd';
import {
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import { NotificationInboxPanel } from '../components/workspace/NotificationInboxPanel';
import { useI18n } from '../i18n/LocaleProvider';
import { useShellStatus } from './ShellStatusContext';
import { searchableNavForPortal } from './nav-config';
import { UserDropdown } from './UserDropdown';

const { Header } = Layout;

export function GlobalHeader({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { session } = useAuth();
  const { t } = useI18n();
  const { health, meta } = useShellStatus();
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const portal = session?.portal ?? 'buyer';
  const searchableItems = searchableNavForPortal(portal);

  const crumbs = useMemo(() => {
    const home = searchableItems[0];
    const match = [...searchableItems]
      .sort((a, b) => b.to.length - a.to.length)
      .find(
        (item) =>
          location.pathname === item.to ||
          location.pathname.startsWith(`${item.to}/`),
      );
    const trail: { title: ReactNode }[] = [];
    if (home) trail.push({ title: <Link to={home.to}>{t(home.labelKey)}</Link> });
    if (match && match.to.startsWith('/buyer/master/')) {
      trail.push({ title: <Link to="/buyer/master">{t('nav.group.master')}</Link> });
    }
    if (match && match.to !== home?.to) {
      trail.push({ title: <Link to={match.to}>{t(match.labelKey)}</Link> });
    }
    if (match && location.pathname !== match.to) {
      trail.push({ title: t('shell.detail') });
    }
    return trail;
  }, [searchableItems, location.pathname, t]);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    return searchableItems
      .filter((item) => !q || t(item.labelKey).toLowerCase().includes(q))
      .map((item) => ({ value: item.to, label: t(item.labelKey) }));
  }, [searchableItems, query, t]);

  return (
    <Header className="global-header">
      <Space size={8} className="global-header__start">
        <Tooltip title={collapsed ? t('shell.expand') : t('shell.collapse')}>
          <Button
            type="text"
            aria-label={collapsed ? t('shell.expand') : t('shell.collapse')}
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={onToggle}
          />
        </Tooltip>
        <Breadcrumb items={crumbs} />
      </Space>
      <AutoComplete
        className="global-header__search"
        value={query}
        options={options}
        onChange={setQuery}
        onSelect={(path) => {
          setQuery('');
          navigate(path);
        }}
        placeholder={t('shell.search')}
        aria-label={t('shell.search')}
      />
      <Space size={4} className="global-header__end">
        <NotificationInboxPanel />
        <Popover
          trigger="click"
          title={t('shell.help')}
          content={
            <Space direction="vertical" size={4}>
              <Typography.Text>
                API {health}
                {meta ? ` · ${meta.name} ${meta.version}` : ''}
              </Typography.Text>
              <Typography.Text type="secondary">
                {portal === 'buyer' ? t('shell.buyerPortal') : t('shell.supplierPortal')}
              </Typography.Text>
            </Space>
          }
        >
          <Button
            type="text"
            aria-label={t('shell.help')}
            icon={<QuestionCircleOutlined />}
          />
        </Popover>
        <UserDropdown />
      </Space>
    </Header>
  );
}
