import { useMemo, useState, type ReactNode } from "react";
import type { TableColumnsType } from "antd";
import { useAuth } from "../../context/AuthContext";
import { payloadFromToken } from "../../utils/auth-token";
import type { PortalRole } from "../../types/enums";
import { summarizeQuotation } from "./calculations";
import { QuotationDetailView } from "./QuotationDetailView";
import { QuotationFinancialSummary } from "./QuotationFinancialSummary";
import {
  QuotationTableView,
  type CompletionFilter,
} from "./QuotationTableView";
import {
  useQuotationViewMode,
  QuotationViewSwitcher,
} from "./QuotationViewSwitcher";
import type {
  LinesUpdater,
  QuotationEntryLine,
  QuotationViewMode,
} from "./types";
import "./quotation-entry.css";

function userIdOf(
  token: string | undefined,
  email: string | undefined,
): string {
  if (!token) return email ?? "anon";
  const payload = payloadFromToken(token) as { sub?: string } | null;
  return payload?.sub ?? email ?? "anon";
}

/**
 * Shared quotation entry workspace for the buyer on-behalf drawer and
 * the supplier quotation editor. One lines state (owned by the host)
 * feeds both views; switching views is instant, refetch-free and
 * lossless. Portal-specific behaviour enters only through props
 * (required-date locking, extra columns/detail slots).
 */
export function QuotationEntryWorkspace({
  portal,
  lines,
  onLinesChange,
  currency,
  disabled = false,
  isRequiredDateLocked,
  renderItemExtra,
  extraColumns,
  detailExtra,
}: {
  portal: PortalRole;
  lines: QuotationEntryLine[];
  onLinesChange: LinesUpdater;
  currency: string;
  disabled?: boolean;
  isRequiredDateLocked?: (line: QuotationEntryLine) => boolean;
  renderItemExtra?: (line: QuotationEntryLine) => ReactNode;
  extraColumns?: TableColumnsType<QuotationEntryLine>;
  detailExtra?: (line: QuotationEntryLine) => ReactNode;
}) {
  const { session } = useAuth();
  const userId = userIdOf(session?.token, session?.email);
  const [viewMode, setViewMode] = useQuotationViewMode(portal, userId);
  const [completionFilter, setCompletionFilter] =
    useState<CompletionFilter>("all");
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkPrice, setBulkPrice] = useState<number | undefined>(undefined);

  const summary = useMemo(() => summarizeQuotation(lines), [lines]);

  return (
    <div className="qentry">
      <div className="qentry-toolbar-top">
        <QuotationFinancialSummary summary={summary} currency={currency} />
        <QuotationViewSwitcher value={viewMode} onChange={setViewMode} />
      </div>
      {viewMode === "table" ? (
        <QuotationTableView
          lines={lines}
          onLinesChange={onLinesChange}
          currency={currency}
          disabled={disabled}
          isRequiredDateLocked={isRequiredDateLocked}
          renderItemExtra={renderItemExtra}
          extraColumns={extraColumns}
          completionFilter={completionFilter}
          onCompletionFilterChange={setCompletionFilter}
          expandedKeys={expandedKeys}
          onExpandedKeysChange={setExpandedKeys}
          selectedKeys={selectedKeys}
          onSelectedKeysChange={setSelectedKeys}
          bulkPrice={bulkPrice}
          onBulkPriceChange={setBulkPrice}
        />
      ) : (
        <QuotationDetailView
          lines={lines}
          onLinesChange={onLinesChange}
          currency={currency}
          disabled={disabled}
          isRequiredDateLocked={isRequiredDateLocked}
          detailExtra={detailExtra}
        />
      )}
    </div>
  );
}

export type { QuotationViewMode };
