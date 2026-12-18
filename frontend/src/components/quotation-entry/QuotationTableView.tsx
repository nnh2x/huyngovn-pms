import { useMemo, type ReactNode } from "react";
import {
  Button,
  DatePicker,
  InputNumber,
  Segmented,
  Space,
  Table,
  Tooltip,
  Typography,
} from "antd";
import type { TableColumnsType } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";
import { ValidationIndicator } from "../layout/StatusTag";
import {
  formatDate,
  formatMoney,
  moneyInputFormatter,
  moneyInputParser,
} from "../../utils/format";
import { formatQtyDisplay } from "../ui/DeliveryPointsDropdown";
import dayjs from "dayjs";
import {
  isEntryLineCompleted,
  lineItemAmountCents,
  lineShippingCents,
} from "./calculations";
import type { LinesUpdater, QuotationEntryLine } from "./types";

export type CompletionFilter = "all" | "completed" | "incomplete";

/**
 * Expandable editable grid (the original quotation entry table),
 * generalised over the shared entry-line model. Delivery locations are
 * edited in the expanded panel, never as one column per location.
 */
export function QuotationTableView({
  lines,
  onLinesChange,
  currency,
  disabled = false,
  isRequiredDateLocked,
  renderItemExtra,
  extraColumns,
  completionFilter,
  onCompletionFilterChange,
  expandedKeys,
  onExpandedKeysChange,
  selectedKeys,
  onSelectedKeysChange,
  bulkPrice,
  onBulkPriceChange,
}: {
  lines: QuotationEntryLine[];
  onLinesChange: LinesUpdater;
  currency: string;
  disabled?: boolean;
  isRequiredDateLocked?: (line: QuotationEntryLine) => boolean;
  renderItemExtra?: (line: QuotationEntryLine) => ReactNode;
  extraColumns?: TableColumnsType<QuotationEntryLine>;
  completionFilter: CompletionFilter;
  onCompletionFilterChange: (filter: CompletionFilter) => void;
  expandedKeys: string[];
  onExpandedKeysChange: (keys: string[]) => void;
  selectedKeys: string[];
  onSelectedKeysChange: (keys: string[]) => void;
  bulkPrice: number | undefined;
  onBulkPriceChange: (value: number | undefined) => void;
}) {
  const { t, locale } = useI18n();

  const filteredLines = useMemo(() => {
    if (completionFilter === "all") return lines;
    return lines.filter((l) =>
      completionFilter === "completed"
        ? isEntryLineCompleted(l)
        : !isEntryLineCompleted(l),
    );
  }, [lines, completionFilter]);

  const feeColumnsFor = (
    row: QuotationEntryLine,
  ): TableColumnsType<QuotationEntryLine["fees"][number]> => [
    {
      title: t("master.field.code"),
      key: "code",
      width: 170,
      render: (_, fee) => fee.code ?? "—",
    },
    {
      title: t("sourcing.suppliers.colDeliveryName"),
      key: "name",
      width: 220,
      render: (_, fee) => fee.name ?? "—",
    },
    {
      title: t("sourcing.suppliers.colDeliveryAddress"),
      key: "address",
      width: 280,
      render: (_, fee) =>
        fee.address ? (
          <Typography.Text
            ellipsis={{ tooltip: fee.address }}
            style={{ display: "block", maxWidth: 260 }}
          >
            {fee.address}
          </Typography.Text>
        ) : (
          "—"
        ),
    },
    {
      title: t("sourcing.suppliers.colAllocatedQty"),
      key: "quantity",
      width: 140,
      align: "right",
      render: (_, fee) => (fee.quantity ? formatQtyDisplay(fee.quantity) : "—"),
    },
    {
      title: t("pr.field.deliveryCharge"),
      key: "feeAmount",
      width: 180,
      align: "right",
      render: (_, fee) => (
        <InputNumber
          min={0}
          precision={2}
          step={0.01}
          disabled={disabled}
          formatter={(v) => moneyInputFormatter(v, locale)}
          parser={(v) => moneyInputParser(v, locale)}
          style={{ width: "100%", height: 32 }}
          value={fee.feeAmount === "" ? undefined : Number(fee.feeAmount)}
          placeholder="0"
          onChange={(v) =>
            onLinesChange((prev) =>
              prev.map((l) =>
                l.eventLineId === row.eventLineId
                  ? {
                      ...l,
                      fees: l.fees.map((x) =>
                        x.deliveryLocationId === fee.deliveryLocationId
                          ? { ...x, feeAmount: v?.toString() ?? "" }
                          : x,
                      ),
                    }
                  : l,
              ),
            )
          }
        />
      ),
    },
  ];

  const columns = useMemo<TableColumnsType<QuotationEntryLine>>(
    () => [
      {
        title: "#",
        key: "index",
        width: 48,
        fixed: "left",
        align: "center",
        render: (_: unknown, row: QuotationEntryLine) =>
          lines.findIndex((l) => l.eventLineId === row.eventLineId) + 1,
      },
      {
        title: t("rfq.col.item"),
        key: "item",
        width: 300,
        fixed: "left",
        render: (_: unknown, row: QuotationEntryLine) => (
          <span>
            <strong>{row.description}</strong>
            {renderItemExtra?.(row)}
          </span>
        ),
      },
      {
        title: t("rfq.col.qty"),
        key: "quantity",
        width: 100,
        align: "right",
        render: (_: unknown, row: QuotationEntryLine) =>
          formatQtyDisplay(row.quantity),
      },
      {
        title: t("sourcingDetail.col.unitPrice"),
        key: "unitPrice",
        width: 150,
        render: (_: unknown, row: QuotationEntryLine) => (
          <InputNumber
            id={`price-unit-${row.eventLineId}`}
            min={0}
            precision={0}
            step={1}
            disabled={disabled}
            status={Number(row.unitPrice) > 0 ? undefined : "warning"}
            formatter={(v) => moneyInputFormatter(v, locale)}
            parser={(v) => moneyInputParser(v, locale)}
            style={{ width: "100%", height: 32 }}
            value={row.unitPrice === "" ? undefined : Number(row.unitPrice)}
            onChange={(v) =>
              onLinesChange((prev) =>
                prev.map((l) =>
                  l.eventLineId === row.eventLineId
                    ? { ...l, unitPrice: v?.toString() ?? "" }
                    : l,
                ),
              )
            }
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              const idx = lines.findIndex(
                (l) => l.eventLineId === row.eventLineId,
              );
              const next = lines[idx + 1];
              if (next)
                document
                  .getElementById(`price-unit-${next.eventLineId}`)
                  ?.focus();
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              const values = text
                .split(/[\t\r\n]+/)
                .map((s) => s.trim())
                .filter((s) => /\d/.test(s))
                .map((s) => moneyInputParser(s, locale));
              if (values.length <= 1) return;
              e.preventDefault();
              const startIdx = lines.findIndex(
                (l) => l.eventLineId === row.eventLineId,
              );
              if (startIdx < 0) return;
              onLinesChange((prev) =>
                prev.map((l, i) => {
                  const pos = i - startIdx;
                  return pos >= 0 && pos < values.length
                    ? { ...l, unitPrice: String(values[pos]) }
                    : l;
                }),
              );
            }}
          />
        ),
      },
      {
        title: t("sourcingDetail.col.neededBy"),
        key: "neededByDate",
        width: 160,
        render: (_: unknown, row: QuotationEntryLine) =>
          isRequiredDateLocked?.(row) ? (
            row.neededByDate ? (
              formatDate(row.neededByDate, locale)
            ) : (
              "—"
            )
          ) : (
            <DatePicker
              format="YYYY-MM-DD"
              disabled={disabled}
              style={{ width: "100%", height: 32 }}
              status={row.neededByDate ? undefined : "warning"}
              value={row.neededByDate ? dayjs(row.neededByDate) : null}
              onChange={(d) =>
                onLinesChange((prev) =>
                  prev.map((l) =>
                    l.eventLineId === row.eventLineId
                      ? { ...l, neededByDate: d?.format("YYYY-MM-DD") ?? "" }
                      : l,
                  ),
                )
              }
            />
          ),
      },
      {
        title: t("sourcing.expectedDeliveryDate"),
        key: "expectedDeliveryDate",
        width: 160,
        render: (_: unknown, row: QuotationEntryLine) => (
          <DatePicker
            format="YYYY-MM-DD"
            disabled={disabled}
            style={{ width: "100%", height: 32 }}
            value={
              row.expectedDeliveryDate ? dayjs(row.expectedDeliveryDate) : null
            }
            onChange={(d) =>
              onLinesChange((prev) =>
                prev.map((l) =>
                  l.eventLineId === row.eventLineId
                    ? {
                        ...l,
                        expectedDeliveryDate: d?.format("YYYY-MM-DD") ?? "",
                      }
                    : l,
                ),
              )
            }
          />
        ),
      },
      {
        title: t("rfq.col.lineAmount"),
        key: "lineAmount",
        width: 150,
        align: "right",
        render: (_: unknown, row: QuotationEntryLine) =>
          row.unitPrice
            ? formatMoney(
                (lineItemAmountCents(row) / 100).toFixed(2),
                currency,
                locale,
              )
            : "—",
      },
      {
        title: t("sourcing.suppliers.priceTotalFees"),
        key: "totalShippingFee",
        width: 150,
        align: "right",
        render: (_: unknown, row: QuotationEntryLine) => {
          const entered = row.fees.filter((f) => f.feeAmount !== "");
          if (entered.length === 0) return "—";
          return formatMoney(
            (lineShippingCents(row) / 100).toFixed(2),
            currency,
            locale,
          );
        },
      },
      {
        title: t("common.status"),
        key: "completion",
        width: 130,
        align: "center",
        render: (_: unknown, row: QuotationEntryLine) =>
          isEntryLineCompleted(row) ? (
            <ValidationIndicator
              status="valid"
              size="compact"
              label={t("sourcing.suppliers.completionCompleted")}
            />
          ) : (
            <ValidationIndicator
              status="incomplete"
              size="compact"
              label={t("sourcing.suppliers.completionIncomplete")}
            />
          ),
      },
      ...(extraColumns ?? []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, lines, currency, disabled, extraColumns],
  );

  return (
    <>
      <div className="price-table-toolbar">
        <Segmented
          size="small"
          value={completionFilter}
          onChange={(v) => onCompletionFilterChange(v as CompletionFilter)}
          options={[
            { label: t("common.all"), value: "all" },
            {
              label: t("sourcing.suppliers.completionCompleted"),
              value: "completed",
            },
            {
              label: t("sourcing.suppliers.completionIncomplete"),
              value: "incomplete",
            },
          ]}
        />
        <Button
          type="link"
          size="small"
          onClick={() =>
            onExpandedKeysChange(
              filteredLines
                .filter((l) => l.fees.length > 0)
                .map((l) => l.eventLineId),
            )
          }
        >
          {t("sourcing.suppliers.expandAll")}
        </Button>
        <Button
          type="link"
          size="small"
          onClick={() => onExpandedKeysChange([])}
        >
          {t("sourcing.suppliers.collapseAll")}
        </Button>
        {selectedKeys.length > 0 ? (
          <Space size="small" style={{ marginLeft: "auto" }}>
            <Typography.Text type="secondary">
              {selectedKeys.length} {t("common.selected")}
            </Typography.Text>
            <InputNumber
              min={0}
              precision={0}
              disabled={disabled}
              placeholder={t("sourcing.suppliers.bulkUnitPricePh")}
              formatter={(v) => moneyInputFormatter(v, locale)}
              parser={(v) => moneyInputParser(v, locale)}
              value={bulkPrice}
              onChange={(v) => onBulkPriceChange(v ?? undefined)}
              style={{ width: 170 }}
            />
            <Button
              size="small"
              disabled={bulkPrice == null || disabled}
              onClick={() => {
                const bulkValue = String(bulkPrice);
                onLinesChange((prev) =>
                  prev.map((l) =>
                    selectedKeys.includes(l.eventLineId)
                      ? { ...l, unitPrice: bulkValue }
                      : l,
                  ),
                );
              }}
            >
              {t("sourcing.suppliers.bulkApply")}
            </Button>
          </Space>
        ) : null}
      </div>

      <Table
        className="price-matrix-table"
        size="middle"
        sticky
        pagination={false}
        rowKey="eventLineId"
        dataSource={filteredLines}
        columns={columns}
        scroll={{ x: "max-content", y: 420 }}
        rowSelection={{
          selectedRowKeys: selectedKeys,
          onChange: (keys) => onSelectedKeysChange(keys.map(String)),
        }}
        rowClassName={(row: QuotationEntryLine) =>
          expandedKeys.includes(row.eventLineId) ? "price-row--expanded" : ""
        }
        expandable={{
          expandedRowKeys: expandedKeys,
          onExpandedRowsChange: (keys) =>
            onExpandedKeysChange(keys.map(String)),
          rowExpandable: (row) => row.fees.length > 0,
          expandedRowRender: (row) => (
            <div className="price-detail-panel">
              <div className="qentry-detail-head">
                <Typography.Text strong>
                  {t("qentry.deliveryLocations")} ({row.fees.length})
                </Typography.Text>
                <Tooltip title={row.description}>
                  <Typography.Text
                    type="secondary"
                    ellipsis
                    style={{ maxWidth: 420 }}
                  >
                    {row.description}
                  </Typography.Text>
                </Tooltip>
              </div>
              <Table
                size="small"
                pagination={false}
                rowKey="deliveryLocationId"
                dataSource={row.fees}
                columns={feeColumnsFor(row)}
                scroll={{ x: "max-content" }}
              />
            </div>
          ),
        }}
      />
    </>
  );
}
