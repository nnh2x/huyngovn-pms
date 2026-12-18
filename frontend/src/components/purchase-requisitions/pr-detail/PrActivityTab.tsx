import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  Input,
  Select,
  Space,
  Table,
  Typography,
} from "antd";
import { Link } from "react-router-dom";
import { useAuditApi, type AuditEvent } from "../../../api/audit";
import { useI18n } from "../../../i18n/LocaleProvider";
import { en, type MessageKey } from "../../../i18n/messages";
import { ErrorState } from "../../ui/ErrorState";
import {
  EnterpriseTable,
  type EnterpriseColumnsType,
} from "../../ui/EnterpriseTable";
import { formatDate, formatMoney, formatQuantity } from "../../../utils/format";

type CancelledItemMeta = {
  lineId?: string;
  lineNumber?: number;
  itemCode?: string | null;
  quantity?: string | null;
  amount?: string;
  releaseAmount?: string;
};

type ActivityLineLite = {
  id: string;
  lineNumber?: number;
  itemCode?: string | null;
  itemName?: string | null;
  description?: string | null;
};

function metaString(row: AuditEvent, key: string): string | null {
  const value = row.metadata?.[key];
  return typeof value === "string" && value ? value : null;
}

function cancelledItems(row: AuditEvent): CancelledItemMeta[] {
  const value = row.metadata?.cancelledItems;
  return Array.isArray(value) ? (value as CancelledItemMeta[]) : [];
}

/**
 * Activity & cancellation history: PR audit events localized (never
 * raw enums), newest first, with filters by event type, actor and
 * date range. Cancellation rows are enriched from audit metadata
 * (scope, quantities, amounts, budget released).
 */
