import type { CSSProperties, ReactNode } from "react";
import { useI18n } from "../../i18n/LocaleProvider";
import "./loading-skeleton.css";

/**
 * Per-screen loading skeleton.
 *
 * One generic `<Skeleton paragraph>` for every screen caused layout shift:
 * a detail page, a 4-KPI dashboard and a paginated list all rendered the
 * same grey paragraph block. Instead each variant mirrors the real layout
 * of its screen (header, summary chips / stat cards, filters, table rows
 * scaled to the column count, description grid, form fields…) so content
 * replaces the skeleton in place instead of jumping.
 *
 * Variants:
 * - `page`      full-page fallback (header + filterable table), route Suspense
 * - `list`      ListWorkspace screens (header, chips, filters, table, pager)
 * - `detail`    DetailWorkspace screens (back, header, summary grid, lines)
 * - `form`      FormWorkspace screens (header, field grid, actions)
 * - `dashboard` PageHeader + tabs + stat cards + panels (tune via props)
 * - `table`     table body only — used inside cards / EnterpriseTable
 * - `panel`     card with title + table — tab panels & inline sections
 * - `login`     login hero + card proportions
 */
export type LoadingSkeletonVariant =
  | "page"
  | "list"
  | "detail"
  | "form"
  | "dashboard"
  | "table"
  | "panel"
  | "login";

export interface LoadingSkeletonProps {
  variant?: LoadingSkeletonVariant;
  /** @deprecated Use `tableRows` (kept for existing call sites). */
  rows?: number;
  tableRows?: number;
  tableColumns?: number;
  statCards?: number;
  /** Summary chips on list screens, description items on detail screens. */
  summaryItems?: number;
  formFields?: number;
  formColumns?: number;
  /** Filter controls rendered above the table (`list` / `page`). */
  filters?: number;
  /** Tab pills under the header (0 = none). */
  tabs?: number;
  /** Extra table cards below the main one (`detail`). */
  sections?: number;
  aside?: boolean;
  back?: boolean;
  showHeader?: boolean;
  showActions?: boolean;
  showPagination?: boolean;
  size?: "small" | "middle";
  className?: string;
}

const CELL_WIDTHS = ["46%", "68%", "34%", "56%", "40%", "62%", "30%", "50%"];

function Bar({
  w,
  className = "",
  delay = 0,
  style,
}: {
  /** Inline width; omit to let the modifier class (or block fill) size the bar. */
  w?: string;
  className?: string;
  delay?: number;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden
      className={`skel__bar ${className}`}
      style={{
        ...(w ? { width: w } : null),
        animationDelay: `${(delay % 5) * 70}ms`,
        ...style,
      }}
    />
  );
}

function range(n: number): number[] {
  return Array.from({ length: Math.max(0, n) }, (_, i) => i);
}

function HeaderBlock({ back, actions }: { back?: boolean; actions?: boolean }) {
  return (
    <>
      {back ? <Bar w="7.5rem" className="skel__bar--back" /> : null}
      <div className="skel__header">
        <div className="skel__header-main">
          <Bar w="22%" className="skel__bar--kicker" />
          <Bar w="44%" className="skel__bar--title" />
          <Bar w="64%" className="skel__bar--desc" />
          <Bar w="48%" className="skel__bar--desc" />
        </div>
        {actions ? <Bar className="skel__bar--action" /> : null}
      </div>
    </>
  );
}

export function TableSkeleton({
  rows = 8,
  columns = 5,
  size = "middle",
  pagination = false,
}: {
  rows?: number;
  columns?: number;
  size?: "small" | "middle";
  pagination?: boolean;
}) {
  return (
    <div className="skel__table-wrap">
      <div
        aria-hidden
        className={`skel__table skel__table--${size}`}
        style={{ minWidth: `${Math.max(1, columns) * 8.5}rem` }}
      >
        <div className="skel__tr skel__tr--head">
          {range(columns).map((c) => (
            <span className="skel__cell" key={c}>
              <Bar
                w={CELL_WIDTHS[c % CELL_WIDTHS.length]}
                className="skel__bar--th"
              />
            </span>
          ))}
        </div>
        {range(rows).map((r) => (
          <div className="skel__tr" key={r}>
            {range(columns).map((c) => (
              <span className="skel__cell" key={c}>
                <Bar
                  w={CELL_WIDTHS[(r * 2 + c * 3) % CELL_WIDTHS.length]}
                  delay={r}
                />
              </span>
            ))}
          </div>
        ))}
      </div>
      {pagination ? (
        <div className="skel__pager" aria-hidden>
          <Bar w="11rem" className="skel__bar--pager" />
          <span className="skel__pager-pages">
            <Bar className="skel__bar--page-btn" />
            <Bar className="skel__bar--page-btn" />
            <Bar className="skel__bar--page-btn" />
          </span>
        </div>
      ) : null}
    </div>
  );
}

