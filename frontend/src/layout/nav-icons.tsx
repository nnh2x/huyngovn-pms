import type { ReactNode } from 'react';
import {
  AuditOutlined,
  BarChartOutlined,
  DatabaseOutlined,
  DashboardOutlined,
  FileTextOutlined,
  FundOutlined,
  InboxOutlined,
  MailOutlined,
  ReconciliationOutlined,
  SearchOutlined,
  ShoppingOutlined,
  SwapOutlined,
  TrophyOutlined,
} from '@ant-design/icons';

const ICON_BY_PATH: Record<string, ReactNode> = {
  '/buyer/dashboard': <DashboardOutlined />,
  '/buyer/purchase-requisitions': <FileTextOutlined />,
  '/buyer/approvals': <AuditOutlined />,
  '/buyer/sourcing': <SearchOutlined />,
  '/buyer/supplier-quotations': <SwapOutlined />,
  '/buyer/evaluation': <TrophyOutlined />,
  '/buyer/purchase-orders': <ShoppingOutlined />,
  '/buyer/goods-receipts': <InboxOutlined />,
  '/buyer/invoice-matching': <ReconciliationOutlined />,
  '/buyer/master/items': <DatabaseOutlined />,
  '/buyer/budget': <FundOutlined />,
  '/buyer/reports': <BarChartOutlined />,
  '/supplier/dashboard': <DashboardOutlined />,
  '/supplier/invitations': <MailOutlined />,
  '/supplier/quotations': <SwapOutlined />,
  '/supplier/purchase-orders': <ShoppingOutlined />,
};

export function navIconForPath(path: string): ReactNode | undefined {
  return ICON_BY_PATH[path];
}