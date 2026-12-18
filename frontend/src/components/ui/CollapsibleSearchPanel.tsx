import { useState, type FormEvent, type ReactNode } from "react";
import { Button, Collapse, Input, Space } from "antd";
import {
  DownOutlined,
  RightOutlined,
  SearchOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";

/**
 * Collapsible search & filter panel for list workspaces.
 *
 * Layout contract (see enterprise.css `.search-panel`):
 * PageHeader (title + business actions) → this panel → table card →
 * pinned pagination. The panel is a plain flex item of the fill
 * workspace, so expanding/collapsing it shrinks/grows the table card —
 * EnterpriseTable re-measures via its ResizeObserver, no remount.
 *
 * Filter fields edit DRAFT state in the page; nothing fetches until the
 * user submits (Tìm kiếm button or Enter). `onReset` restores defaults.
 * Toggling the collapse never calls the API and keeps field values.
 */
export function CollapsibleSearchPanel({
  children,
  onSearch,
  onReset,
  loading = false,
  defaultOpen = true,
}: {
  /** Filter fields, typically <FilterField> inside <SearchFilterForm>. */
  children: ReactNode;
  onSearch?: () => void;
  onReset?: () => void;
  loading?: boolean;
  defaultOpen?: boolean;
}) {
  const { t } = useI18n();
  const [activeKeys, setActiveKeys] = useState<string[]>(
    defaultOpen ? ["search"] : [],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearch?.();
  };

  return (
    <Collapse
      className="search-panel"
      activeKey={activeKeys}
      onChange={(keys) =>
        setActiveKeys(Array.isArray(keys) ? keys : [String(keys)])
      }
      expandIcon={({ isActive }) =>
        isActive ? <DownOutlined /> : <RightOutlined />
      }
      expandIconPosition="start"
      items={[
        {
          key: "search",
          label: (
            <span className="search-panel__title">{t("common.search")}</span>
          ),
          children: (
            <form onSubmit={handleSubmit}>
              <div className="search-panel__scroll">{children}</div>
              {onSearch || onReset ? (
                <div className="search-panel__actions">
                  <Space wrap>
                    {onReset ? (
                      <Button
                        htmlType="button"
                        icon={<UndoOutlined />}
                        onClick={onReset}
                        disabled={loading}
                      >
                        {t("common.reset")}
                      </Button>
                    ) : null}
                    {onSearch ? (
                      <Button
                        type="primary"
                        htmlType="submit"
                        icon={<SearchOutlined />}
                        loading={loading}
                      >
                        {t("common.search")}
                      </Button>
                    ) : null}
                  </Space>
                </div>
              ) : null}
            </form>
          ),
        },
      ]}
    />
  );
}

/** Responsive grid for filter fields: 16px gaps, ~3–4 fields per row on desktop. */
export function SearchFilterForm({ children }: { children: ReactNode }) {
  return <div className="search-filter-grid">{children}</div>;
}

/** One filter field: label above the control, uniform sizing via CSS. */
export function FilterField({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  /** Span two grid columns (e.g. date-range pickers). */
  wide?: boolean;
}) {
  return (
    <div
      className={
        wide
          ? "search-filter-field search-filter-field--wide"
          : "search-filter-field"
      }
    >
      <label>{label}</label>
      {children}
    </div>
  );
}

/**
 * Keyword-only convenience panel (single search box) for list screens
 * whose only criterion is free-text search. Draft vs applied state is
 * owned by the page: `value` is the draft, `onSearch` applies it.
 */
export function KeywordSearchPanel({
  value,
  onChange,
  onSearch,
  onReset,
  loading = false,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  onSearch: () => void;
  onReset: () => void;
  loading?: boolean;
  placeholder?: string;
  label?: string;
}) {
  const { t } = useI18n();
  return (
    <CollapsibleSearchPanel
      onSearch={onSearch}
      onReset={onReset}
      loading={loading}
    >
      <SearchFilterForm>
        <FilterField label={label ?? t("common.search")}>
          <Input
            allowClear
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder ?? label ?? t("common.search")}
          />
        </FilterField>
      </SearchFilterForm>
    </CollapsibleSearchPanel>
  );
}
