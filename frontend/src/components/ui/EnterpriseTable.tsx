import { Table } from 'antd';
import type { TableProps } from 'antd';

export function EnterpriseTable<RecordType extends object>(
  props: TableProps<RecordType>,
) {
  const pagination =
    props.pagination === false
      ? false
      : {
          pageSize: 20,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          ...(typeof props.pagination === 'object' ? props.pagination : {}),
        };
  return (
    <Table<RecordType>
      size="middle"
      {...props}
      scroll={{ x: 'max-content', ...props.scroll }}
      pagination={pagination}
    />
  );
}
