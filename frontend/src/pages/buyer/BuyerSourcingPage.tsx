import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, Space, Tooltip } from "antd";
import { PushpinFilled, PushpinOutlined } from "@ant-design/icons";
import type { TableColumnsType } from "antd";
import { useSourcingEventsApi } from "../../api/sourcing-events";
import { KeywordSearchPanel } from "../../components/ui/CollapsibleSearchPanel";
import { TableToolbar } from "../../components/ui/TableToolbar";
import { SemanticTag, StatusTag } from "../../components/layout/StatusTag";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { SourcingEventListItem } from "../../types/sourcing";
import { formatDate } from "../../utils/format";

type SourcingKind = "rfq" | "rfp";

export function BuyerSourcingPage({ eventType }: { eventType: SourcingKind }) {
  const { listSourcingEvents, toggleSourcingEventPin } = useSourcingEventsApi();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<SourcingEventListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [pinningId, setPinningId] = useState<string | null>(null);
  const listPath = `/buyer/${eventType}`;
  const copy =
    eventType === "rfq"
      ? {
          title: t("rfq.title"),
          desc: t("rfq.desc"),
          create: t("rfq.create"),
          kicker: t("kicker.rfq"),
        }
      : {
          title: t("rfp.title"),
          desc: t("rfp.desc"),
          create: t("rfp.create"),
          kicker: t("kicker.rfp"),
        };

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listSourcingEvents({
        page,
        limit: pageSize,
        eventType,
        search: keyword.trim() || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
      if (res.data.length === 0 && res.meta.total > 0 && page > 1)
        setPage(page - 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load events");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, eventType, page, pageSize, keyword, listSourcingEvents]);

  useEffect(() => {
    void load();
  }, [load]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
    setPage(1);
  }

  function resetSearch() {
    setKeywordDraft("");
    setKeyword("");
    setPage(1);
  }

  async function handleTogglePin(row: SourcingEventListItem): Promise<void> {
    const next = !row.pinnedByMe;
    const previousRows = rows;
    setRows((prev) => {
      const updated = prev.map((r) =>
        r.id === row.id ? { ...r, pinnedByMe: next } : r,
      );
      if (!next) return updated;
      const target = updated.find((r) => r.id === row.id);
      return target
        ? [target, ...updated.filter((r) => r.id !== row.id)]
        : updated;
    });
    setPinningId(row.id);
    try {
      const res = await toggleSourcingEventPin(row.id);
      if (res.pinned !== next) {
        setRows((prev) =>
          prev.map((r) =>
            r.id === row.id ? { ...r, pinnedByMe: res.pinned } : r,
          ),
        );
      }
    } catch (err) {
      setRows(previousRows);
      setError(err instanceof Error ? err.message : "Pin failed");
    } finally {
      setPinningId(null);
    }
  }

  const columns: TableColumnsType<SourcingEventListItem> = [
    {
      title: "",
      key: "pin",
      width: 48,
      align: "center",
      render: (_, row) => (
        <Tooltip
          title={
            row.pinnedByMe ? t("sourcing.pinRemove") : t("sourcing.pinAdd")
          }
        >
          <Button
            type="text"
            size="small"
            className={
              row.pinnedByMe ? "sourcing-pin-btn is-pinned" : "sourcing-pin-btn"
            }
            icon={
              row.pinnedByMe ? (
                <PushpinFilled aria-hidden="true" />
              ) : (
                <PushpinOutlined aria-hidden="true" />
              )
            }
            aria-pressed={Boolean(row.pinnedByMe)}
            aria-label={
              row.pinnedByMe ? t("sourcing.pinRemove") : t("sourcing.pinAdd")
            }
            loading={pinningId === row.id}
            disabled={pinningId === row.id}
            onClick={() => void handleTogglePin(row)}
          />
        </Tooltip>
      ),
    },
    {
      title: t("master.field.code"),
      dataIndex: "documentNumber",
      key: "code",
      render: (num: string, row) => (
        <Link to={`${listPath}/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t("rfq.field.title"),
      dataIndex: "title",
      key: "title",
    },
    {
      title: t("rfq.field.deadline"),
      dataIndex: "responseDeadline",
      key: "deadline",
      render: (iso: string) => formatDate(iso, locale),
    },
    {
      title: t("nav.quotations"),
      key: "quotations",
      render: (_, row) =>
        row.quotationsOpenedAt ? (
          <StatusTag status="open" />
        ) : (
          <span style={{ color: "var(--ant-color-text-secondary)" }}>—</span>
        ),
    },
    {
      title: t("common.status"),
      dataIndex: "status",
      key: "status",
      render: (s: string, row: SourcingEventListItem) => (
        <Space size={4}>
          <StatusTag status={s} />
          {row.cancellationApprovalStatus === "pending" ? (
            <SemanticTag tone="warning" size="compact">
              {t("cancel.pendingTag")}
            </SemanticTag>
          ) : null}
        </Space>
      ),
    },
    {
      title: "",
      key: "actions",
      render: (_, row) => (
        <Link to={`${listPath}/${row.id}`}>
          <Button type="link" size="small">
            {t("common.open")}
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={copy.kicker}
        title={copy.title}
        description={copy.desc}
        actions={
          <Link to={`${listPath}/new`}>
            <Button type="primary">{copy.create}</Button>
          </Link>
        }
      />

      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder={t("pr.search")}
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

        <EnterpriseTable<SourcingEventListItem>
          rowKey="id"
          rowClassName={(row) =>
            (row as SourcingEventListItem).pinnedByMe
              ? "sourcing-row--pinned"
              : ""
          }
          loading={loading}
          columns={columns}
          dataSource={rows}
          emptyText={eventType === "rfq" ? t("rfq.empty") : t("rfp.empty")}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (p, size) => {
              setPage(p);
              setPageSize(size);
            },
          }}
        />
      </Card>
    </div>
  );
}
