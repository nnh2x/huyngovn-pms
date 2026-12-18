import type { ReactNode } from "react";
import { Button, Flex, Tag, Tooltip } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";

/**
 * Standard "reload current query" button for table toolbars: refetches
 * with the currently applied filters/page untouched and spins while the
 * request is in flight (existing rows stay visible).
 */
export function RefreshButton({
  onRefresh,
  loading = false,
}: {
  onRefresh: () => void;
  loading?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Tooltip title={t("common.refresh")}>
      <Button
        aria-label={t("common.refresh")}
        icon={<ReloadOutlined spin={loading} />}
        onClick={onRefresh}
        loading={loading}
        disabled={loading}
      />
    </Tooltip>
  );
}

export type FilterChip = {
  key: string;
  label: string;
  onClose: () => void;
};

export function TableToolbar({
  children,
  chips,
  onRefresh,
  refreshLoading = false,
  onReset,
  extra,
}: {
  children?: ReactNode;
  chips?: FilterChip[];
  onRefresh?: () => void;
  refreshLoading?: boolean;
  onReset?: () => void;
  extra?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Flex className="table-toolbar" vertical gap={8}>
      <Flex wrap="wrap" gap={8} align="center" justify="space-between">
        <Flex wrap="wrap" gap={8} align="center">
          {children}
        </Flex>
        <Flex wrap="wrap" gap={8} align="center">
          {onReset ? (
            <Button onClick={onReset}>{t("common.reset")}</Button>
          ) : null}
          {onRefresh ? (
            <RefreshButton onRefresh={onRefresh} loading={refreshLoading} />
          ) : null}
          {extra}
        </Flex>
      </Flex>
      {chips && chips.length > 0 ? (
        <Flex wrap="wrap" gap={8}>
          {chips.map((chip) => (
            <Tag key={chip.key} closable onClose={chip.onClose}>
              {chip.label}
            </Tag>
          ))}
        </Flex>
      ) : null}
    </Flex>
  );
}
