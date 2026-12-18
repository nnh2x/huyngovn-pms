import { useMemo } from "react";
import { Button, Table, Typography } from "antd";
import type { TableColumnsType } from "antd";
import { useI18n } from "../../../i18n/LocaleProvider";
import { StatusTag } from "../../layout/StatusTag";
import { formatMoney } from "../../../utils/format";
import type { CompareRow } from "../../../utils/negotiationTrend";

type Props = {
  rows: CompareRow[];
  statusByQuote: Record<string, string>;
  getSupplierLabel: (supplierTenantId?: string | null) => string;
  onOpen: (quotationId: string) => void;
};

const GREEN = "#237804";
const RED = "#cf1322";

export function SupplierComparisonTable({
  rows,
  statusByQuote,
  getSupplierLabel,
  onOpen,
}: Props) {
  const { t, locale } = useI18n();

  const sorted = useMemo(
    () =>
      [...rows].sort(
        (a, b) => (a.totalCost ?? Infinity) - (b.totalCost ?? Infinity),
      ),
    [rows],
  );
  const rankByQuote = useMemo(() => {
    const map = new Map<string, number>();
    sorted.forEach((r, i) => map.set(r.series.quotationId, i + 1));
    return map;
  }, [sorted]);

  const minId = (get: (r: CompareRow) => number | null) => {
    let bestId: string | null = null;
    let bestVal: number | null = null;
    for (const r of rows) {
      const v = get(r);
      if (v == null) continue;
      if (bestVal == null || v < bestVal) {
        bestVal = v;
        bestId = r.series.quotationId;
      }
    }
    return bestId;
  };
  const minUnitId = minId((r) => r.latestUnit);
  const minShippingId = minId((r) => r.shippingCost);
  const minTotalId = minId((r) => r.totalCost);

  const money = (row: CompareRow, v: number | null, strong = false) =>
    v == null ? (
      "—"
    ) : strong ? (
      <Typography.Text strong>
        {formatMoney(v, row.series.currency, locale)}
      </Typography.Text>
    ) : (
      formatMoney(v, row.series.currency, locale)
    );

  const highlight = (
    row: CompareRow,
    holderId: string | null,
    node: React.ReactNode,
  ) =>
    holderId === row.series.quotationId ? (
      <span
        style={{
          background: "rgba(82, 196, 26, 0.12)",
          borderRadius: 4,
          padding: "2px 6px",
          fontWeight: 600,
        }}
      >
        {node}
      </span>
    ) : (
      node
    );

  const columns: TableColumnsType<CompareRow> = [
    {
      title: t("sourcingDetail.trend.colRank"),
      key: "rank",
      width: 64,
      align: "center",
      sorter: (a, b) =>
        (rankByQuote.get(a.series.quotationId) ?? 0) -
        (rankByQuote.get(b.series.quotationId) ?? 0),
      render: (_, row) => rankByQuote.get(row.series.quotationId) ?? "—",
    },
    {
      title: t("sourcingDetail.col.supplier"),
      key: "supplier",
      width: 220,
      sorter: (a, b) =>
        getSupplierLabel(a.series.supplierTenantId).localeCompare(
          getSupplierLabel(b.series.supplierTenantId),
        ),
      render: (_, row) => getSupplierLabel(row.series.supplierTenantId),
    },
    {
      title: t("sourcingDetail.col.quote"),
      key: "documentNumber",
      width: 130,
      render: (_, row) => (
        <Typography.Text strong>{row.series.documentNumber}</Typography.Text>
      ),
    },
    {
      title: t("pr.field.quantity"),
      key: "quantity",
      width: 90,
      align: "right",
      render: (_, row) => (row.qty != null ? String(Math.trunc(row.qty)) : "—"),
    },
    {
      title: t("supplier.quote.priceBefore"),
      key: "initialUnit",
      width: 150,
      align: "right",
      sorter: (a, b) =>
        (a.initialUnit ?? Infinity) - (b.initialUnit ?? Infinity),
      render: (_, row) => money(row, row.initialUnit),
    },
    {
      title: t("sourcingDetail.col.unitPrice"),
      key: "latestUnit",
      width: 150,
      align: "right",
      sorter: (a, b) => (a.latestUnit ?? Infinity) - (b.latestUnit ?? Infinity),
      render: (_, row) =>
        highlight(row, minUnitId, money(row, row.latestUnit, true)),
    },
    {
      title: t("sourcingDetail.trend.agreedUnit"),
      key: "agreedUnit",
      width: 150,
      align: "right",
      sorter: (a, b) => (a.agreedUnit ?? Infinity) - (b.agreedUnit ?? Infinity),
      render: (_, row) => money(row, row.agreedUnit),
    },
    {
      title: t("sourcingDetail.trend.metricAmount"),
      key: "itemAmount",
      width: 160,
      align: "right",
      sorter: (a, b) => (a.itemAmount ?? Infinity) - (b.itemAmount ?? Infinity),
      render: (_, row) => money(row, row.itemAmount),
    },
    {
      title: t("sourcingDetail.supplierQuotes.deliveryFeePrice"),
      key: "shippingCost",
      width: 160,
      align: "right",
      sorter: (a, b) =>
        (a.shippingCost ?? Infinity) - (b.shippingCost ?? Infinity),
      render: (_, row) =>
        highlight(row, minShippingId, money(row, row.shippingCost)),
    },
    {
      title: t("sourcingDetail.trend.metricEffective"),
      key: "effectiveUnit",
      width: 160,
      align: "right",
      sorter: (a, b) =>
        (a.effectiveUnit ?? Infinity) - (b.effectiveUnit ?? Infinity),
      render: (_, row) => money(row, row.effectiveUnit),
    },
    {
      title: t("sourcingDetail.trend.modeTotal"),
      key: "totalCost",
      width: 170,
      align: "right",
      defaultSortOrder: "ascend",
      sorter: (a, b) => (a.totalCost ?? Infinity) - (b.totalCost ?? Infinity),
      render: (_, row) =>
        highlight(row, minTotalId, money(row, row.totalCost, true)),
    },
    {
      title: t("sourcingDetail.trend.savingAmount"),
      key: "savingAmount",
      width: 160,
      align: "right",
      sorter: (a, b) =>
        (b.savingAmount ?? -Infinity) - (a.savingAmount ?? -Infinity),
      render: (_, row) =>
        row.savingAmount == null ? (
          "—"
        ) : (
          <Typography.Text
            strong
            style={{ color: row.savingAmount >= 0 ? GREEN : RED }}
          >
            {formatMoney(row.savingAmount, row.series.currency, locale)}
          </Typography.Text>
        ),
    },
    {
      title: t("sourcingDetail.trend.savingPct"),
      key: "savingPct",
      width: 120,
      align: "right",
      sorter: (a, b) => (b.savingPct ?? -Infinity) - (a.savingPct ?? -Infinity),
      render: (_, row) =>
        row.savingPct == null ? (
          "—"
        ) : (
          <Typography.Text
            strong
            style={{ color: row.savingPct >= 0 ? GREEN : RED }}
          >
            {`${row.savingPct >= 0 ? "↓" : "↑"} ${Math.abs(row.savingPct).toFixed(1)}%`}
          </Typography.Text>
        ),
    },
    {
      title: t("common.status"),
      key: "status",
      width: 140,
      render: (_, row) => (
        <StatusTag
          status={
            statusByQuote[row.series.quotationId] ??
            row.series.points.at(-1)?.kind
          }
        />
      ),
    },
    {
      title: t("sourcingDetail.supplierQuotes.col.actions"),
      key: "actions",
      width: 110,
      render: (_, row) => (
        <Button
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(row.series.quotationId);
          }}
        >
          {t("sourcingDetail.trend.viewDetail")}
        </Button>
      ),
    },
  ];

  return (
    <Table<CompareRow>
      bordered
      sticky
      rowKey={(row) => row.series.quotationId}
      size="small"
      pagination={{
        pageSize: 10,
        showSizeChanger: true,
        pageSizeOptions: ["10", "20", "50"],
        simple: false,
      }}
      columns={columns}
      dataSource={sorted}
      scroll={{ x: "max-content" }}
      onRow={(row) => ({
        onClick: () => onOpen(row.series.quotationId),
        style: { cursor: "pointer" },
      })}
    />
  );
}
