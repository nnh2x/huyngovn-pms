import { useEffect, useMemo, useState } from "react";
import { Input, Select, Space } from "antd";
import { Link } from "react-router-dom";
import { usePurchaseRequisitionsApi } from "../../../api/purchase-requisitions";
import { useI18n } from "../../../i18n/LocaleProvider";
import type { MessageKey } from "../../../i18n/messages";
import { StatusTag } from "../../layout/StatusTag";
import { ErrorState } from "../../ui/ErrorState";
import {
  EnterpriseTable,
  type EnterpriseColumnsType,
} from "../../ui/EnterpriseTable";
import type { PrRelatedDocument } from "../../../types/purchase-requisition";
import { formatDate, formatMoney, formatQuantity } from "../../../utils/format";

/**
 * Procurement traceability: every document linked to this PR
 * through real backend relations (RFQ/RFP, quotations, awards, POs,
 * goods receipts, cancellation request) — including cancelled ones
 * for audit. Loaded lazily on first tab open.
 */
export function PrRelatedDocumentsTab({
  prId,
  currency,
}: {
  prId: string;
  currency: string;
}) {
  const { getPrRelatedDocuments } = usePurchaseRequisitionsApi();
  const { t, locale } = useI18n();
  const [documents, setDocuments] = useState<PrRelatedDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(
    undefined,
  );
  const [search, setSearch] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getPrRelatedDocuments(prId)
      .then((data) => {
        if (!cancelled) setDocuments(data.documents);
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
  }, [getPrRelatedDocuments, prId]);

  const typeOptions = useMemo(() => {
    const types = [...new Set((documents ?? []).map((d) => d.documentType))];
    return types.map((value) => ({
      value,
      label: t(`pr.ws.docType.${value}` as MessageKey),
    }));
  }, [documents, t]);

  const statusOptions = useMemo(() => {
    const statuses = [
      ...new Set(
        (documents ?? [])
          .map((d) => d.status)
          .filter((v): v is string => Boolean(v)),
      ),
    ];
    return statuses.map((value) => ({
      value,
      label: value.replaceAll("_", " "),
    }));
  }, [documents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (documents ?? []).filter((d) => {
      if (typeFilter && d.documentType !== typeFilter) return false;
      if (statusFilter && d.status !== statusFilter) return false;
      if (q && !d.documentNumber.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [documents, typeFilter, statusFilter, search]);

  const columns: EnterpriseColumnsType<PrRelatedDocument> = [
    {
      title: t("pr.ws.related.col.document"),
      key: "document",
      width: 260,
      searchKey: "documentNumber",
      render: (_, row) => (
        <Space size={6}>
          <span>{t(`pr.ws.docType.${row.documentType}` as MessageKey)}</span>
          {row.href ? (
            <Link to={row.href}>{row.documentNumber}</Link>
          ) : (
            <span>{row.documentNumber}</span>
          )}
        </Space>
      ),
    },
    {
      title: t("common.status"),
      key: "status",
      width: 160,
      render: (_, row) => <StatusTag status={row.status} size="compact" />,
    },
    {
      title: t("pr.ws.related.col.relatedItem"),
      key: "relatedItem",
      width: 280,
      render: (_, row) => row.relatedItem ?? "—",
    },
    {
      title: t("pr.ws.related.col.allocatedQty"),
      key: "allocatedQuantity",
      width: 150,
      align: "right",
      render: (_, row) => formatQuantity(row.allocatedQuantity, locale),
    },
    {
      title: t("pr.ws.related.col.amount"),
      key: "documentAmount",
      width: 170,
      align: "right",
      render: (_, row) => formatMoney(row.documentAmount, currency, locale),
    },
    {
      title: t("pr.ws.related.col.created"),
      key: "createdAt",
      width: 150,
      render: (_, row) =>
        row.createdAt ? formatDate(row.createdAt, locale) : "—",
    },
    {
      title: t("pr.ws.related.col.updated"),
      key: "updatedAt",
      width: 150,
      render: (_, row) =>
        row.updatedAt ? formatDate(row.updatedAt, locale) : "—",
    },
  ];

  return (
    <Space direction="vertical" size={12} style={{ width: "100%" }}>
      {error ? <ErrorState message={error} /> : null}
      <Space wrap>
        <Input.Search
          allowClear
          style={{ width: 240 }}
          placeholder={t("common.search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          allowClear
          style={{ width: 220 }}
          placeholder={t("pr.ws.related.allTypes")}
          options={typeOptions}
          value={typeFilter}
          onChange={(v) => setTypeFilter(v)}
        />
        <Select
          allowClear
          style={{ width: 200 }}
          placeholder={t("pr.ws.related.allStatuses")}
          options={statusOptions}
          value={statusFilter}
          onChange={(v) => setStatusFilter(v)}
        />
      </Space>
      <EnterpriseTable<PrRelatedDocument>
        tableId="pr-detail-related-documents"
        rowKey={(row) => `${row.documentType}:${row.id}`}
        loading={loading}
        columns={columns}
        dataSource={filtered}
        scroll={{ x: "max-content" }}
      />
    </Space>
  );
}
