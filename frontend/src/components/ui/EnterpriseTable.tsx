import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type Key,
  type ReactNode,
} from "react";
import { Button, Checkbox, Empty, Input, Popover, Space, Table } from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  HolderOutlined,
  SearchOutlined,
  SettingOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { useAppSelector } from "../../store/hooks";
import { useAuth } from "../../context/AuthContext";
import { useUserPreferencesApi } from "../../api/user-preferences";
import {
  mergeAppearance,
  resolveTableAppearance,
  TABLE_PAGE_SIZE_OPTIONS,
  type TableAppearance,
} from "../../theme/tableAppearance";
import type { TableProps } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";
import { LoadingSkeleton } from "./LoadingSkeleton";

type AntdColumn<RecordType extends object> = NonNullable<
  TableProps<RecordType>["columns"]
>[number];

/** Optional per-column extras understood by EnterpriseTable. */
export type EnterpriseColumnMeta = {
  /** When set (and `onColumnSearch` is passed to the table), this column
   * gets a search box; the key is the API query-param name used in the
   * filters object handed to `onColumnSearch`. */
  searchKey?: string;
  searchPlaceholder?: string;
  /** Start hidden; the visitor can re-enable it from the Columns menu. */
  defaultVisible?: boolean;
  /** Per-column opt-out for drag-resize (defaults to the table-level flag). */
  resizable?: boolean;
  /** Stable column id for saved preferences (defaults to key/dataIndex). */
  id?: string;
  /** Business-required column: cannot be hidden by the user. */
  required?: boolean;
  /** Allow hiding (defaults to true unless `required`). */
  hideable?: boolean;
  /** Allow pinning to left/right (defaults to true). */
  pinnable?: boolean;
  /** Allow drag reordering (defaults to true). */
  reorderable?: boolean;
};

export type EnterpriseColumn<RecordType extends object> =
  AntdColumn<RecordType> & EnterpriseColumnMeta;

export type EnterpriseColumnsType<RecordType extends object> =
  EnterpriseColumn<RecordType>[];

function countColumns<RecordType extends object>(
  columns: EnterpriseColumnsType<RecordType> | undefined,
): number {
  if (!columns?.length) return 5;
  return columns.reduce<number>((sum, col) => {
    const children = (col as { children?: unknown[] }).children;
    return (
      sum + (Array.isArray(children) ? countColumns(children as never) : 1)
    );
  }, 0);
}

function columnKey<RecordType extends object>(
  col: EnterpriseColumn<RecordType>,
  fallback: number,
): string {
  if (col.id != null) return String(col.id);
  if (col.key != null) return String(col.key);
  const dataIndex = (col as { dataIndex?: unknown }).dataIndex;
  if (Array.isArray(dataIndex)) return dataIndex.join(".");
  return dataIndex != null ? String(dataIndex) : `col-${fallback}`;
}

function flattenLeafColumns<RecordType extends object>(
  columns: EnterpriseColumnsType<RecordType>,
  prefix = "",
): {
  key: string;
  title: ReactNode;
  meta: EnterpriseColumnMeta;
  parent: string;
}[] {
  const out: {
    key: string;
    title: ReactNode;
    meta: EnterpriseColumnMeta;
    parent: string;
  }[] = [];
  columns.forEach((col, index) => {
    const key = columnKey(col, index);
    const children = (col as { children?: EnterpriseColumnsType<RecordType> })
      .children;
    if (Array.isArray(children) && children.length > 0) {
      out.push(...flattenLeafColumns(children, `${prefix}${key}/`));
    } else {
      out.push({
        key,
        title: col.title as ReactNode,
        meta: col,
        parent: prefix,
      });
    }
  });
  return out;
}

type StoredTablePrefs = {
  widths?: Record<string, number>;
  hidden?: string[];
  order?: string[];
  orderTree?: Record<string, string[]>;
  pinnedLeft?: string[];
  pinnedRight?: string[];
};

function storageScope(): string {
  try {
    const raw = sessionStorage.getItem("pms.session");
    if (raw) {
      const s = JSON.parse(raw) as {
        tenantId?: string;
        email?: string;
        portal?: string;
      };
      return `${s.tenantId ?? "no-tenant"}:${s.email ?? "anon"}:${s.portal ?? "buyer"}`;
    }
  } catch {
    /* storage unavailable */
  }
  return "anonymous";
}

function storageKey(tableId: string): string {
  return `procura:enterprise-table:v1:${storageScope()}:${tableId}`;
}

const UUID_SEGMENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Auto tableId from the route for list pages that do not pass one.
 * Detail routes (with a UUID segment) opt out: column prefs there
 * would otherwise multiply per record. */
