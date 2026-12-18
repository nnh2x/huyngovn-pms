import { useCallback, useEffect, useRef, useState } from "react";
import type { UIEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Button,
  Empty,
  Input,
  Select,
  Segmented,
  Skeleton,
  Tag,
  Typography,
} from "antd";
import {
  ArrowRightOutlined,
  CheckOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import {
  patchAllNotificationsRead,
  patchNotificationRead,
  useNotificationsApi,
  useUnreadNotificationCount,
  type InAppNotification,
  type NotificationStatusFilter,
} from "../../api/notifications";
import { useAppDispatch } from "../../store/hooks";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import { PortalRole } from "../../types/enums";
import { NotificationItem } from "./NotificationItem";
import {
  domainLabelKey,
  NOTIFICATION_DOMAINS,
  targetPathOf,
} from "./notificationMeta";
import "./notifications.css";

const PAGE_LIMIT = 20;

type DayBucket = "today" | "yesterday" | "earlier";

function dayBucketOf(iso: string): DayBucket {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "earlier";
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const today = startOfDay(new Date());
  const day = startOfDay(date);
  if (day === today) return "today";
  if (day === today - 86_400_000) return "yesterday";
  return "earlier";
}

const BUCKET_ORDER: DayBucket[] = ["today", "yesterday", "earlier"];

/**
 * Notification list shared by the header popover and the full-page
 * Notification Center. Data comes from RTK Query (cached, imperative
 * page accumulation for infinite scroll); read-state changes are patched
 * optimistically into the cache and rolled back on mutation error.
 */
export function NotificationList({
  portal,
  variant,
  onNavigate,
}: {
  portal: PortalRole;
  variant: "dropdown" | "page";
  onNavigate?: () => void;
}) {
  const {
    listNotificationInbox,
    markNotificationRead,
    markAllNotificationsRead,
  } = useNotificationsApi();
  const { data: unreadData } = useUnreadNotificationCount();
  const unreadCount = unreadData?.unreadCount ?? 0;
  const dispatch = useAppDispatch();
  const { session } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [tab, setTab] = useState<NotificationStatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);
  const [rows, setRows] = useState<InAppNotification[]>([]);
  const [loadedPages, setLoadedPages] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [markAllLoading, setMarkAllLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingRef = useRef(false);
  const requestRef = useRef(0);

  const filtersActive = Boolean(debouncedSearch || typeFilter || tab !== "all");
  const paramsFor = useCallback(
    (page: number) => ({
      page,
      limit: PAGE_LIMIT,
      search: debouncedSearch.trim() || undefined,
      type: typeFilter,
      status: tab,
    }),
    [debouncedSearch, typeFilter, tab],
  );

  const load = useCallback(
    async (nextPage = 1, append = false) => {
      if (!session?.token || (append && loadingRef.current)) return;
      const requestId = ++requestRef.current;
      loadingRef.current = true;
      setLoading(true);
      setError(null);
      try {
        const res = await listNotificationInbox(paramsFor(nextPage), !append);
        if (requestId !== requestRef.current) return;
        setRows((prev) =>
          append ? [...prev, ...(res.data ?? [])] : (res.data ?? []),
        );
        setLoadedPages(nextPage);
        setTotalPages(res.meta.totalPages);
      } catch (err) {
        if (requestId !== requestRef.current) return;
        setError(err instanceof Error ? err.message : t("notify.loadError"));
      } finally {
        if (requestId === requestRef.current) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    },
    [session?.token, listNotificationInbox, paramsFor, t],
  );

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(searchText.trim()),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    void load(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, typeFilter, tab]);

  function onListScroll(event: UIEvent<HTMLDivElement>): void {
    const el = event.currentTarget;
    if (
      el.scrollHeight - el.scrollTop - el.clientHeight < 48 &&
      !loadingRef.current &&
      loadedPages < totalPages
    ) {
      void load(loadedPages + 1, true);
    }
  }

  async function markReadOptimistic(
    notification: InAppNotification,
  ): Promise<void> {
    const readAtIso = new Date().toISOString();
    const undo = patchNotificationRead(
      dispatch,
      {
        limit: PAGE_LIMIT,
        search: debouncedSearch.trim() || undefined,
        type: typeFilter,
        status: tab,
      },
      loadedPages,
      notification.id,
      readAtIso,
      true,
    );
    setRows((prev) =>
      tab === "unread"
        ? prev.filter((r) => r.id !== notification.id)
        : prev.map((r) =>
            r.id === notification.id ? { ...r, readAt: readAtIso } : r,
          ),
    );
    try {
      await markNotificationRead(notification.id);
    } catch (err) {
      undo();
      setError(err instanceof Error ? err.message : t("notify.markReadError"));
      void load(1, false);
    }
  }

  function handleOpen(notification: InAppNotification): void {
    if (!notification.readAt) void markReadOptimistic(notification);
    const target = targetPathOf(notification, portal);
    if (target) {
      onNavigate?.();
      navigate(target);
    }
  }

  async function handleMarkAllRead(): Promise<void> {
    if (unreadCount === 0 || markAllLoading) return;
    const readAtIso = new Date().toISOString();
    const undo = patchAllNotificationsRead(
      dispatch,
      {
        limit: PAGE_LIMIT,
        search: debouncedSearch.trim() || undefined,
        type: typeFilter,
        status: tab,
      },
      loadedPages,
      readAtIso,
    );
    const previousRows = rows;
    setRows((prev) =>
      tab === "unread"
        ? []
        : prev.map((r) => (r.readAt ? r : { ...r, readAt: readAtIso })),
    );
    setMarkAllLoading(true);
    setError(null);
    try {
      await markAllNotificationsRead();
    } catch (err) {
      undo();
      setRows(previousRows);
      setError(err instanceof Error ? err.message : t("notify.syncError"));
    } finally {
      setMarkAllLoading(false);
    }
  }

  function clearFilters(): void {
    setSearchText("");
    setDebouncedSearch("");
    setTab("all");
    setTypeFilter(undefined);
  }

  const grouped = BUCKET_ORDER.map((bucket) => ({
    bucket,
    items: rows.filter((r) => dayBucketOf(r.createdAt) === bucket),
  })).filter((group) => group.items.length > 0);

  return (
    <div className={`notify-center notify-center--${variant}`}>
      <div className="notify-head">
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t("notify.title")}
        </Typography.Title>
        {unreadCount > 0 ? (
          <Tag color="blue">{`${unreadCount} ${t("notify.unreadSuffix")}`}</Tag>
        ) : null}
        <span className="notify-head-actions">
          <Button
            type="text"
            size="small"
            icon={<CheckOutlined aria-hidden="true" />}
            disabled={unreadCount === 0}
            loading={markAllLoading}
            onClick={() => void handleMarkAllRead()}
          >
            {t("notify.markAllRead")}
          </Button>
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined aria-hidden="true" spin={loading} />}
            aria-label={t("common.refresh")}
            title={t("common.refresh")}
            loading={loading}
            onClick={() => void load(1, false)}
          />
        </span>
      </div>

      <div className="notify-tools">
        <Input.Search
          allowClear
          value={searchText}
          placeholder={t("notify.searchPh")}
          aria-label={t("notify.searchPh")}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <div className="notify-tools-row">
          <Segmented
            size="small"
            value={tab}
            onChange={(value) => setTab(value as NotificationStatusFilter)}
            options={[
              { label: t("notify.tabAll"), value: "all" },
              { label: t("notify.tabUnread"), value: "unread" },
            ]}
            aria-label={t("notify.title")}
          />
          <Select
            size="small"
            className="notify-type-select"
            value={typeFilter ?? ""}
            onChange={(value) => setTypeFilter(value || undefined)}
            aria-label={t("notify.typeFilter")}
            options={[
              { value: "", label: t("notify.typeFilter") },
              ...NOTIFICATION_DOMAINS.map((domain) => ({
                value: domain,
                label: t(domainLabelKey(domain)),
              })),
            ]}
          />
        </div>
      </div>

      {error ? (
        <Alert
          type="error"
          showIcon
          message={error}
          style={{ margin: "0.85rem 0.85rem 0" }}
          action={
            <Button size="small" onClick={() => void load(1, false)}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : null}

      <div
        className="notify-list-scroll"
        onScroll={onListScroll}
        aria-busy={loading}
      >
        {loading && rows.length === 0 ? (
          <div className="notify-skeletons" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} avatar paragraph={{ rows: 2 }} active />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t("notify.empty")}
            className="notify-empty"
          >
            {filtersActive ? (
              <Button size="small" onClick={clearFilters}>
                {t("notify.clearFilters")}
              </Button>
            ) : null}
          </Empty>
        ) : (
          grouped.map((group) => (
            <section key={group.bucket} className="notify-group">
              <h3 className="notify-group-title">
                {t(
                  group.bucket === "today"
                    ? "notify.groupToday"
                    : group.bucket === "yesterday"
                      ? "notify.groupYesterday"
                      : "notify.groupEarlier",
                )}
              </h3>
              {group.items.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onOpen={handleOpen}
                />
              ))}
            </section>
          ))
        )}
        {loading && rows.length > 0 ? (
          <Typography.Text type="secondary" className="notify-loading-more">
            {t("notify.loadingMore")}
          </Typography.Text>
        ) : null}
      </div>

      {variant === "dropdown" ? (
        <div className="notify-foot">
          <Button
            type="link"
            icon={<ArrowRightOutlined aria-hidden="true" />}
            onClick={() => {
              onNavigate?.();
              navigate(
                portal === PortalRole.Supplier
                  ? "/supplier/notifications"
                  : "/buyer/notifications",
              );
            }}
          >
            {t("notify.viewAll")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
