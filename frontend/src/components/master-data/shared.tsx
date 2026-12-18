import { useAuth } from "../../context/AuthContext";
import { type FormEvent, type ReactNode } from "react";
import {
  Button,
  Card,
  Flex,
  Form,
  Space,
  Tooltip,
  Typography,
  type ButtonProps,
} from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import type { TableColumnsType, TablePaginationConfig } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";
import { EnterpriseTable } from "../ui/EnterpriseTable";
import { RefreshButton } from "../ui/TableToolbar";
import { ErrorState } from "../ui/ErrorState";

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
  className,
}: {
  headers: string[];
  rows: (string | ReactNode)[][];
  loading?: boolean;
  pagination?: false | TablePaginationConfig;
  onPageChange?: (page: number, pageSize: number) => void;
  /** Extra class on the EnterpriseTable wrapper (e.g. `enterprise-table--secondary` for a capped secondary table sharing a fill card). */
  className?: string;
}) {
  const { t } = useI18n();
  const columns: TableColumnsType<DataTableRow> = headers.map((h, j) => ({
    title: h || " ",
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
      className={className}
      loading={loading}
      columns={columns}
      dataSource={dataSource}
      pagination={
        pagination ?? (dataSource.length > 20 ? { pageSize: 20 } : false)
      }
      onChange={(page) =>
        onPageChange?.(page.current ?? 1, page.pageSize ?? 20)
      }
      size="small"
      emptyText={t("master.empty")}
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
 * Icon-only action button (row / toolbar actions on master-data screens):
 * the label moves to a Tooltip + `aria-label`, so the button stays
 * discoverable and accessible without taking up table width.
 */
export function IconActionButton({
  label,
  icon,
  onClick,
  size,
  type,
  danger = false,
  disabled = false,
  loading = false,
}: {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  size?: ButtonProps["size"];
  type?: ButtonProps["type"];
  danger?: boolean;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Tooltip title={label}>
      <Button
        size={size}
        type={type}
        danger={danger}
        disabled={disabled}
        loading={loading}
        icon={icon}
        aria-label={label}
        onClick={onClick}
      />
    </Tooltip>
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
  onRefresh,
  refreshLoading = false,
}: {
  count?: number;
  onCreate?: () => void;
  createLabel?: string;
  extra?: ReactNode;
  /** Reloads the current server query (applied filters/page unchanged). */
  onRefresh?: () => void;
  refreshLoading?: boolean;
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
        {count != null ? `${count} ${t("common.records")}` : ""}
      </Typography.Text>
      <Space wrap>
        {extra}
        {onRefresh ? (
          <RefreshButton onRefresh={onRefresh} loading={refreshLoading} />
        ) : null}
        {onCreate && createLabel ? (
          <IconActionButton
            type="primary"
            icon={<PlusOutlined />}
            label={createLabel}
            onClick={onCreate}
          />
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
        <IconActionButton
          size="small"
          icon={<EditOutlined />}
          label={editLabel ?? t("common.edit")}
          onClick={onEdit}
        />
      ) : null}
      {onDelete ? (
        <IconActionButton
          size="small"
          danger
          icon={<DeleteOutlined />}
          label={deleteLabel ?? t("suppliers.delete")}
          onClick={onDelete}
        />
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
