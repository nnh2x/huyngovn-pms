import { useState } from 'react';
import { Segmented } from 'antd';
import { AppstoreOutlined, TableOutlined } from '@ant-design/icons';
import { useI18n } from '../../i18n/LocaleProvider';
import type { PortalRole } from '../../types/enums';
import type { QuotationViewMode } from './types';

function storageKey(portal: PortalRole, userId: string): string {
  return `procura-qview:${portal}:${userId}`;
}

/**
 * Last-chosen quotation entry view, persisted per user and portal.
 * Defaults to the table view; switching never touches form data.
 */
export function useQuotationViewMode(
  portal: PortalRole,
  userId: string,
): [QuotationViewMode, (mode: QuotationViewMode) => void] {
  const [mode, setMode] = useState<QuotationViewMode>(() => {
    try {
      return localStorage.getItem(storageKey(portal, userId)) === 'detail'
        ? 'detail'
        : 'table';
    } catch {
      return 'table';
    }
  });
  const change = (next: QuotationViewMode) => {
    setMode(next);
    try {
      localStorage.setItem(storageKey(portal, userId), next);
    } catch {
      /* storage unavailable */
    }
  };
  return [mode, change];
}

export function QuotationViewSwitcher({
  value,
  onChange,
}: {
  value: QuotationViewMode;
  onChange: (mode: QuotationViewMode) => void;
}) {
  const { t } = useI18n();

  return (
    <Segmented
      size="small"
      value={value}
      onChange={(v) => onChange(v as QuotationViewMode)}
      aria-label={t('qentry.viewMode')}
      options={[
        {
          value: 'table',
          label: t('qentry.tableView'),
          icon: <TableOutlined aria-hidden="true" />,
        },
        {
          value: 'detail',
          label: t('qentry.detailView'),
          icon: <AppstoreOutlined aria-hidden="true" />,
        },
      ]}
    />
  );
}
