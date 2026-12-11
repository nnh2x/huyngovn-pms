import { useEffect, useMemo, useRef, useState, type Key, type ReactNode } from 'react';
import { Button, Checkbox, Empty, Input, Popover, Space, Table } from 'antd';
import { SearchOutlined, SettingOutlined } from '@ant-design/icons';
import type { TableProps } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { LoadingSkeleton } from './LoadingSkeleton';

type AntdColumn<RecordType extends object> = NonNullable<
  TableProps<RecordType>['columns']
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
};

export type EnterpriseColumn<RecordType extends object> = AntdColumn<RecordType> &
  EnterpriseColumnMeta;

export type EnterpriseColumnsType<RecordType extends object> =
  EnterpriseColumn<RecordType>[];

function countColumns<RecordType extends object>(
  columns: EnterpriseColumnsType<RecordType> | undefined,
): number {
  if (!columns?.length) return 5;
  return columns.reduce<number>((sum, col) => {
    const children = (col as { children?: unknown[] }).children;
    return sum + (Array.isArray(children) ? countColumns(children as never) : 1);
  }, 0);
}

function columnKey<RecordType extends object>(
  col: EnterpriseColumn<RecordType>,
  fallback: number,
): string {
  if (col.key != null) return String(col.key);
  const dataIndex = (col as { dataIndex?: unknown }).dataIndex;
  if (Array.isArray(dataIndex)) return dataIndex.join('.');
  return dataIndex != null ? String(dataIndex) : `col-${fallback}`;
}

function flattenLeafColumns<RecordType extends object>(
  columns: EnterpriseColumnsType<RecordType>,
  prefix = '',
): { key: string; title: ReactNode; meta: EnterpriseColumnMeta }[] {
  const out: { key: string; title: ReactNode; meta: EnterpriseColumnMeta }[] = [];
  columns.forEach((col, index) => {
    const key = columnKey(col, index);
    const children = (col as { children?: EnterpriseColumnsType<RecordType> }).children;
    if (Array.isArray(children) && children.length > 0) {
      out.push(...flattenLeafColumns(children, `${prefix}${key}/`));
    } else {
      out.push({ key, title: col.title as ReactNode, meta: col });
    }
  });
  return out;
}

type StoredTablePrefs = { widths?: Record<string, number>; hidden?: string[] };

