import { useMemo, useState } from "react";
import { Button, Space, Switch, Tooltip, Typography } from "antd";
import {
  EyeOutlined,
  LinkOutlined,
  StopOutlined,
  HistoryOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../../i18n/LocaleProvider";
import type { DeliveryLocationListItem } from "../../../api/delivery-locations";
import { CategoryTag, StatusTag } from "../../layout/StatusTag";
import { DeliveryPointsDropdown } from "../../ui/DeliveryPointsDropdown";
import {
  EnterpriseTable,
  type EnterpriseColumnsType,
} from "../../ui/EnterpriseTable";
import type { PrWorkspaceLine } from "../../../types/purchase-requisition";
import { formatDate, formatMoney, formatQuantity } from "../../../utils/format";

/**
 * PR line management table: grouped column headers (item / quantity
 * tracking / financial / status & actions). Cancelled quantity is a
 * first-class column — never a badge squeezed into the quantity cell.
 * Cancelled lines stay visible for traceability.
 */
export function PrItemsTab({
  lines,
  currency,
  deliveryLocations,
  headerDeliveryLocationId,
  canCancelLines,
  onViewItem,
  onCancelRemaining,
}: {
  lines: PrWorkspaceLine[];
  currency: string;
  deliveryLocations: DeliveryLocationListItem[];
  headerDeliveryLocationId?: string | null;
  canCancelLines: boolean;
  onViewItem: (line: PrWorkspaceLine) => void;
  onCancelRemaining: (line: PrWorkspaceLine) => void;
}) {
  const { t, locale } = useI18n();
  const [showAllocationDetail, setShowAllocationDetail] = useState(false);

  const resolveLocation = (
    locId: string | null | undefined,
    snapCode?: string | null,
    snapName?: string | null,
    snapAddress?: string | null,
  ) => {
    const snapLabel = [snapCode, snapName].filter(Boolean).join(" · ");
    if (snapLabel || snapAddress) {
      return { label: snapLabel, address: snapAddress ?? "" };
    }
    const loc = locId
      ? deliveryLocations.find((l) => l.id === locId)
      : undefined;
    if (!loc) {
      return { label: locId ? `${locId.slice(0, 8)}…` : "—", address: "" };
    }
    return {
      label: [loc.code, loc.name].filter(Boolean).join(" · "),
      address: [
        loc.addressLine1,
        loc.addressLine2,
        loc.city,
        loc.postalCode,
        loc.country,
      ]
        .filter(Boolean)
        .join(", "),
    };
  };

  const pointCell = (label: string, address: string) => (
    <span>
      <Typography.Text strong style={{ fontSize: 12 }}>
        {label}
      </Typography.Text>
      {address ? (
        <>
          <br />
          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
            {address}
          </Typography.Text>
        </>
      ) : null}
    </span>
  );

  const deliveryCell = (line: PrWorkspaceLine) => {
    if (line.lineType === "delivery") {
      if (!line.deliveryLocationId) return "—";
      const { label, address } = resolveLocation(
        line.deliveryLocationId,
        line.deliveryLocationCode,
        line.deliveryLocationName,
        line.deliveryAddress,
      );
      return pointCell(label, address);
    }
    if (line.deliveryAllocations?.length) {
      const points = line.deliveryAllocations.map((a) => {
        const { label, address } = resolveLocation(
          a.deliveryLocationId,
          a.deliveryLocationCode,
          a.deliveryLocationName,
          a.deliveryAddress,
        );
        return {
          key: a.deliveryLocationId,
          label,
          address,
          quantity: a.quantity,
        };
      });
      // Per-point quantities keep the original requested split; the item
      // drawer breaks the split down by location on demand.
      return (
        <DeliveryPointsDropdown
          points={points}
          pointTitle={t("pr.field.deliveryPoint")}
          qtyTitle={t("pr.col.qty")}
        />
      );
    }
    if (headerDeliveryLocationId) {
      const { label, address } = resolveLocation(
        headerDeliveryLocationId,
        null,
        null,
        null,
      );
      return pointCell(label, address);
    }
    return "—";
  };

  const qty = (v: string | null | undefined) => formatQuantity(v, locale);
  const moneyCell = (v: string | null | undefined, warn = false) =>
    warn && Number(v ?? 0) > 0 ? (
      <span style={{ color: "var(--status-warning-fg)" }}>
        {formatMoney(v, currency, locale)}
      </span>
    ) : (
      formatMoney(v, currency, locale)
    );

  const columns: EnterpriseColumnsType<PrWorkspaceLine> = useMemo(
    () =>
      [
        {
          title: "#",
          dataIndex: "lineNumber",
          key: "lineNumber",
          width: 52,
          fixed: "left",
        },
        {
          title: t("pr.ws.group.item"),
          children: [
            {
              title: t("pr.col.item"),
              key: "item",
              width: 240,
              render: (_: unknown, line: PrWorkspaceLine) => {
                if (line.lineType === "delivery") {
                  return (
                    <CategoryTag>{t("pr.field.deliveryCharge")}</CategoryTag>
                  );
                }
                if (line.itemMasterId || line.itemCode) {
                  const label = [line.itemCode, line.itemName]
                    .filter(Boolean)
                    .join(" — ");
                  return label || `#${(line.itemMasterId ?? "").slice(0, 8)}`;
                }
                return line.description ?? "—";
              },
            },
            {
              title: t("pr.ws.col.uom"),
              key: "uom",
              width: 80,
              render: (_: unknown, line: PrWorkspaceLine) =>
                line.uomCode ?? "—",
            },
            {
              title: t("pr.field.deliveryPoint"),
              key: "delivery",
              width: 300,
              render: (_: unknown, line: PrWorkspaceLine) => deliveryCell(line),
            },
            {
              title: t("sourcingDetail.col.neededBy"),
              dataIndex: "neededByDate",
              key: "neededByDate",
              width: 130,
              render: (v: string | null) => (v ? formatDate(v, locale) : "—"),
            },
          ],
        },
        ...(showAllocationDetail
          ? [
              {
                title: t("pr.ws.group.quantity"),
                children: [
                  {
                    title: t("pr.ws.col.originalQty"),
                    key: "originalQty",
                    width: 110,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      qty(l.originalQuantity ?? l.quantity),
                  },
                  {
                    title: t("pr.ws.col.cancelledQty"),
                    key: "cancelledQty",
                    width: 110,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      qty(l.cancelledQuantityValue ?? l.cancelledQuantity),
                  },
                  {
                    title: t("pr.ws.col.activeQty"),
                    key: "activeQty",
                    width: 110,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      qty(l.activeQuantity),
                  },
                  {
                    title: t("pr.ws.col.allocatedQty"),
                    key: "allocatedQty",
                    width: 120,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      qty(l.allocatedQuantity),
                  },
                  {
                    title: t("pr.ws.col.orderedQty"),
                    key: "orderedQty",
                    width: 110,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      qty(l.orderedQuantity),
                  },
                  {
                    title: t("pr.ws.col.receivedQty"),
                    key: "receivedQty",
                    width: 110,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      qty(l.receivedQuantity),
                  },
                  {
                    title: t("pr.ws.col.availableQty"),
                    key: "availableQty",
                    width: 120,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      qty(l.availableQuantity),
                  },
                ],
              },
              {
                title: t("pr.ws.group.financial"),
                children: [
                  {
                    title: t("pr.col.unitPrice"),
                    dataIndex: "unitPrice",
                    key: "unitPrice",
                    width: 130,
                    align: "right",
                    render: (v: string | null) =>
                      v ? formatMoney(String(v), currency, locale) : "—",
                  },
                  {
                    title: t("pr.ws.col.originalAmount"),
                    key: "originalAmount",
                    width: 150,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      moneyCell(l.originalAmount ?? l.amount),
                  },
                  {
                    title: t("pr.ws.col.cancelledAmount"),
                    key: "cancelledAmount",
                    width: 150,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      moneyCell(l.cancelledAmount, true),
                  },
                  {
                    title: t("pr.ws.col.activeAmount"),
                    key: "activeAmount",
                    width: 150,
                    align: "right",
                    render: (_: unknown, l: PrWorkspaceLine) =>
                      moneyCell(l.activeAmount),
                  },
                ],
              },
              {
                title: t("pr.ws.group.statusAction"),
                children: [
                  {
                    title: t("pr.ws.col.lifecycle"),
                    key: "lifecycle",
                    width: 170,
                    render: (_: unknown, l: PrWorkspaceLine) => (
                      <StatusTag
                        status={l.lifecycleStatus}
                        domain="pr"
                        size="compact"
                      />
                    ),
                  },
                  {
                    title: t("pr.ws.col.procurement"),
                    key: "procurement",
                    width: 180,
                    render: (_: unknown, l: PrWorkspaceLine) => (
                      <StatusTag
                        status={l.procurementStatus}
                        domain="pr"
                        size="compact"
                      />
                    ),
                  },
                  {
                    title: t("common.actions"),
                    key: "actions",
                    width: 176,
                    fixed: "right",
                    render: (_: unknown, line: PrWorkspaceLine) => {
                      const cancellable =
                        canCancelLines &&
                        line.lifecycleStatus !== "fully_cancelled" &&
                        Number(line.activeAmount ?? line.amount ?? 0) > 0;
                      return (
                        <Space size={2}>
                          <Tooltip title={t("pr.ws.item.viewDetail")}>
                            <Button
                              size="small"
                              type="text"
                              icon={<EyeOutlined aria-hidden="true" />}
                              aria-label={t("pr.ws.item.viewDetail")}
                              onClick={() => onViewItem(line)}
                            />
                          </Tooltip>
                          <Tooltip title={t("pr.ws.item.viewAllocation")}>
                            <Button
                              size="small"
                              type="text"
                              icon={<LinkOutlined aria-hidden="true" />}
                              aria-label={t("pr.ws.item.viewAllocation")}
                              onClick={() => onViewItem(line)}
                            />
                          </Tooltip>
                          <Tooltip title={t("pr.ws.item.viewCancellation")}>
                            <Button
                              size="small"
                              type="text"
                              icon={<HistoryOutlined aria-hidden="true" />}
                              aria-label={t("pr.ws.item.viewCancellation")}
                              onClick={() => onViewItem(line)}
                            />
                          </Tooltip>
                          {cancellable ? (
                            <Tooltip title={t("pr.ws.action.cancelRemaining")}>
                              <Button
                                size="small"
                                type="text"
                                danger
                                icon={<StopOutlined aria-hidden="true" />}
                                aria-label={t("pr.ws.action.cancelRemaining")}
                                onClick={() => onCancelRemaining(line)}
                              />
                            </Tooltip>
                          ) : null}
                        </Space>
                      );
                    },
                  },
                ],
              },
            ]
          : [
              {
                title: t("pr.ws.col.originalQty"),
                key: "simpleOriginalQty",
                width: 130,
                align: "right",
                render: (_: unknown, l: PrWorkspaceLine) =>
                  qty(l.originalQuantity ?? l.quantity),
              },
              {
                title: t("pr.col.unitPrice"),
                dataIndex: "unitPrice",
                key: "simpleUnitPrice",
                width: 150,
                align: "right",
                render: (v: string | null) =>
                  v ? formatMoney(String(v), currency, locale) : "—",
              },
              {
                title: t("pr.col.amount"),
                key: "simpleAmount",
                width: 170,
                align: "right",
                render: (_: unknown, l: PrWorkspaceLine) =>
                  moneyCell(l.originalAmount ?? l.amount, true),
              },
              {
                title: t("common.actions"),
                key: "simpleActions",
                width: 90,
                fixed: "right",
                render: (_: unknown, line: PrWorkspaceLine) => (
                  <Tooltip title={t("pr.ws.item.viewDetail")}>
                    <Button
                      size="small"
                      type="text"
                      icon={<EyeOutlined aria-hidden="true" />}
                      aria-label={t("pr.ws.item.viewDetail")}
                      onClick={() => onViewItem(line)}
                    />
                  </Tooltip>
                ),
              },
            ]),
      ] as EnterpriseColumnsType<PrWorkspaceLine>,
    // deliveryCell closes over deliveryLocations/t; re-derive when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      t,
      locale,
      currency,
      deliveryLocations,
      headerDeliveryLocationId,
      canCancelLines,
      onViewItem,
      onCancelRemaining,
      showAllocationDetail,
    ],
  );

  return (
    <EnterpriseTable<PrWorkspaceLine>
      tableId="pr-detail-items"
      toolbarExtra={
        <Space align="center">
          <Typography.Text>
            {t("pr.ws.item.toggleAllocationDetail")}
          </Typography.Text>
          <Switch
            checked={showAllocationDetail}
            onChange={setShowAllocationDetail}
            aria-label={t("pr.ws.item.toggleAllocationDetail")}
          />
        </Space>
      }
      rowKey="id"
      columns={columns}
      dataSource={lines}
      pagination={false}
      scroll={{ x: "max-content" }}
    />
  );
}
