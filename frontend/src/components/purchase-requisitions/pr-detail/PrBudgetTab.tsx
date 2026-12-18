import { useCallback, useEffect, useState } from "react";
import { Card, Space, Statistic, Typography } from "antd";
import { usePurchaseRequisitionsApi } from "../../../api/purchase-requisitions";
import { useI18n } from "../../../i18n/LocaleProvider";
import { StatusTag } from "../../layout/StatusTag";
import { ErrorState } from "../../ui/ErrorState";
import {
  EnterpriseTable,
  type EnterpriseColumnsType,
} from "../../ui/EnterpriseTable";
import type { MessageKey } from "../../../i18n/messages";
import type {
  PrBudgetReservationRow,
  PrBudgetTransaction,
  PrBudgetWorkspace,
} from "../../../types/purchase-requisition";
import { formatDate, formatMoney } from "../../../utils/format";

/**
 * Budget tracking workspace: reservations (current held amount per
 * budget line) and the immutable ledger transactions for this PR.
 * Loaded only when the tab first opens; transactions paginate
 * server-side.
 */
export function PrBudgetTab({
  prId,
  userEmailById,
}: {
  prId: string;
  userEmailById: Map<string, string>;
}) {
  const { getPrBudget } = usePurchaseRequisitionsApi();
  const { t, locale } = useI18n();
  const [data, setData] = useState<PrBudgetWorkspace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const limit = 20;

  const load = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      setError(null);
      try {
        const result = await getPrBudget(prId, targetPage, limit);
        setData(result);
        setPage(result.transactions.meta.page);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Load failed");
      } finally {
        setLoading(false);
      }
    },
    [getPrBudget, prId],
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  const currency = data?.currency ?? "VND";
  const money = (v: string | null | undefined) =>
    formatMoney(v, currency, locale);

  const reservationColumns: EnterpriseColumnsType<PrBudgetReservationRow> = [
    {
      title: t("pr.ws.budget.col.budgetLine"),
      key: "budgetLine",
      width: 220,
      render: (_, r) =>
        [r.budgetLineCode, r.budgetLineName].filter(Boolean).join(" — ") || "—",
    },
    {
      title: t("pr.ws.budget.col.costCenter"),
      key: "costCenter",
      width: 180,
      render: (_, r) => r.costCenterName ?? "—",
    },
    {
      title: t("pr.ws.budget.col.fiscalPeriod"),
      key: "fiscal",
      width: 150,
      render: (_, r) => r.fiscalPeriodCode ?? "—",
    },
    {
      title: t("pr.ws.budget.col.reservationAmount"),
      dataIndex: "amount",
      key: "amount",
      width: 160,
      align: "right",
      render: (v: string) => money(v),
    },
    {
      title: t("pr.ws.budget.col.committed"),
      dataIndex: "committedAmount",
      key: "committed",
      width: 150,
      align: "right",
      render: (v: string) => money(v),
    },
    {
      title: t("common.status"),
      key: "status",
      width: 130,
      render: (_, r) => (
        <StatusTag status={r.status} domain="budget" size="compact" />
      ),
    },
    {
      title: t("pr.ws.budget.col.releaseReason"),
      key: "releaseReason",
      width: 160,
      render: (_, r) => r.releaseReason ?? "—",
    },
    {
      title: t("pr.ws.budget.col.releasedAt"),
      key: "releasedAt",
      width: 170,
      render: (_, r) =>
        r.releasedAt ? formatDate(r.releasedAt, locale, true) : "—",
    },
  ];

  const txnTypeLabel = (eventType: string) =>
    t(`pr.ws.budgetTxnType.${eventType}` as MessageKey);

  const transactionColumns: EnterpriseColumnsType<PrBudgetTransaction> = [
    {
      title: t("pr.ws.budgetTxn.reference"),
      key: "reference",
      width: 260,
      render: (_, row) => (
        <Typography.Text style={{ fontSize: 12 }} title={row.eventKey}>
          {row.eventKey}
        </Typography.Text>
      ),
    },
    {
      title: t("pr.ws.budgetTxn.type"),
      key: "type",
      width: 140,
      render: (_, row) => (
        <StatusTag
          status={row.eventType}
          domain="budget"
          size="compact"
          label={txnTypeLabel(row.eventType)}
        />
      ),
    },
    {
      title: t("pr.ws.budgetTxn.amount"),
      key: "amount",
      width: 160,
      align: "right",
      render: (_, row) => money(row.amount),
    },
    {
      title: t("pr.ws.budgetTxn.relatedDocument"),
      key: "related",
      width: 180,
      render: (_, row) => row.relatedDocumentNumber ?? "—",
    },
    {
      title: t("pr.ws.budgetTxn.date"),
      key: "date",
      width: 180,
      render: (_, row) => formatDate(row.createdAt, locale, true),
    },
    {
      title: t("pr.ws.budgetTxn.performedBy"),
      key: "actor",
      width: 200,
      render: (_, row) =>
        row.createdByUserId
          ? (userEmailById.get(row.createdByUserId) ??
            row.createdByUserId.slice(0, 8))
          : "—",
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      {error ? (
        <ErrorState message={error} onRetry={() => void load(page)} />
      ) : null}
      {data ? (
        <Space size={16} wrap>
          <Statistic
            title={t("pr.ws.card.reservedBudget")}
            value={money(data.summary.reservedBudget)}
          />
          <Statistic
            title={t("pr.ws.card.committedBudget")}
            value={money(data.summary.committedBudget)}
          />
          <Statistic
            title={t("pr.ws.card.releasedBudget")}
            value={money(data.summary.releasedBudget)}
          />
        </Space>
      ) : null}
      <Card
        title={t("pr.ws.budget.reservations")}
        size="small"
        variant="borderless"
      >
        <EnterpriseTable<PrBudgetReservationRow>
          tableId="pr-detail-budget-reservations"
          rowKey="id"
          loading={loading && !data}
          columns={reservationColumns}
          dataSource={data?.reservations ?? []}
          pagination={false}
          scroll={{ x: "max-content" }}
        />
      </Card>
      <Card
        title={t("pr.ws.budget.transactions")}
        size="small"
        variant="borderless"
      >
        <EnterpriseTable<PrBudgetTransaction>
          tableId="pr-detail-budget-transactions"
          rowKey="id"
          loading={loading}
          columns={transactionColumns}
          dataSource={data?.transactions.data ?? []}
          scroll={{ x: "max-content" }}
          pagination={{
            current: data?.transactions.meta.page ?? page,
            pageSize: limit,
            total: data?.transactions.meta.total ?? 0,
            showSizeChanger: false,
            onChange: (next) => void load(next),
          }}
        />
      </Card>
    </Space>
  );
}