export function PrActivityTab({
  prId,
  currency,
  userEmailById,
  lines,
}: {
  prId: string;
  currency: string;
  userEmailById: Map<string, string>;
  lines?: ActivityLineLite[];
}) {
  const { getDocumentHistory } = useAuditApi();
  const { t, locale } = useI18n();
  const [events, setEvents] = useState<AuditEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);
  const [actorSearch, setActorSearch] = useState("");
  const [range, setRange] = useState<[string, string] | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getDocumentHistory("purchase_requisition", prId)
      .then((rows) => {
        if (!cancelled) setEvents(rows);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Load failed");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [getDocumentHistory, prId]);

  const prEvents = useMemo(
    () =>
      (events ?? [])
        .filter((e) => e.action.startsWith("purchase_requisition."))
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
    [events],
  );

  const eventLabel = (action: string) => {
    const suffix = action.replace("purchase_requisition.", "");
    const key = `pr.ws.event.${suffix}`;
    return key in en ? t(key as MessageKey) : suffix.replaceAll("_", " ");
  };

  const typeOptions = useMemo(
    () =>
      [...new Set(prEvents.map((e) => e.action))].map((value) => ({
        value,
        label: eventLabel(value),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prEvents, t],
  );

  const filtered = useMemo(() => {
    const actorQuery = actorSearch.trim().toLowerCase();
    return prEvents.filter((row) => {
      if (typeFilter && row.action !== typeFilter) return false;
      if (range) {
        const at = new Date(row.createdAt).getTime();
        if (
          at < new Date(range[0]).getTime() ||
          at > new Date(range[1]).getTime()
        ) {
          return false;
        }
      }
      if (actorQuery) {
        const email = row.actorUserId
          ? (userEmailById.get(row.actorUserId) ?? row.actorUserId)
          : "";
        if (!email.toLowerCase().includes(actorQuery)) return false;
      }
      return true;
    });
  }, [prEvents, typeFilter, actorSearch, range, userEmailById]);

  const sumMeta = (
    row: AuditEvent,
    pick: (i: CancelledItemMeta) => string | null | undefined,
  ) => {
    const items = cancelledItems(row);
    if (!items.length) return null;
    const total = items.reduce((acc, i) => acc + Number(pick(i) ?? 0), 0);
    return Number.isFinite(total) ? total : null;
  };

  const columns: EnterpriseColumnsType<AuditEvent> = [
    {
      title: t("pr.ws.activity.eventType"),
      key: "event",
      width: 220,
      render: (_, row) => {
        const label = eventLabel(row.action);
        const isCancellation =
          row.action.includes("cancellation") ||
          row.action.endsWith(".cancelled");
        return isCancellation ? (
          <Button
            type="link"
            size="small"
            style={{ padding: 0, height: "auto" }}
            onClick={() => setSelectedEvent(row)}
          >
            {label}
          </Button>
        ) : (
          label
        );
      },
    },
    {
      title: t("pr.ws.activity.actor"),
      key: "actor",
      width: 210,
      render: (_, row) =>
        row.actorUserId
          ? (userEmailById.get(row.actorUserId) ?? row.actorUserId.slice(0, 8))
          : "—",
    },
    {
      title: t("pr.ws.activity.eventTime"),
      key: "time",
      width: 190,
      render: (_, row) => formatDate(row.createdAt, locale, true),
    },
    {
      title: t("pr.ws.activity.reason"),
      key: "reason",
      width: 190,
      render: (_, row) => {
        const code = metaString(row, "reasonCode");
        if (!code) return "—";
        const key = `prCancel.reason.${code}`;
        return key in en ? t(key as MessageKey) : code.replaceAll("_", " ");
      },
    },
    {
      title: t("pr.ws.activity.scope"),
      key: "scope",
      width: 150,
      render: (_, row) => {
        const scope = metaString(row, "scope");
        return scope ? t(`prCancel.scope.${scope}` as MessageKey) : "—";
      },
    },
    {
      title: t("pr.ws.activity.cancelledQty"),
      key: "cancelledQty",
      width: 140,
      align: "right",
      render: (_, row) => {
        const total = sumMeta(row, (i) => i.quantity);
        return total == null ? "—" : formatQuantity(total, locale);
      },
    },
    {
      title: t("pr.ws.activity.cancelledAmount"),
      key: "cancelledAmount",
      width: 160,
      align: "right",
      render: (_, row) => {
        const total = sumMeta(row, (i) => i.amount);
        return total == null ? "—" : formatMoney(total, currency, locale);
      },
    },
    {
      title: t("pr.ws.activity.budgetReleased"),
      key: "budgetReleased",
      width: 160,
      align: "right",
      render: (_, row) => {
        const released = metaString(row, "budgetReleasedAmount");
        return released ? formatMoney(released, currency, locale) : "—";
      },
    },
  ];

  return (
    <>
      <Space direction="vertical" size={12} style={{ width: "100%" }}>
        {error ? <ErrorState message={error} /> : null}
        <Space wrap>
          <Select
            allowClear
            style={{ width: 240 }}
            placeholder={t("pr.ws.activity.allEvents")}
            options={typeOptions}
            value={typeFilter}
            onChange={(v) => setTypeFilter(v)}
          />
          <Input
            allowClear
            style={{ width: 240 }}
            placeholder={t("pr.ws.activity.filterActor")}
            value={actorSearch}
            onChange={(e) => setActorSearch(e.target.value)}
          />
          <DatePicker.RangePicker
            onChange={(dates) => {
              if (!dates?.[0] || !dates?.[1]) {
                setRange(null);
                return;
              }
              setRange([
                dates[0].startOf("day").toISOString(),
                dates[1].endOf("day").toISOString(),
              ]);
            }}
          />
        </Space>
        <EnterpriseTable<AuditEvent>
          tableId="pr-detail-activity"
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filtered}
          scroll={{ x: "max-content" }}
        />
      </Space>

      <Drawer
        title={
          selectedEvent
            ? `${t("prCancel.detailTitle")} — ${eventLabel(selectedEvent.action)}`
            : t("prCancel.detailTitle")
        }
        open={selectedEvent != null}
        onClose={() => setSelectedEvent(null)}
        width={760}
        destroyOnHidden
      >
        {selectedEvent
          ? (() => {
              const row = selectedEvent;
              const meta = (row.metadata ?? {}) as Record<string, unknown>;
              const metaStr = (k: string) => {
                const v = meta[k];
                return typeof v === "string" && v ? v : null;
              };
              const actorOf = (id: unknown) =>
                typeof id === "string" && id
                  ? (userEmailById.get(id) ?? `#${id.slice(0, 8)}`)
                  : null;
              const affectedItems: CancelledItemMeta[] = cancelledItems(row)
                .length
                ? cancelledItems(row)
                : Array.isArray(meta.selections)
                  ? (
                      meta.selections as Array<{
                        lineId: string;
                        quantity: string | null;
                      }>
                    ).map((s) => ({ lineId: s.lineId, quantity: s.quantity }))
                  : [];
              const itemLabelOf = (i: CancelledItemMeta) => {
                const line = i.lineId
                  ? lines?.find((l) => l.id === i.lineId)
                  : undefined;
                const num = i.lineNumber ?? line?.lineNumber;
                const code = i.itemCode ?? line?.itemCode;
                const name = line?.itemName ?? line?.description;
                const main = code ? `${code}${name ? ` — ${name}` : ""}` : name;
                return (
                  [num != null ? `#${num}` : null, main]
                    .filter(Boolean)
                    .join(" ") ||
                  i.lineId?.slice(0, 8) ||
                  "—"
                );
              };
              const totalQty = affectedItems.reduce(
                (acc, i) => acc + Number(i.quantity ?? 0),
                0,
              );
              const totalAmt = affectedItems.reduce(
                (acc, i) => acc + Number(i.amount ?? 0),
                0,
              );
              const totalRelease = affectedItems.reduce(
                (acc, i) => acc + Number(i.releaseAmount ?? 0),
                0,
              );
              const relatedRfqs = Array.isArray(meta.relatedRfqs)
                ? (meta.relatedRfqs as Array<{
                    id: string;
                    documentNumber: string;
                    handling?: string;
                  }>)
                : [];
              const relatedPos = Array.isArray(meta.relatedPos)
                ? (meta.relatedPos as Array<{
                    id: string;
                    documentNumber: string;
                    status?: string;
                  }>)
                : [];
              const reversals = Array.isArray(meta.budgetReversalReferences)
                ? (meta.budgetReversalReferences as unknown[]).map(String)
                : [];
              const scope = metaStr("scope");
              const reasonCode = metaStr("reasonCode");
              const descItemsAll: Array<{
                label: string;
                value: ReactNode;
              } | null> = [
                {
                  label: t("prCancel.eventType"),
                  value: `${eventLabel(row.action)} (${row.action.replace("purchase_requisition.", "")})`,
                },
                {
                  label: t("prCancel.eventTime"),
                  value: formatDate(row.createdAt, locale, true),
                },
                {
                  label: t("prCancel.actor"),
                  value: actorOf(row.actorUserId),
                },
                scope
                  ? {
                      label: t("prCancel.cancelledScope"),
                      value: t(`prCancel.scope.${scope}` as MessageKey),
                    }
                  : null,
                reasonCode
                  ? {
                      label: t("prCancel.cancelledReason"),
                      value: (() => {
                        const key = `prCancel.reason.${reasonCode}`;
                        return key in en
                          ? t(key as MessageKey)
                          : reasonCode.replaceAll("_", " ");
                      })(),
                    }
                  : null,
                metaStr("previousStatus")
                  ? {
                      label: t("prCancel.previousStatus"),
                      value: metaStr("previousStatus"),
                    }
                  : null,
                metaStr("newStatus")
                  ? {
                      label: t("prCancel.newStatus"),
                      value: metaStr("newStatus"),
                    }
                  : null,
                actorOf(meta.requestedByUserId)
                  ? {
                      label: t("prCancel.requestedBy"),
                      value: actorOf(meta.requestedByUserId),
                    }
                  : null,
                actorOf(meta.approvedByUserId)
                  ? {
                      label: t("prCancel.approvedBy"),
                      value: actorOf(meta.approvedByUserId),
                    }
                  : null,
                actorOf(meta.cancelledByUserId)
                  ? {
                      label: t("prCancel.cancelledBy"),
                      value: actorOf(meta.cancelledByUserId),
                    }
                  : null,
                metaStr("workflowName")
                  ? {
                      label: t("pr.approval.cancellationSection"),
                      value: metaStr("workflowName"),
                    }
                  : null,
                metaStr("budgetToReleaseAmount")
                  ? {
                      label: t("prCancel.budgetReleased"),
                      value: formatMoney(
                        metaStr("budgetToReleaseAmount")!,
                        currency,
                        locale,
                      ),
                    }
                  : null,
                metaStr("budgetReleasedAmount")
                  ? {
                      label: t("prCancel.budgetReleased"),
                      value: formatMoney(
                        metaStr("budgetReleasedAmount")!,
                        currency,
                        locale,
                      ),
                    }
                  : null,
                reversals.length
                  ? {
                      label: t("pr.budget.relatedDocument"),
                      value: reversals.join(", "),
                    }
                  : null,
                metaStr("remark")
                  ? { label: t("prCancel.remark"), value: metaStr("remark") }
                  : null,
                metaStr("supplierMessage")
                  ? {
                      label: t("prCancel.supplierMessage"),
                      value: metaStr("supplierMessage"),
                    }
                  : null,
              ];
              const descItems = descItemsAll.filter(
                (item): item is { label: string; value: ReactNode } =>
                  item != null && item.value != null && item.value !== "",
              );
              return (
                <Space
                  direction="vertical"
                  size="middle"
                  style={{ width: "100%" }}
                >
                  <Descriptions column={2} size="small">
                    {descItems.map((item) => (
                      <Descriptions.Item key={item.label} label={item.label}>
                        {item.value}
                      </Descriptions.Item>
                    ))}
                  </Descriptions>

                  <div>
                    <Typography.Text strong>
                      {t("prCancel.detailItems")}
                    </Typography.Text>
                    {affectedItems.length ? (
                      <Table
                        size="small"
                        pagination={false}
                        rowKey={(r) => r.lineId ?? ""}
                        dataSource={affectedItems}
                        style={{ marginTop: 8 }}
                        columns={[
                          {
                            title: t("pr.col.item"),
                            key: "item",
                            render: (_, i) => itemLabelOf(i),
                          },
                          {
                            title: t("pr.col.cancelledQty"),
                            key: "qty",
                            align: "right",
                            render: (_, i) =>
                              i.quantity != null
                                ? formatQuantity(i.quantity, locale)
                                : "—",
                          },
                          {
                            title: t("pr.col.cancelledAmount"),
                            key: "amount",
                            align: "right",
                            render: (_, i) =>
                              i.amount != null
                                ? formatMoney(i.amount, currency, locale)
                                : "—",
                          },
                          {
                            title: t("prCancel.budgetReleased"),
                            key: "release",
                            align: "right",
                            render: (_, i) =>
                              i.releaseAmount != null
                                ? formatMoney(i.releaseAmount, currency, locale)
                                : "—",
                          },
                        ]}
                        summary={() => (
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0}>
                              <strong>{t("common.total")}</strong>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={1} align="right">
                              <strong>
                                {formatQuantity(totalQty, locale)}
                              </strong>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={2} align="right">
                              <strong>
                                {formatMoney(totalAmt, currency, locale)}
                              </strong>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={3} align="right">
                              <strong>
                                {formatMoney(totalRelease, currency, locale)}
                              </strong>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        )}
                      />
                    ) : (
                      <div style={{ marginTop: 8 }}>
                        <Typography.Text type="secondary">—</Typography.Text>
                      </div>
                    )}
                  </div>

                  {relatedRfqs.length || relatedPos.length ? (
                    <div>
                      <Typography.Text strong>
                        {t("prCancel.detailRelated")}
                      </Typography.Text>
                      <Space
                        direction="vertical"
                        size={6}
                        style={{ width: "100%", marginTop: 8 }}
                      >
                        {relatedRfqs.map((r) => (
                          <div key={r.id}>
                            <Link to={`/buyer/rfq/${r.id}`}>
                              {r.documentNumber}
                            </Link>
                            {r.handling ? (
                              <Typography.Text type="secondary">
                                {" "}
                                · {r.handling.replaceAll("_", " ")}
                              </Typography.Text>
                            ) : null}
                          </div>
                        ))}
                        {relatedPos.map((r) => (
                          <div key={r.id}>
                            <Link to={`/buyer/purchase-orders/${r.id}`}>
                              {r.documentNumber}
                            </Link>
                            {r.status ? (
                              <Typography.Text type="secondary">
                                {" "}
                                · {r.status.replaceAll("_", " ")}
                              </Typography.Text>
                            ) : null}
                          </div>
                        ))}
                      </Space>
                    </div>
                  ) : null}
                </Space>
              );
            })()
          : null}
      </Drawer>
    </>
  );
}
