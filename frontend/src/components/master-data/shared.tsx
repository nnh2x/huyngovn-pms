import { useAuth } from '../../context/AuthContext';
import { type FormEvent, type ReactNode } from 'react';
import { Card, Flex, Form, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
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
}: {
  headers: string[];
  rows: (string | ReactNode)[][];
  loading?: boolean;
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
      pagination={dataSource.length > 20 ? { pageSize: 20 } : false}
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

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Typography.Title level={5} style={{ marginTop: 24 }}>
      {children}
    </Typography.Title>
  );
}
