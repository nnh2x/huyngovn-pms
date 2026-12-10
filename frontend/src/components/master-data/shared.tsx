import { useAuth } from '../../context/AuthContext';
import { type FormEvent, type ReactNode } from 'react';
import { Button, Card, Flex, Form, Space, Typography } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import type { TableColumnsType, TablePaginationConfig } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { EnterpriseTable } from '../ui/EnterpriseTable';
import { ErrorState } from '../ui/ErrorState';

export function useToken() {
  const { session } = useAuth();
  return session?.token;
}


export function MasterPanel({
  title,
  error,
  children,
}: {
  title: string;
  error: string | null;
  children: ReactNode;
}) {
  return (
    <Card title={title} variant="borderless" style={{ marginBottom: 16 }}>
      {error ? (
        <ErrorState message={error} style={{ marginBottom: 16 }} />
      ) : null}
      {children}
    </Card>
  );
}

type DataTableRow = Record<string, ReactNode> & { key: string };

export function DataTable({
  headers,
  rows,
  loading = false,
  pagination,
  onPageChange,
}: {
  headers: string[];
  rows: (string | ReactNode)[][];
  loading?: boolean;
  pagination?: false | TablePaginationConfig;
  onPageChange?: (page: number, pageSize: number) => void;
}) {
  const { t } = useI18n();
  const columns: TableColumnsType<DataTableRow> = headers.map((h, j) => ({
    title: h || ' ',
    key: h || `col-${j}`,
    dataIndex: `c${j}`,
    render: (_, record) => record[`c${j}`],
  }));
  const dataSource: DataTableRow[] = rows.map((cells, i) => {
    const row: DataTableRow = { key: String(i) };
    cells.forEach((cell, j) => {
      row[`c${j}`] = cell;
    });
    return row;
  });
  return (
    <EnterpriseTable<DataTableRow>
      loading={loading}
      columns={columns}
      dataSource={dataSource}
      pagination={pagination ?? (dataSource.length > 20 ? { pageSize: 20 } : false)}
      onChange={(page) => onPageChange?.(page.current ?? 1, page.pageSize ?? 20)}
      size="small"
      emptyText={t('master.empty')}
    />
  );
}

export function MiniForm({
  children,
  onSubmit,
}: {
  children: ReactNode;
  onSubmit: (e: FormEvent) => void;
  busy: boolean;
}) {
  return (
    <form style={{ marginTop: 16 }} onSubmit={(e) => void onSubmit(e)}>
      <Form layout="vertical" component={false}>
        <Flex wrap gap="middle" align="flex-end">
          {children}
        </Flex>
      </Form>
    </form>
  );
}

/**
 * Standard master-data toolbar: record count on the left, create action
 * (opens a Drawer) on the right. Mirrors the template PageContainer
 * `extra` slot used across master panels.
 */
export function MasterToolbar({
  count,
  onCreate,
  createLabel,
  extra,
}: {
  count?: number;
  onCreate?: () => void;
  createLabel?: string;
  extra?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Flex
      justify="space-between"
      align="center"
      wrap="wrap"
      gap="small"
      style={{ marginBottom: 16 }}
    >
      <Typography.Text type="secondary">
        {count != null ? `${count} ${t('common.records')}` : ''}
      </Typography.Text>
      <Space wrap>
        {extra}
        {onCreate && createLabel ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
            {createLabel}
          </Button>
        ) : null}
      </Space>
    </Flex>
  );
}

/** Standard row actions for master-data tables: Edit / Delete (+ extras). */
export function RowActions({
  onEdit,
  onDelete,
  editLabel,
  deleteLabel,
  children,
}: {
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel?: string;
  deleteLabel?: string;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Space size="small" wrap>
      {onEdit ? (
        <Button size="small" icon={<EditOutlined />} onClick={onEdit}>
          {editLabel ?? t('common.edit')}
        </Button>
      ) : null}
      {onDelete ? (
        <Button size="small" danger icon={<DeleteOutlined />} onClick={onDelete}>
          {deleteLabel ?? t('suppliers.delete')}
        </Button>
      ) : null}
      {children}
    </Space>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Typography.Title level={5} style={{ marginTop: 24 }}>
      {children}
    </Typography.Title>
  );
}