function CardBlock({
  children,
  title = true,
  className = "",
}: {
  children: ReactNode;
  title?: boolean;
  className?: string;
}) {
  return (
    <div className={`skel__card ${className}`}>
      {title ? <Bar w="26%" className="skel__bar--card-title" /> : null}
      {children}
    </div>
  );
}

function StatsBlock({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div
      className="skel__stats"
      aria-hidden
      style={{ "--skel-stats": count } as CSSProperties}
    >
      {range(count).map((i) => (
        <div className="skel__stat" key={i}>
          <Bar w="58%" className="skel__bar--stat-label" delay={i} />
          <Bar w="42%" className="skel__bar--stat-value" delay={i} />
          <Bar w="72%" className="skel__bar--stat-hint" delay={i} />
        </div>
      ))}
    </div>
  );
}

function TabsBlock({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div className="skel__tabs" aria-hidden>
      {range(count).map((i) => (
        <Bar
          key={i}
          className="skel__bar--tab"
          w={`${5.5 + (i % 3) * 1.4}rem`}
        />
      ))}
    </div>
  );
}

function ChipsBlock({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div className="skel__chips" aria-hidden>
      {range(count).map((i) => (
        <span className="skel__chip" key={i}>
          <Bar w="5.5rem" className="skel__bar--chip-label" />
          <Bar w="1.6rem" className="skel__bar--chip-value" delay={i} />
        </span>
      ))}
    </div>
  );
}

function FiltersBlock({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div className="skel__filters" aria-hidden>
      {range(count).map((i) => (
        <Bar
          key={i}
          className={i === 0 ? "skel__bar--filter-search" : "skel__bar--filter"}
          w={i === 0 ? "17rem" : "10.5rem"}
        />
      ))}
      <Bar className="skel__bar--filter-btn" />
    </div>
  );
}

function DescBlock({ items }: { items: number }) {
  return (
    <div className="skel__desc" aria-hidden>
      {range(items).map((i) => (
        <div className="skel__desc-item" key={i}>
          <Bar w="52%" className="skel__bar--desc-label" delay={i} />
          <Bar w="78%" className="skel__bar--desc-value" delay={i} />
        </div>
      ))}
    </div>
  );
}

function FormBlock({
  fields,
  columns,
  actions = true,
}: {
  fields: number;
  columns: number;
  actions?: boolean;
}) {
  return (
    <>
      <div
        className="skel__form-grid"
        aria-hidden
        style={{ "--skel-form-cols": columns } as CSSProperties}
      >
        {range(fields).map((i) => (
          <div className="skel__field" key={i}>
            <Bar w="38%" className="skel__bar--field-label" delay={i} />
            <Bar className="skel__bar--input" delay={i} />
          </div>
        ))}
      </div>
      {actions ? (
        <div className="skel__form-actions" aria-hidden>
          <Bar className="skel__bar--action" />
          <Bar className="skel__bar--action skel__bar--action-primary" />
        </div>
      ) : null}
    </>
  );
}

function LoginBlock() {
  return (
    <div className="skel__login" aria-hidden>
      <div className="skel__login-hero">
        <div className="skel__login-brand">
          <span className="skel__login-mark" />
          <Bar w="6rem" className="skel__bar--on-dark" />
        </div>
        <div className="skel__login-copy">
          <Bar w="34%" className="skel__bar--on-dark skel__bar--login-kicker" />
          <Bar w="88%" className="skel__bar--on-dark skel__bar--login-title" />
          <Bar w="72%" className="skel__bar--on-dark skel__bar--login-title" />
          <Bar
            w="64%"
            className="skel__bar--on-dark skel__bar--login-copy-line"
          />
          <Bar
            w="52%"
            className="skel__bar--on-dark skel__bar--login-copy-line"
          />
        </div>
        <div className="skel__login-note">
          <span className="skel__login-dot" />
          <Bar w="12rem" className="skel__bar--on-dark" />
        </div>
      </div>
      <div className="skel__login-card">
        <Bar w="30%" className="skel__bar--login-eyebrow" />
        <Bar w="58%" className="skel__bar--login-heading" />
        <Bar w="82%" className="skel__bar--login-sub" />
        <Bar className="skel__bar--segmented" />
        <Bar w="36%" className="skel__bar--field-label" />
        <Bar className="skel__bar--input" />
        <Bar w="36%" className="skel__bar--field-label" />
        <Bar className="skel__bar--input" />
        <Bar className="skel__bar--login-submit" />
        <Bar w="56%" className="skel__bar--login-register" />
      </div>
    </div>
  );
}

