import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { App as AntApp, Button, Card, Space, Typography } from "antd";
import type { TableColumnsType } from "antd";
import { useSupplierQuotationsApi } from "../../api/supplier-quotations";
import { useInformationSurveyApi } from "../../api/information-survey";
import { KeywordSearchPanel } from "../../components/ui/CollapsibleSearchPanel";
import { TableToolbar } from "../../components/ui/TableToolbar";
import { StatusTag } from "../../components/layout/StatusTag";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { SupplierQuotationListItem } from "../../types/sourcing";
import { formatMoney } from "../../utils/format";

export function SupplierQuotationsPage() {
  const {
    listMySupplierQuotations,
    submitSupplierQuotation,
    getSupplierQuotation,
  } = useSupplierQuotationsApi();
  const { getQuotationRequirements } = useInformationSurveyApi();
  const { message } = AntApp.useApp();

  const { session } = useAuth();
  const navigate = useNavigate();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<SupplierQuotationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");

  const filteredRows = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.documentNumber.toLowerCase().includes(q) ||
        row.sourcingEventId.toLowerCase().includes(q) ||
        (row.sourcingEventDocumentNumber ?? "").toLowerCase().includes(q) ||
        (row.sourcingEventTitle ?? "").toLowerCase().includes(q) ||
        (row.sourcePrDocumentNumbers ?? []).some((n) =>
          n.toLowerCase().includes(q),
        ),
    );
  }, [rows, keyword]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
  }

  function resetSearch() {
    setKeywordDraft("");
    setKeyword("");
  }

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listMySupplierQuotations();
      setRows(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load quotations",
      );
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, listMySupplierQuotations]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(row: SupplierQuotationListItem): Promise<void> {
    if (!session?.token) return;
    // A draft created before the payment/delivery terms were chosen
    // (e.g. auto-created at Stage 1) cannot be blind-submitted: the
    // backend rejects it with *_TERMS_RESPONSE_REQUIRED. Open the
    // editor instead so the supplier picks the terms first.
    const missingPayment =
      row.paymentTermsRequired &&
      (!row.paymentTermsResponseStatus ||
        row.paymentTermsResponseStatus === "pending");
    const missingDelivery =
      row.deliveryTermsRequired &&
      (!row.deliveryTermsResponseStatus ||
        row.deliveryTermsResponseStatus === "pending");
    if (missingPayment || missingDelivery) {
      message.warning(
        t(
          missingPayment
            ? "supplier.quote.payTermRequired"
            : "supplier.quote.delTermRequired",
        ),
      );
      navigate(`/supplier/quotations/${row.id}`);
      return;
    }
    // Quick-submit must not blind-submit an incomplete draft: verify
    // needed-by dates and required item requirements first. Items
    // already declared/submitted in a previous revision count as
    // completed here (the backend returns their locked completion),
    // so only the price needs to be resent in that case.
    try {
      const detail = await getSupplierQuotation(row.id);
      const missingNeededBy = (detail.lines ?? []).filter(
        (l) => !l.neededByDate,
      );
      if (missingNeededBy.length) {
        message.warning(t("supplier.quote.neededByRequired"));
        navigate(`/supplier/quotations/${row.id}`);
        return;
      }
      const reqCtx = await getQuotationRequirements(row.id).catch(() => null);
      const incompleteRequired = (reqCtx?.lines ?? []).flatMap((l) =>
        l.requirements.filter(
          (r) =>
            r.requirementLevel === "required" &&
            r.completionStatus !== "completed",
        ),
      );
      if (incompleteRequired.length) {
        message.warning(t("infoSurvey.rfq.submitBlocked"));
        navigate(`/supplier/quotations/${row.id}`);
        return;
      }
    } catch {
      // Fall through to the submit call and surface its error below.
    }
    setBusyId(row.id);
    setError(null);
    try {
      await submitSupplierQuotation(row.id);
      message.success(t("common.submittedSuccess"));
      await load();
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Submit failed";
      if (
        raw.includes("PAYMENT_TERMS_RESPONSE_REQUIRED") ||
        raw.includes("PAYMENT_TERM_SELECTION_REQUIRED")
      ) {
        message.warning(t("supplier.quote.payTermRequired"));
        navigate(`/supplier/quotations/${row.id}`);
      } else if (
        raw.includes("DELIVERY_TERMS_RESPONSE_REQUIRED") ||
        raw.includes("DELIVERY_TERM_SELECTION_REQUIRED")
      ) {
        message.warning(t("supplier.quote.delTermRequired"));
        navigate(`/supplier/quotations/${row.id}`);
      } else if (raw.includes("NEEDED_BY_DATE_REQUIRED")) {
        message.warning(t("supplier.quote.neededByRequired"));
        navigate(`/supplier/quotations/${row.id}`);
      } else if (raw.includes("RFQ_ITEM_REQUIREMENT_INCOMPLETE")) {
        message.warning(t("infoSurvey.rfq.submitBlocked"));
        navigate(`/supplier/quotations/${row.id}`);
      } else {
        setError(raw);
      }
    } finally {
      setBusyId(null);
    }
  }

  const columns: TableColumnsType<SupplierQuotationListItem> = [
    {
      title: t("supplier.quote.col.number"),
      dataIndex: "documentNumber",
      key: "documentNumber",
      render: (num: string, row) => (
        <Link to={`/supplier/quotations/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t("supplier.quote.col.event"),
      key: "event",
      width: 340,
      render: (_: unknown, row: SupplierQuotationListItem) => (
        <span>
          <Typography.Text strong copyable={{ text: row.sourcingEventId }}>
            {row.sourcingEventDocumentNumber ??
              `#${row.sourcingEventId.slice(0, 8)}`}
          </Typography.Text>
          {row.sourcingEventTitle ? (
            <span style={{ display: "block" }}>
              <Typography.Text type="secondary">
                {row.sourcingEventTitle}
              </Typography.Text>
            </span>
          ) : null}
          {row.sourcePrDocumentNumbers?.length ? (
            <span style={{ display: "block" }}>
              <Typography.Text type="secondary">
                {t("supplier.quote.col.sourcePr")}:{" "}
                {row.sourcePrDocumentNumbers.join(", ")}
              </Typography.Text>
            </span>
          ) : null}
        </span>
      ),
    },
    {
      title: t("common.total"),
      dataIndex: "totalAmount",
      key: "total",
      align: "right",
      render: (v: string) => formatMoney(v, "VND", locale),
    },
    {
      title: t("supplier.quote.col.revision"),
      dataIndex: "revisionNumber",
      key: "revision",
      render: (n: number) => `v${n}`,
    },
    {
      title: t("common.status"),
      dataIndex: "status",
      key: "status",
      render: (_, row) => (
        <StatusTag
          status={
            row.negotiationStatus === "negotiating"
              ? "negotiating"
              : row.negotiationStatus === "negotiated"
                ? "negotiated"
                : row.status
          }
        />
      ),
    },
    {
      title: "",
      key: "actions",
      render: (_, row) => (
        <Space wrap>
          <Link to={`/supplier/quotations/${row.id}`}>
            <Button>{t("common.open")}</Button>
          </Link>
          {row.status === "draft" ? (
            <Button
              type="primary"
              disabled={busyId === row.id}
              loading={busyId === row.id}
              onClick={() => void submit(row)}
            >
              {t("supplier.quote.submit")}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t("kicker.supplierSourcing")}
        title={t("quotations.title")}
        description={t("quotations.desc")}
        actions={
          <Link to="/supplier/invitations">
            <Button type="primary">
              {t("supplier.quote.fromInvitations")}
            </Button>
          </Link>
        }
      />

      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
      />

      <Card variant="borderless">
        <TableToolbar onRefresh={() => void load()} refreshLoading={loading} />

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => void load()}
            style={{ marginBottom: 16 }}
          />
        ) : null}

        <EnterpriseTable<SupplierQuotationListItem>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filteredRows}
          emptyText={t("supplier.quote.empty")}
        />
      </Card>
    </div>
  );
}
