import { Empty, Table } from 'antd';
import type { TableProps } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';

export function EnterpriseTable<RecordType extends object>({
  emptyText,
  totalLabel,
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

  return (
    <Table<RecordType>
      size="middle"
      {...props}
      locale={{
        emptyText: <Empty description={emptyText ?? t('common.empty')} />,
        ...props.locale,
      }}
      scroll={{ x: 'max-content', ...props.scroll }}
      pagination={pagination}
    />
  );
}
