import { useEffect, useRef, useState } from 'react';
import { Empty, Table } from 'antd';
import type { TableProps } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { LoadingSkeleton } from './LoadingSkeleton';

function countColumns<RecordType extends object>(
  columns: TableProps<RecordType>['columns'],
): number {
  if (!columns?.length) return 5;
  return columns.reduce<number>((sum, col) => {
    const children = (col as { children?: unknown[] }).children;
    return sum + (Array.isArray(children) ? countColumns(children as never) : 1);
  }, 0);
}

export function EnterpriseTable<RecordType extends object>({
  emptyText,
  totalLabel,
  loading,
  dataSource,
  columns,
  size,
  ...props
}: TableProps<RecordType> & {
  emptyText?: string;
  totalLabel?: string;
}) {
  const { t } = useI18n();
  const pagination =
    props.pagination === false
      ? false
      : {
          pageSize: 20,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          showTotal: (total: number) =>
            `${total} ${totalLabel ?? t('common.records')}`,
          ...(typeof props.pagination === 'object' ? props.pagination : {}),
        };

  // Fill mode: inside a `.ws-list--fill` page the card is pinned to the
  // remaining viewport height, so the table body must scroll internally
  // instead of growing the page. Measure the wrapper and hand antd the
  // exact scroll.y (wrapper height minus header/pagination). Outside fill
  // pages (detail cards, inline tables) behaviour is unchanged.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [bodyY, setBodyY] = useState<number | undefined>(undefined);
  const explicitY = props.scroll?.y;
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || explicitY != null || !el.closest('.ws-list--fill')) return;
    const measure = () => {
      const headerHeight =
        el.querySelector('.ant-table-header')?.clientHeight ??
        el.querySelector('.ant-table-thead')?.clientHeight ??
        40;
      const pager = el.querySelector('.ant-pagination');
      const pagerHeight = pager ? pager.clientHeight + 16 : 0;
      const next = Math.max(120, el.clientHeight - headerHeight - pagerHeight);
      setBodyY((prev) => (prev != null && Math.abs(prev - next) < 2 ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [explicitY]);

  // Initial load (no rows yet): render a table-shaped skeleton scaled to
  // this table's columns/row height instead of an antd spinner floating
  // over a collapsed empty table. Refetches with existing rows keep the
  // spinner overlay so current data stays visible.
  const isInitialLoading = Boolean(loading) && !(dataSource?.length ?? 0);
  if (isInitialLoading) {
    const pageSize =
      pagination && typeof pagination === 'object' ? pagination.pageSize : undefined;
    const rows = Math.min(10, Math.max(4, pageSize ?? (size === 'small' ? 6 : 8)));
    return (
      <LoadingSkeleton
        variant="table"
        tableRows={rows}
        tableColumns={countColumns(columns)}
        size={size === 'small' ? 'small' : 'middle'}
        showPagination={pagination !== false}
      />
    );
  }

  return (
    <div ref={wrapRef} className="enterprise-table">
      <Table<RecordType>
        size={size ?? 'middle'}
        {...props}
        loading={loading}
        dataSource={dataSource}
        columns={columns}
        locale={{
          emptyText: <Empty description={emptyText ?? t('common.empty')} />,
          ...props.locale,
        }}
        scroll={{ x: 'max-content', y: bodyY, ...props.scroll }}
        pagination={pagination}
      />
    </div>
  );
}