export function LoadingSkeleton({
  variant = "page",
  rows,
  tableRows,
  tableColumns = 5,
  statCards,
  summaryItems,
  formFields,
  formColumns = 2,
  filters,
  tabs,
  sections = 0,
  aside = false,
  back,
  showHeader,
  showActions,
  showPagination,
  size = "middle",
  className = "",
}: LoadingSkeletonProps) {
  const { t } = useI18n();
  const label = t("common.loading");

  const resolvedRows =
    tableRows ??
    rows ??
    (variant === "detail" ? 5 : variant === "table" ? 8 : 8);
  const withHeader =
    showHeader ??
    (variant !== "table" && variant !== "panel" && variant !== "login");
  const actions = showActions ?? withHeader;
  const showBack = back ?? variant === "detail";
  const pagination =
    showPagination ?? (variant === "list" || variant === "page");

  let content: ReactNode = null;

  switch (variant) {
    case "login":
      content = <LoginBlock />;
      break;
    case "table":
      content = (
        <TableSkeleton
          rows={resolvedRows}
          columns={tableColumns}
          size={size}
          pagination={pagination}
        />
      );
      break;
    case "panel":
      content = (
        <div className="skel__card">
          <Bar w="30%" className="skel__bar--card-title" />
          <TableSkeleton
            rows={resolvedRows}
            columns={tableColumns}
            size={size}
          />
          <div className="skel__panel-lines" aria-hidden>
            {range(3).map((i) => (
              <Bar key={i} w={i === 2 ? "46%" : "72%"} delay={i} />
            ))}
          </div>
        </div>
      );
      break;
    case "dashboard": {
      const stats = statCards ?? 4;
      const tabCount = tabs ?? 0;
      content = (
        <>
          {withHeader ? <HeaderBlock actions={actions} /> : null}
          <TabsBlock count={tabCount} />
          <StatsBlock count={stats} />
          {summaryItems !== 0 ? (
            <div className="skel__panels">
              <div className="skel__card">
                <Bar w="34%" className="skel__bar--card-title" />
                <div className="skel__metrics">
                  {range(3).map((i) => (
                    <div className="skel__metric" key={i}>
                      <Bar
                        w="46%"
                        className="skel__bar--desc-label"
                        delay={i}
                      />
                      <Bar
                        w="58%"
                        className="skel__bar--stat-value"
                        delay={i}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="skel__card">
                <Bar w="30%" className="skel__bar--card-title" />
                <div className="skel__panel-lines">
                  {range(5).map((i) => (
                    <div className="skel__list-line" key={i}>
                      <Bar w="52%" delay={i} />
                      <Bar w="30%" delay={i} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </>
      );
      break;
    }
    case "detail": {
      const descItems = summaryItems ?? 6;
      content = (
        <>
          {withHeader ? (
            <HeaderBlock back={showBack} actions={actions} />
          ) : showBack ? (
            <Bar w="7.5rem" className="skel__bar--back" />
          ) : null}
          <TabsBlock count={tabs ?? 0} />
          <div
            className={
              aside ? "skel__detail-grid has-aside" : "skel__detail-grid"
            }
          >
            <div className="skel__detail-main">
              <CardBlock>
                <DescBlock items={descItems} />
              </CardBlock>
              <CardBlock>
                <TableSkeleton
                  rows={resolvedRows}
                  columns={tableColumns}
                  size={size}
                />
              </CardBlock>
              {range(sections).map((s) => (
                <CardBlock key={s}>
                  <TableSkeleton
                    rows={Math.max(2, resolvedRows - 2)}
                    columns={tableColumns}
                    size={size}
                  />
                </CardBlock>
              ))}
            </div>
            {aside ? (
              <div className="skel__card skel__detail-aside">
                <Bar w="44%" className="skel__bar--card-title" />
                <Bar w="92%" />
                <Bar w="78%" />
                <Bar
                  w="9rem"
                  className="skel__bar--action skel__bar--action-primary"
                />
              </div>
            ) : null}
          </div>
        </>
      );
      break;
    }
    case "form":
      content = (
        <>
          {withHeader ? <HeaderBlock actions={actions} /> : null}
          <div className="skel__card">
            <FormBlock
              fields={formFields ?? 4}
              columns={formColumns}
              actions={showActions ?? true}
            />
            {sections > 0 ? (
              <div className="skel__form-lines">
                <TableSkeleton
                  rows={resolvedRows}
                  columns={tableColumns}
                  size={size}
                />
              </div>
            ) : null}
          </div>
        </>
      );
      break;
    case "list":
    case "page":
    default:
      content = (
        <>
          {withHeader ? <HeaderBlock actions={actions} /> : null}
          <TabsBlock count={tabs ?? 0} />
          <ChipsBlock count={summaryItems ?? 0} />
          <StatsBlock count={statCards ?? 0} />
          <div className="skel__card">
            <FiltersBlock count={filters ?? 3} />
            <TableSkeleton
              rows={resolvedRows}
              columns={tableColumns}
              size={size}
              pagination={pagination}
            />
          </div>
        </>
      );
      break;
  }

  const isPageLevel =
    variant === "page" ||
    variant === "list" ||
    variant === "detail" ||
    variant === "form" ||
    variant === "dashboard";

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={`skel skel--${variant}${isPageLevel ? " skel--page" : ""} ${className}`.trim()}
    >
      <span className="sr-only">{label}</span>
      {content}
    </div>
  );
}