function readPrefs(tableId: string | undefined): StoredTablePrefs {
  if (!tableId) return {};
  try {
    const raw = localStorage.getItem(`procura:enterprise-table:${tableId}`);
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
  ...props
}: Omit<TableProps<RecordType>, 'columns'> & {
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
  emptyText?: string;
  totalLabel?: string;
}) {
  const { t } = useI18n();
  const pagination =
    props.pagination === false
      ? false
      : {
          pageSize: 20,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          showTotal: (total: number) =>
            `${total} ${totalLabel ?? t('common.records')}`,
          ...(typeof props.pagination === 'object' ? props.pagination : {}),
        };

  const initialPrefs = useMemo(() => readPrefs(tableId), [tableId]);
  const [widths, setWidths] = useState<Record<string, number>>(initialPrefs.widths ?? {});
  const [hiddenKeys, setHiddenKeys] = useState<string[]>(
    initialPrefs.hidden ?? [],
  );
  const [searchValues, setSearchValues] = useState<Record<string, string>>({});
  const [settingsEnabled, setSettingsEnabled] = useState<boolean>(
    showColumnSettings ?? false,
  );

  const wrapRef = useRef<HTMLDivElement>(null);

  // Persist prefs when a tableId is given.
  useEffect(() => {
    if (!tableId) return;
    try {
      localStorage.setItem(
        `procura:enterprise-table:${tableId}`,
        JSON.stringify({ widths, hidden: hiddenKeys } satisfies StoredTablePrefs),
      );
    } catch {
      /* private mode */
    }
  }, [tableId, widths, hiddenKeys]);

  // Column-settings menu defaults to on for fill-mode list pages.
  useEffect(() => {
    if (showColumnSettings != null) {
      setSettingsEnabled(showColumnSettings);
      return;
    }
    setSettingsEnabled(Boolean(wrapRef.current?.closest('.ws-list--fill')));
  }, [showColumnSettings]);

  const leafColumns = useMemo(
    () => (columns ? flattenLeafColumns(columns) : []),
    [columns],
  );
  const searchableColumns = leafColumns.filter((c) => c.meta.searchKey);
  const toolbarVisible =
    (settingsEnabled && leafColumns.length > 0) ||
    (searchableColumns.length > 0 && onColumnSearch != null);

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
            rowSelection.onChange?.(keys as never, [] as never, { type: 'all' } as never);
          },
        }
      : rowSelection;
  const clearSelection = () => {
    if (!selectionControlled) setInternalSelectedKeys([]);
    rowSelection?.onChange?.([] as never, [] as never, { type: 'all' } as never);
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
    if (!el || explicitY != null || !el.closest('.ws-list--fill')) return;
    const marginOf = (node: Element | null, prop: 'marginTop' | 'marginBottom') => {
      if (!node) return 0;
      const value = parseFloat(getComputedStyle(node)[prop]);
      return Number.isFinite(value) ? value : 0;
    };
    const measure = () => {
      if (el.clientHeight === 0) return;
      const toolbarEl = el.querySelector('.enterprise-table__toolbar');
      const selectionEl = el.querySelector('.enterprise-table__selection-bar');
      const toolbarHeight =
        (toolbarEl ? toolbarEl.clientHeight + marginOf(toolbarEl, 'marginBottom') : 0) +
        (selectionEl
          ? selectionEl.clientHeight + marginOf(selectionEl, 'marginBottom')
          : 0);
      const headerHeight =
        el.querySelector('.ant-table-header')?.clientHeight ??
        el.querySelector('.ant-table-thead')?.clientHeight ??
        40;
      const pager = el.querySelector('.ant-pagination');
      const pagerHeight = pager
        ? pager.clientHeight + marginOf(pager, 'marginTop') + marginOf(pager, 'marginBottom')
        : 0;
      const next = Math.max(
        120,
        el.clientHeight - toolbarHeight - headerHeight - pagerHeight,
      );
      setBodyY((prev) => (prev != null && Math.abs(prev - next) < 2 ? prev : next));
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
      '.enterprise-table__toolbar',
      '.enterprise-table__selection-bar',
      '.ant-table-header',
      '.ant-pagination',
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
  }, [explicitY, toolbarVisible, selectedCount > 0, loading, Boolean(dataSource?.length), pagination !== false]);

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
        wrapRef.current?.querySelector<HTMLElement>('.ant-table-body') ??
        wrapRef.current?.querySelector<HTMLElement>('.ant-table-container > .ant-table-content');
      if (body) body.scrollTop = 0;
    });
  };
  const controlledPageSig =
    pagination && typeof pagination === 'object' && (pagination.current != null || pagination.pageSize != null)
      ? `${pagination.current ?? ''}/${pagination.pageSize ?? ''}`
      : null;
  useEffect(() => {
    if (controlledPageSig == null) return;
    if (lastPageSigRef.current != null && lastPageSigRef.current !== controlledPageSig) {
      resetBodyScroll();
    }
    lastPageSigRef.current = controlledPageSig;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlledPageSig]);
  const handleTableChange: NonNullable<TableProps<RecordType>['onChange']> = (
    pag,
    filters,
    sorter,
    extra,
  ) => {
    const sig = `${pag.current ?? ''}/${pag.pageSize ?? ''}`;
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
        props: React.HTMLAttributes<HTMLTableCellElement> & { children?: ReactNode },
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
                  const th = event.currentTarget.closest('th');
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
                  const wrap = th.closest('.enterprise-table');
                  const thIndex = th.parentElement
                    ? Array.from(th.parentElement.children).indexOf(th)
                    : -1;
                  const cols =
                    wrap && thIndex >= 0
                      ? Array.from(wrap.querySelectorAll('table'))
                          .map(
                            (t) =>
                              t.querySelectorAll(':scope > colgroup > col')[
                                thIndex
                              ],
                          )
                          .filter((c): c is Element => c != null)
                      : [];
                  let lastWidth = startWidth;
                  document.body.style.cursor = 'col-resize';
                  document.body.style.userSelect = 'none';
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
                    window.removeEventListener('pointermove', onMove);
                    document.body.style.cursor = '';
                    document.body.style.userSelect = '';
                    setWidths((prev) =>
                      prev[key] === lastWidth
                        ? prev
                        : { ...prev, [key]: lastWidth },
                    );
                  };
                  window.addEventListener('pointermove', onMove, {
                    passive: true,
                  });
                  window.addEventListener('pointerup', onUp, { once: true });
                  window.addEventListener('pointercancel', onUp, {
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

  const effectiveColumns = useMemo(() => {
    if (!columns) return columns;
    const hidden = new Set(hiddenKeys);
    const apply = (
      cols: EnterpriseColumnsType<RecordType>,
    ): EnterpriseColumnsType<RecordType> => {
      const out: EnterpriseColumn<RecordType>[] = [];
      cols.forEach((col, index) => {
        const key = columnKey(col, index);
        const children = (col as { children?: EnterpriseColumnsType<RecordType> })
          .children;
        if (Array.isArray(children) && children.length > 0) {
          const applied = apply(children);
          if (applied.length > 0) out.push({ ...col, children: applied });
          return;
        }
        if (hidden.has(key)) return;
        const next: EnterpriseColumn<RecordType> = { ...col };
        if (resizable && col.resizable !== false && widths[key] != null) {
          next.width = widths[key];
        }
        if (resizable && col.resizable !== false) {
          const original = col.onHeaderCell;
          next.onHeaderCell = (column, recordIndex) => ({
            ...(typeof original === 'function'
              ? original(column, recordIndex)
              : undefined),
            'data-enterprise-col-key': key,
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
          return rendered == null || rendered === '' ? '—' : rendered;
        }) as typeof col.render;
        out.push(next);
      });
      return out;
    };
    return apply(columns);
    // hiddenKeys/widths intentionally drive recomputation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, hiddenKeys, widths, resizable]);

  // Columns marked defaultVisible:false start hidden (once columns known
  // and no persisted choice exists yet).
  useEffect(() => {
    if (!columns || initialPrefs.hidden) return;
    const initiallyHidden = leafColumns
      .filter((c) => c.meta.defaultVisible === false)
      .map((c) => c.key);
    if (initiallyHidden.length > 0) {
      setHiddenKeys((prev) =>
        prev.length > 0 ? prev : initiallyHidden,
      );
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
    if (tableId) {
      try {
        localStorage.removeItem(`procura:enterprise-table:${tableId}`);
      } catch {
        /* ignore */
      }
    }
  };

  // Initial load (no rows yet): render a table-shaped skeleton scaled to
  // this table's columns/row height instead of an antd spinner floating
  // over a collapsed empty table. Refetches with existing rows keep the
  // spinner overlay so current data stays visible.
  const isInitialLoading = Boolean(loading) && !(dataSource?.length ?? 0);
  if (isInitialLoading) {
    const pageSize =
      pagination && typeof pagination === 'object' ? pagination.pageSize : undefined;
    const rows = Math.min(10, Math.max(4, pageSize ?? (size === 'small' ? 6 : 8)));
    return (
      <LoadingSkeleton
        variant="table"
        tableRows={rows}
        tableColumns={countColumns(columns)}
        size={size === 'small' ? 'small' : 'middle'}
        showPagination={pagination !== false}
      />
    );
  }

  return (
    <div ref={wrapRef} className={className ? `enterprise-table ${className}` : 'enterprise-table'}>
      {selectedCount > 0 ? (
        <div className="enterprise-table__selection-bar">
          <span>
            {selectedCount} {t('common.selected')}
          </span>
          <Button size="small" type="link" onClick={clearSelection}>
            {t('common.clearSelection')}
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
                    (typeof col.title === 'string' ? col.title : col.key)
                  }
                  value={searchValues[col.meta.searchKey ?? col.key] ?? ''}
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
                {t('common.search')}
              </Button>
            </Space>
          ) : null}
          {settingsEnabled && leafColumns.length > 0 ? (
            <Popover
              trigger="click"
              placement="bottomRight"
              title={t('common.columns')}
              content={
                <div className="enterprise-table__column-menu">
                  {leafColumns.map((col) => (
                    <Checkbox
                      key={col.key}
                      checked={!hiddenKeys.includes(col.key)}
                      onChange={(e) => toggleColumn(col.key, e.target.checked)}
                    >
                      {typeof col.title === 'string' || typeof col.title === 'number'
                        ? col.title
                        : col.key}
                    </Checkbox>
                  ))}
                  <Button
                    type="link"
                    size="small"
                    className="enterprise-table__column-reset"
                    onClick={resetColumns}
                  >
                    {t('common.reset')}
                  </Button>
                </div>
              }
            >
              <Button
                size="small"
                className="enterprise-table__settings-btn"
                icon={<SettingOutlined />}
                aria-label={t('common.columns')}
              >
                {t('common.columns')}
              </Button>
            </Popover>
          ) : null}
        </div>
      ) : null}
      <Table<RecordType>
        size={size ?? 'middle'}
        {...props}
        onChange={handleTableChange}
        loading={loading}
        dataSource={dataSource}
        rowSelection={mergedRowSelection}
        columns={effectiveColumns}
        components={
          resizable ? { header: { cell: ResizeHeaderCell } } : props.components
        }
        locale={{
          emptyText: <Empty description={emptyText ?? t('common.empty')} />,
          ...props.locale,
        }}
        scroll={{ x: 'max-content', y: bodyY, ...props.scroll }}
        pagination={pagination}
      />
    </div>
  );
}