function deriveRouteTableId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const segments = window.location.pathname.split("/").filter(Boolean);
  if (!segments.length || segments.some((s) => UUID_SEGMENT.test(s))) {
    return undefined;
  }
  return `route:${segments.join("-")}`;
}

function readPrefs(tableId: string | undefined): StoredTablePrefs {
  if (!tableId) return {};
  try {
    const raw = localStorage.getItem(storageKey(tableId));
    return raw ? (JSON.parse(raw) as StoredTablePrefs) : {};
  } catch {
    return {};
  }
}

export function EnterpriseTable<RecordType extends object>({
  emptyText,
  totalLabel,
  loading,
  dataSource,
  columns,
  size,
  className,
  onChange: callerOnChange,
  resizable = true,
  showColumnSettings,
  tableId,
  onColumnSearch,
  toolbarExtra,
  appearance: appearanceOverride,
  ...props
}: Omit<TableProps<RecordType>, "columns"> & {
  columns?: EnterpriseColumnsType<RecordType>;
  /** Drag column borders to resize (default true). Per-column opt-out via
   * `resizable: false` in the column meta. */
  resizable?: boolean;
  /** "Columns" show/hide menu. Defaults to on inside `.ws-list--fill`
   * list pages, off elsewhere; pass explicitly to override. */
  showColumnSettings?: boolean;
  /** Enables localStorage persistence of widths + hidden columns. */
  tableId?: string;
  /** Called with `{ [searchKey]: value }` for non-empty per-column search
   * boxes (columns opt in with `searchKey`). Map these to API params in
   * the page and refetch — the table itself never calls the API. */
  onColumnSearch?: (filters: Record<string, string>) => void;
  /** Extra controls rendered in the toolbar row, right after the
   * Columns settings button (also forces the toolbar to show). */
  toolbarExtra?: ReactNode;
  emptyText?: string;
  totalLabel?: string;
  /** Per-table appearance override merged over the user's saved
   * table appearance (see theme/tableAppearance). */
  appearance?: Partial<TableAppearance>;
}) {
  const { t } = useI18n();
  const reactInstanceId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const routeTableId = deriveRouteTableId();
  const resolvedTableId =
    tableId ??
    (routeTableId ? `${routeTableId}:${reactInstanceId}` : undefined);
  const tablePaginationPrefs = useAppSelector(
    (state) => state.preferences.tablePagination,
  );
  const savedAppearance = useAppSelector(
    (state) => state.preferences.tableAppearance,
  );
  const themeMode = useAppSelector((state) => state.preferences.themeMode);
  const resolvedAppearance = useMemo(() => {
    const dark =
      themeMode === "dark" ||
      (themeMode === "auto" &&
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    return resolveTableAppearance(
      mergeAppearance(savedAppearance, appearanceOverride),
      { dark },
    );
  }, [savedAppearance, appearanceOverride, themeMode]);
  const appearance = resolvedAppearance.appearance;
  const pagination =
    props.pagination === false
      ? false
      : {
          pageSize: tablePaginationPrefs.pageSize,
          showSizeChanger: tablePaginationPrefs.showSizeChanger,
          showQuickJumper: tablePaginationPrefs.showQuickJumper,
          pageSizeOptions: TABLE_PAGE_SIZE_OPTIONS,
          size: tablePaginationPrefs.compact ? ("small" as const) : undefined,
          align: tablePaginationPrefs.align,
          showTotal: tablePaginationPrefs.showTotal
            ? (total: number, range: [number, number]) =>
                `${range[0]}–${range[1]} / ${total} ${
                  totalLabel ?? t("common.records")
                }`
            : undefined,
          ...(typeof props.pagination === "object" ? props.pagination : {}),
        };

  const initialPrefs = useMemo(
    () => readPrefs(resolvedTableId),
    [resolvedTableId],
  );
  const [widths, setWidths] = useState<Record<string, number>>(
    initialPrefs.widths ?? {},
  );
  const [hiddenKeys, setHiddenKeys] = useState<string[]>(
    initialPrefs.hidden ?? [],
  );
  const [searchValues, setSearchValues] = useState<Record<string, string>>({});
  const [orderKeys, setOrderKeys] = useState<string[]>(
    initialPrefs.order ?? [],
  );
  const [pinnedLeft, setPinnedLeft] = useState<string[]>(
    initialPrefs.pinnedLeft ?? [],
  );
  const [pinnedRight, setPinnedRight] = useState<string[]>(
    initialPrefs.pinnedRight ?? [],
  );
  const dragKeyRef = useRef<string | null>(null);
  const [orderTree, setOrderTree] = useState<Record<string, string[]> | null>(
    initialPrefs.orderTree ?? null,
  );
  const moveColumnRef = useRef<(dragKey: string, targetKey: string) => void>(
    () => {},
  );
  const [settingsEnabled, setSettingsEnabled] = useState<boolean>(
    showColumnSettings ?? false,
  );

  const wrapRef = useRef<HTMLDivElement>(null);

  // Persist prefs when a tableId is given (debounced: width drags and
  // reorders would otherwise write on every state tick).
  useEffect(() => {
    if (!resolvedTableId) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          storageKey(resolvedTableId),
          JSON.stringify({
            widths,
            hidden: hiddenKeys,
            order: orderKeys,
            orderTree: orderTree ?? undefined,
            pinnedLeft,
            pinnedRight,
          } satisfies StoredTablePrefs),
        );
      } catch {
        /* private mode */
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    resolvedTableId,
    widths,
    hiddenKeys,
    orderKeys,
    orderTree,
    pinnedLeft,
    pinnedRight,
  ]);

  // --- Backend sync for column prefs (cross-device) -------------------
  // Identity comes from the auth session; localStorage above remains
  // the instant cache. Backend values win on login when present.
  const { session } = useAuth();
  const { getUserPreference, putUserPreference } = useUserPreferencesApi();
  const identityKey = session
    ? `${session.tenantId}:${session.email}:${session.portal}`
    : null;
  const loadedIdentityRef = useRef<string | null>(null);
  const lastSyncedJsonRef = useRef<string>("");

  useEffect(() => {
    if (!resolvedTableId || !identityKey) return;
    const loadKey = `${identityKey}|${resolvedTableId}`;
    if (loadedIdentityRef.current === loadKey) return;
    loadedIdentityRef.current = loadKey;
    // Local cache for this identity first (instant), backend after.
    const local = readPrefs(resolvedTableId);
    setWidths(local.widths ?? {});
    setHiddenKeys(local.hidden ?? []);
    setOrderKeys(local.order ?? []);
    setOrderTree(local.orderTree ?? null);
    setPinnedLeft(local.pinnedLeft ?? []);
    setPinnedRight(local.pinnedRight ?? []);
    getUserPreference(`tableColumns:${resolvedTableId}`)
      .then((data) => {
        if (!data?.value) return;
        const remote = data.value as unknown as StoredTablePrefs;
        setWidths(remote.widths ?? {});
        setHiddenKeys(remote.hidden ?? []);
        setOrderKeys(remote.order ?? []);
        setOrderTree(remote.orderTree ?? null);
        setPinnedLeft(remote.pinnedLeft ?? []);
        setPinnedRight(remote.pinnedRight ?? []);
        try {
          localStorage.setItem(
            storageKey(resolvedTableId),
            JSON.stringify(remote),
          );
        } catch {
          /* ignore */
        }
        lastSyncedJsonRef.current = JSON.stringify(remote);
      })
      .catch(() => {
        /* offline: local cache already applied */
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identityKey, resolvedTableId]);

  useEffect(() => {
    if (!resolvedTableId || !identityKey) return;
    if (loadedIdentityRef.current !== `${identityKey}|${resolvedTableId}`)
      return;
    const payload: StoredTablePrefs = {
      widths,
      hidden: hiddenKeys,
      order: orderKeys,
      orderTree: orderTree ?? undefined,
      pinnedLeft,
      pinnedRight,
    };
    const json = JSON.stringify(payload);
    if (json === lastSyncedJsonRef.current) return;
    const timer = window.setTimeout(() => {
      lastSyncedJsonRef.current = json;
      void putUserPreference(
        `tableColumns:${resolvedTableId}`,
        payload as unknown as Record<string, unknown>,
      ).catch(() => {
        lastSyncedJsonRef.current = "";
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    resolvedTableId,
    identityKey,
    widths,
    hiddenKeys,
    orderKeys,
    orderTree,
    pinnedLeft,
    pinnedRight,
    putUserPreference,
  ]);

  // Column-settings menu defaults to on for fill-mode list pages and
  // for any table with a resolvable tableId (explicit or route-derived),
  // so column personalization is available wherever prefs persist.
  useEffect(() => {
    if (showColumnSettings != null) {
      setSettingsEnabled(showColumnSettings);
      return;
    }
    setSettingsEnabled(
      Boolean(resolvedTableId) ||
        Boolean(wrapRef.current?.closest(".ws-list--fill")),
    );
  }, [showColumnSettings, resolvedTableId]);

  const leafColumns = useMemo(
    () => (columns ? flattenLeafColumns(columns) : []),
    [columns],
  );
  const searchableColumns = leafColumns.filter((c) => c.meta.searchKey);
  const toolbarVisible =
    (settingsEnabled && leafColumns.length > 0) ||
    (searchableColumns.length > 0 && onColumnSearch != null) ||
    toolbarExtra != null;

  // --- Row selection summary -------------------------------------------
  // Controlled when the caller owns selectedRowKeys; otherwise the table
  // tracks selection internally so the summary bar works out of the box.
  const rowSelection = props.rowSelection;
  const selectionControlled = rowSelection?.selectedRowKeys !== undefined;
  const [internalSelectedKeys, setInternalSelectedKeys] = useState<Key[]>([]);
  const selectedCount = rowSelection
    ? selectionControlled
      ? (rowSelection.selectedRowKeys?.length ?? 0)
      : internalSelectedKeys.length
    : 0;
  const mergedRowSelection =
    rowSelection && !selectionControlled
      ? {
          ...rowSelection,
          selectedRowKeys: internalSelectedKeys,
          onChange: (keys: Key[]) => {
            setInternalSelectedKeys(keys);
            rowSelection.onChange?.(
              keys as never,
              [] as never,
              { type: "all" } as never,
            );
          },
        }
      : rowSelection;
  const clearSelection = () => {
    if (!selectionControlled) setInternalSelectedKeys([]);
    rowSelection?.onChange?.(
      [] as never,
      [] as never,
      { type: "all" } as never,
    );
  };

  // --- Fill-mode body height -------------------------------------------
  // Inside a `.ws-list--fill` page the card is pinned to the remaining
  // viewport height, so the table body must scroll internally instead of
  // growing the page. Measure the wrapper and hand antd the exact
  // scroll.y (wrapper = toolbar + header + body + pagination). Outside
  // fill pages (detail cards, inline tables) behaviour is unchanged.
  //
  // IMPORTANT: `loading` must be a dependency. While the initial load is
  // pending this component returns the skeleton instead of the table, so
  // the wrapper does not exist yet and the effect bails out. Without
  // re-running when loading flips to false, bodyY stays undefined
  // forever: antd renders no `.ant-table-body` scroll region at all and
  // the full table height spills over the pagination with no internal
  // scrolling ("table doesn't scroll" bug).
  const [bodyY, setBodyY] = useState<number | undefined>(undefined);
  const explicitY = props.scroll?.y;
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || explicitY != null || !el.closest(".ws-list--fill")) return;
    const marginOf = (
      node: Element | null,
      prop: "marginTop" | "marginBottom",
    ) => {
      if (!node) return 0;
      const value = parseFloat(getComputedStyle(node)[prop]);
      return Number.isFinite(value) ? value : 0;
    };
    const measure = () => {
      if (el.clientHeight === 0) return;
      const toolbarEl = el.querySelector(".enterprise-table__toolbar");
      const selectionEl = el.querySelector(".enterprise-table__selection-bar");
      const toolbarHeight =
        (toolbarEl
          ? toolbarEl.clientHeight + marginOf(toolbarEl, "marginBottom")
          : 0) +
        (selectionEl
          ? selectionEl.clientHeight + marginOf(selectionEl, "marginBottom")
          : 0);
      const headerHeight =
        el.querySelector(".ant-table-header")?.clientHeight ??
        el.querySelector(".ant-table-thead")?.clientHeight ??
        40;
      const pager = el.querySelector(".ant-pagination");
      const pagerHeight = pager
        ? pager.clientHeight +
          marginOf(pager, "marginTop") +
          marginOf(pager, "marginBottom")
        : 0;
      const next = Math.max(
        120,
        el.clientHeight - toolbarHeight - headerHeight - pagerHeight,
      );
      setBodyY((prev) =>
        prev != null && Math.abs(prev - next) < 2 ? prev : next,
      );
    };
    measure();
    // Coalesce bursts (window drags, sidebar resize) into one measure per
    // frame instead of measuring on every ResizeObserver tick. Observe the
    // toolbar/pager/header too: their heights can change (toolbar wraps,
    // pager appears with data, header wraps) without the wrapper resizing.
    let rafId = 0;
    const schedule = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measure();
      });
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    for (const selector of [
      ".enterprise-table__toolbar",
      ".enterprise-table__selection-bar",
      ".ant-table-header",
      ".ant-pagination",
    ]) {
      const node = el.querySelector(selector);
      if (node) observer.observe(node);
    }
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
    // `loading` re-runs the effect after the skeleton swaps to the real
    // table (see comment above); hasRows covers data arriving without a
    // loading toggle; pagerVisible covers pagination appearing/disappearing
    // (e.g. master DataTable only paginates when rows exceed one page).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    explicitY,
    toolbarVisible,
    selectedCount > 0,
    loading,
    Boolean(dataSource?.length),
    pagination !== false,
  ]);

  // --- Reset body scroll on page change ----------------------------------
  // Changing page index / page size must restart at the first row: antd
  // keeps the body scroll container mounted across data swaps, so its
  // scrollTop would otherwise leak into the next page. Works for both
  // controlled pagination (parent-driven `current`/`pageSize`) and antd's
  // internal pagination (via the wrapped onChange below).
  const lastPageSigRef = useRef<string | null>(null);
  const resetBodyScroll = () => {
    window.requestAnimationFrame(() => {
      const body =
        wrapRef.current?.querySelector<HTMLElement>(".ant-table-body") ??
        wrapRef.current?.querySelector<HTMLElement>(
          ".ant-table-container > .ant-table-content",
        );
      if (body) body.scrollTop = 0;
    });
  };
  const controlledPageSig =
    pagination &&
    typeof pagination === "object" &&
    (pagination.current != null || pagination.pageSize != null)
      ? `${pagination.current ?? ""}/${pagination.pageSize ?? ""}`
      : null;
  useEffect(() => {
    if (controlledPageSig == null) return;
    if (
      lastPageSigRef.current != null &&
      lastPageSigRef.current !== controlledPageSig
    ) {
      resetBodyScroll();
    }
    lastPageSigRef.current = controlledPageSig;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlledPageSig]);
  const handleTableChange: NonNullable<TableProps<RecordType>["onChange"]> = (
    pag,
    filters,
    sorter,
    extra,
  ) => {
    const sig = `${pag.current ?? ""}/${pag.pageSize ?? ""}`;
    if (lastPageSigRef.current !== sig) {
      lastPageSigRef.current = sig;
      resetBodyScroll();
    }
    callerOnChange?.(pag, filters, sorter, extra);
  };

  // --- Column resize ----------------------------------------------------
  // Stable cell component closing over setWidths; the column identity
  // arrives via `data-enterprise-col-key` (injected by onHeaderCell).
  const ResizeHeaderCell = useMemo(
    () =>
      function EnterpriseResizeHeaderCell(
        props: React.HTMLAttributes<HTMLTableCellElement> & {
          children?: ReactNode;
        },
      ) {
        const { children, ...rest } = props;
        return (
          <th {...rest}>
            {children}
            {resizable ? (
              <span
                className="enterprise-table__resize-handle"
                aria-hidden="true"
                onPointerDown={(event) => {
                  const th = event.currentTarget.closest("th");
                  const key = th?.dataset.enterpriseColKey;
                  if (!th || !key) return;
                  event.preventDefault();
                  event.stopPropagation();
                  const startX = event.clientX;
                  const startWidth = th.clientWidth;
                  // DOM-direct resize during the drag (header <th> plus the
                  // matching <col> in every split table antd renders), so
                  // pointermove never re-renders the whole table; React
                  // state is committed once on release.
                  const wrap = th.closest(".enterprise-table");
                  const thIndex = th.parentElement
                    ? Array.from(th.parentElement.children).indexOf(th)
                    : -1;
                  const cols =
                    wrap && thIndex >= 0
                      ? Array.from(wrap.querySelectorAll("table"))
                          .map(
                            (t) =>
                              t.querySelectorAll(":scope > colgroup > col")[
                                thIndex
                              ],
                          )
                          .filter((c): c is Element => c != null)
                      : [];
                  let lastWidth = startWidth;
                  document.body.style.cursor = "col-resize";
                  document.body.style.userSelect = "none";
                  const onMove = (ev: PointerEvent) => {
                    lastWidth = Math.max(
                      40,
                      Math.round(startWidth + ev.clientX - startX),
                    );
                    th.style.width = `${lastWidth}px`;
                    for (const col of cols) {
                      (col as HTMLElement).style.width = `${lastWidth}px`;
                    }
                  };
                  const onUp = () => {
                    window.removeEventListener("pointermove", onMove);
                    document.body.style.cursor = "";
                    document.body.style.userSelect = "";
                    setWidths((prev) =>
                      prev[key] === lastWidth
                        ? prev
                        : { ...prev, [key]: lastWidth },
                    );
                  };
                  window.addEventListener("pointermove", onMove, {
                    passive: true,
                  });
                  window.addEventListener("pointerup", onUp, { once: true });
                  window.addEventListener("pointercancel", onUp, {
                    once: true,
                  });
                }}
              />
            ) : null}
          </th>
        );
      },
    [resizable],
  );

  const requiredKeys = useMemo(
    () => new Set(leafColumns.filter((c) => c.meta.required).map((c) => c.key)),
    [leafColumns],
  );

  const effectiveColumns = useMemo(() => {
    if (!columns) return columns;
    const hidden = new Set(hiddenKeys.filter((k) => !requiredKeys.has(k)));
    const orderIndex = new Map(orderKeys.map((k, i) => [k, i]));
    const pinLeft = new Set(pinnedLeft);
    const pinRight = new Set(pinnedRight);
    const apply = (
      cols: EnterpriseColumnsType<RecordType>,
      parentKey = "",
    ): EnterpriseColumnsType<RecordType> => {
      const out: EnterpriseColumn<RecordType>[] = [];
      cols.forEach((col, index) => {
        const key = columnKey(col, index);
        const children = (
          col as { children?: EnterpriseColumnsType<RecordType> }
        ).children;
        if (Array.isArray(children) && children.length > 0) {
          const applied = apply(children, `${parentKey}${key}/`);
          if (applied.length > 0) out.push({ ...col, children: applied });
          return;
        }
        if (hidden.has(key)) return;
        const next: EnterpriseColumn<RecordType> = { ...col };
        if (col.pinnable !== false) {
          if (pinLeft.has(key)) next.fixed = "left";
          else if (pinRight.has(key)) next.fixed = "right";
        }
        if (resizable && col.resizable !== false && widths[key] != null) {
          next.width = widths[key];
        }
        if (resizable && col.resizable !== false) {
          const original = col.onHeaderCell;
          const reorderable = col.reorderable !== false;
          next.onHeaderCell = (column, recordIndex) => ({
            ...(typeof original === "function"
              ? original(column, recordIndex)
              : undefined),
            "data-enterprise-col-key": key,
            ...(reorderable
              ? {
                  draggable: true,
                  onDragStart: (e: React.DragEvent) => {
                    dragKeyRef.current = key;
                    e.dataTransfer.effectAllowed = "move";
                  },
                  onDragOver: (e: React.DragEvent) => e.preventDefault(),
                  onDrop: (e: React.DragEvent) => {
                    e.preventDefault();
                    const dk = dragKeyRef.current;
                    dragKeyRef.current = null;
                    if (dk && dk !== key) moveColumnRef.current(dk, key);
                  },
                  onDragEnd: () => {
                    dragKeyRef.current = null;
                  },
                }
              : {}),
          });
        }
        // Uniform empty-cell representation across all tables.
        const originalRender = col.render as
          | ((value: unknown, record: RecordType, index: number) => ReactNode)
          | undefined;
        next.render = ((value: unknown, record: RecordType, index: number) => {
          const rendered = originalRender
            ? originalRender(value, record, index)
            : value;
          return rendered == null || rendered === "" ? "—" : rendered;
        }) as typeof col.render;
        out.push(next);
      });
      const treeOrder = orderTree?.[parentKey];
      if (treeOrder?.length) {
        const treeIndex = new Map(treeOrder.map((k, i) => [k, i]));
        return out
          .map((col, idx) => ({ col, idx }))
          .sort((a, b) => {
            const ia =
              treeIndex.get(columnKey(a.col, a.idx)) ?? Number.MAX_SAFE_INTEGER;
            const ib =
              treeIndex.get(columnKey(b.col, b.idx)) ?? Number.MAX_SAFE_INTEGER;
            return ia === ib ? a.idx - b.idx : ia - ib;
          })
          .map(({ col }) => col);
      }
      if (orderKeys.length > 0) {
        return out
          .map((col, idx) => ({ col, idx }))
          .sort((a, b) => {
            const ia =
              orderIndex.get(columnKey(a.col, a.idx)) ??
              Number.MAX_SAFE_INTEGER;
            const ib =
              orderIndex.get(columnKey(b.col, b.idx)) ??
              Number.MAX_SAFE_INTEGER;
            return ia === ib ? a.idx - b.idx : ia - ib;
          })
          .map(({ col }) => col);
      }
      return out;
    };
    return apply(columns);
    // hiddenKeys/widths/order/pins intentionally drive recomputation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    columns,
    hiddenKeys,
    widths,
    resizable,
    orderKeys,
    orderTree,
    pinnedLeft,
    pinnedRight,
    requiredKeys,
  ]);

  // Columns marked defaultVisible:false start hidden (once columns known
  // and no persisted choice exists yet).
  useEffect(() => {
    if (!columns || initialPrefs.hidden) return;
    const initiallyHidden = leafColumns
      .filter((c) => c.meta.defaultVisible === false)
      .map((c) => c.key);
    if (initiallyHidden.length > 0) {
      setHiddenKeys((prev) => (prev.length > 0 ? prev : initiallyHidden));
    }
    // Runs when the column set first arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns]);

  const submitColumnSearch = () => {
    if (!onColumnSearch) return;
    const filters: Record<string, string> = {};
    for (const [key, value] of Object.entries(searchValues)) {
      const trimmed = value.trim();
      if (trimmed) filters[key] = trimmed;
    }
    onColumnSearch(filters);
  };

  const toggleColumn = (key: string, visible: boolean) => {
    setHiddenKeys((prev) =>
      visible ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const resetColumns = () => {
    setHiddenKeys([]);
    setWidths({});
    setOrderKeys([]);
    setOrderTree(null);
    setPinnedLeft([]);
    setPinnedRight([]);
    if (resolvedTableId) {
      try {
        localStorage.removeItem(storageKey(resolvedTableId));
      } catch {
        /* ignore */
      }
    }
  };

  const resetWidths = () => setWidths({});
  const resetOrder = () => {
    setOrderKeys([]);
    setOrderTree(null);
  };

  const moveColumn = (dragKey: string, targetKey: string) => {
    if (dragKey === targetKey) return;
    const byKey = new Map(leafColumns.map((c) => [c.key, c]));
    const dragCol = byKey.get(dragKey);
    const targetCol = byKey.get(targetKey);
    if (!dragCol || !targetCol) return;
    const sortedSiblings = (parent: string): string[] => {
      const base = leafColumns
        .filter((c) => c.parent === parent)
        .map((c) => c.key);
      const treeList = orderTree?.[parent];
      const flatIndex = new Map(orderKeys.map((k, i) => [k, i]));
      return [...base].sort((a, b) => {
        const ia =
          treeList?.indexOf(a) ?? flatIndex.get(a) ?? Number.MAX_SAFE_INTEGER;
        const ib =
          treeList?.indexOf(b) ?? flatIndex.get(b) ?? Number.MAX_SAFE_INTEGER;
        return ia === ib ? base.indexOf(a) - base.indexOf(b) : ia - ib;
      });
    };
    const dragList = sortedSiblings(dragCol.parent).filter(
      (k) => k !== dragKey,
    );
    const targetList =
      dragCol.parent === targetCol.parent
        ? dragList
        : [...sortedSiblings(targetCol.parent)];
    const insertAt = targetList.indexOf(targetKey);
    targetList.splice(insertAt < 0 ? targetList.length : insertAt, 0, dragKey);
    setOrderTree((prev) => ({
      ...(prev ?? {}),
      [dragCol.parent]: dragList,
      [targetCol.parent]: targetList,
    }));
  };
  moveColumnRef.current = moveColumn;

  const togglePin = (key: string, side: "left" | "right" | null) => {
    setPinnedLeft((prev) => {
      const without = prev.filter((k) => k !== key);
      return side === "left" ? [...without, key] : without;
    });
    setPinnedRight((prev) => {
      const without = prev.filter((k) => k !== key);
      return side === "right" ? [...without, key] : without;
    });
  };

  // Initial load (no rows yet): render a table-shaped skeleton scaled to
  // this table's columns/row height instead of an antd spinner floating
  // over a collapsed empty table. Refetches with existing rows keep the
  // spinner overlay so current data stays visible.
  const isInitialLoading = Boolean(loading) && !(dataSource?.length ?? 0);
  if (isInitialLoading) {
    const pageSize =
      pagination && typeof pagination === "object"
        ? pagination.pageSize
        : undefined;
    const rows = Math.min(
      10,
      Math.max(4, pageSize ?? (size === "small" ? 6 : 8)),
    );
    return (
      <LoadingSkeleton
        variant="table"
        tableRows={rows}
        tableColumns={countColumns(columns)}
        size={size === "small" ? "small" : "middle"}
        showPagination={pagination !== false}
      />
    );
  }

  const displayClasses = [
    appearance.zebra ? "enterprise-table--zebra" : "",
    appearance.horizontalDividers ? "" : "enterprise-table--no-h-div",
    appearance.verticalDividers ? "" : "enterprise-table--no-v-div",
    appearance.cellEllipsis && !appearance.cellWrap
      ? "enterprise-table--ellipsis"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={wrapRef}
      style={resolvedAppearance.cssVars as React.CSSProperties}
      className={
        className
          ? `enterprise-table ${className} ${displayClasses}`
          : `enterprise-table ${displayClasses}`
      }
    >
      {selectedCount > 0 ? (
        <div className="enterprise-table__selection-bar">
          <span>
            {selectedCount} {t("common.selected")}
          </span>
          <Button size="small" type="link" onClick={clearSelection}>
            {t("common.clearSelection")}
          </Button>
        </div>
      ) : null}
      {toolbarVisible ? (
        <div className="enterprise-table__toolbar">
          {onColumnSearch && searchableColumns.length > 0 ? (
            <Space wrap size={8}>
              {searchableColumns.map((col) => (
                <Input
                  key={col.key}
                  size="small"
                  allowClear
                  className="enterprise-table__search-input"
                  prefix={<SearchOutlined />}
                  placeholder={
                    col.meta.searchPlaceholder ??
                    (typeof col.title === "string" ? col.title : col.key)
                  }
                  value={searchValues[col.meta.searchKey ?? col.key] ?? ""}
                  onChange={(e) =>
                    setSearchValues((prev) => ({
                      ...prev,
                      [col.meta.searchKey ?? col.key]: e.target.value,
                    }))
                  }
                  onPressEnter={submitColumnSearch}
                />
              ))}
              <Button
                size="small"
                type="primary"
                icon={<SearchOutlined />}
                onClick={submitColumnSearch}
              >
                {t("common.search")}
              </Button>
            </Space>
          ) : null}
          {settingsEnabled && leafColumns.length > 0 ? (
            <Popover
              trigger="click"
              placement="bottomRight"
              title={t("common.columns")}
              content={
                <div className="enterprise-table__column-menu">
                  {leafColumns.map((col) => {
                    const required = Boolean(col.meta.required);
                    const canHide = !required && col.meta.hideable !== false;
                    const pinnedLeftActive = pinnedLeft.includes(col.key);
                    const pinnedRightActive = pinnedRight.includes(col.key);
                    return (
                      <div
                        key={col.key}
                        className="enterprise-table__column-row"
                        draggable={col.meta.reorderable !== false}
                        onDragStart={(e) => {
                          dragKeyRef.current = col.key;
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const dk = dragKeyRef.current;
                          dragKeyRef.current = null;
                          if (dk) moveColumn(dk, col.key);
                        }}
                        onDragEnd={() => {
                          dragKeyRef.current = null;
                        }}
                      >
                        <HolderOutlined
                          className="enterprise-table__drag-handle"
                          aria-hidden="true"
                        />
                        <Checkbox
                          checked={!hiddenKeys.includes(col.key)}
                          disabled={!canHide}
                          onChange={(e) =>
                            toggleColumn(col.key, e.target.checked)
                          }
                        >
                          {typeof col.title === "string" ||
                          typeof col.title === "number"
                            ? col.title
                            : col.key}
                        </Checkbox>
                        {col.meta.pinnable !== false ? (
                          <>
                            <Button
                              size="small"
                              type={pinnedLeftActive ? "primary" : "text"}
                              icon={<ArrowLeftOutlined />}
                              aria-label={t("table.pinLeft")}
                              title={t("table.pinLeft")}
                              onClick={() =>
                                togglePin(
                                  col.key,
                                  pinnedLeftActive ? null : "left",
                                )
                              }
                            />
                            <Button
                              size="small"
                              type={pinnedRightActive ? "primary" : "text"}
                              icon={<ArrowRightOutlined />}
                              aria-label={t("table.pinRight")}
                              title={t("table.pinRight")}
                              onClick={() =>
                                togglePin(
                                  col.key,
                                  pinnedRightActive ? null : "right",
                                )
                              }
                            />
                          </>
                        ) : null}
                        {widths[col.key] != null ? (
                          <Button
                            size="small"
                            type="text"
                            icon={<UndoOutlined />}
                            aria-label={t("table.resetWidth")}
                            title={t("table.resetWidth")}
                            onClick={() =>
                              setWidths((prev) => {
                                const next = { ...prev };
                                delete next[col.key];
                                return next;
                              })
                            }
                          />
                        ) : null}
                      </div>
                    );
                  })}
                  <Space wrap size={4} style={{ marginTop: 8 }}>
                    <Button type="link" size="small" onClick={resetWidths}>
                      {t("table.resetWidths")}
                    </Button>
                    <Button type="link" size="small" onClick={resetOrder}>
                      {t("table.resetOrder")}
                    </Button>
                    <Button
                      type="link"
                      size="small"
                      className="enterprise-table__column-reset"
                      onClick={resetColumns}
                    >
                      {t("table.restoreDefaults")}
                    </Button>
                  </Space>
                </div>
              }
            >
              <Button
                size="small"
                className="enterprise-table__settings-btn"
                icon={<SettingOutlined />}
                aria-label={t("common.columns")}
              >
                {t("common.columns")}
              </Button>
            </Popover>
          ) : null}
          {toolbarExtra}
        </div>
      ) : null}
      <Table<RecordType>
        size={size ?? resolvedAppearance.densitySize}
        {...props}
        sticky={appearance.stickyHeader ? (props.sticky ?? true) : props.sticky}
        bordered={
          appearance.outerBorder ? (props.bordered ?? true) : props.bordered
        }
        onChange={handleTableChange}
        loading={loading}
        dataSource={dataSource}
        rowSelection={mergedRowSelection}
        columns={effectiveColumns}
        components={
          resizable ? { header: { cell: ResizeHeaderCell } } : props.components
        }
        locale={{
          emptyText: <Empty description={emptyText ?? t("common.empty")} />,
          ...props.locale,
        }}
        scroll={{
          x: "max-content",
          y: props.virtual ? (bodyY ?? 480) : bodyY,
          ...props.scroll,
        }}
        pagination={pagination}
      />
    </div>
  );
}
