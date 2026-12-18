import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Button,
  Checkbox,
  DatePicker,
  Empty,
  Input,
  InputNumber,
  Progress,
  Segmented,
  Space,
  Splitter,
  Tag,
  Typography,
} from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useI18n } from "../../i18n/LocaleProvider";
import {
  formatDate,
  formatMoney,
  moneyInputFormatter,
  moneyInputParser,
} from "../../utils/format";
import { formatQtyDisplay } from "../ui/DeliveryPointsDropdown";
import {
  isEntryLineCompleted,
  lineItemAmountCents,
  lineShippingCents,
  summarizeQuotation,
} from "./calculations";
import type { LinesUpdater, QuotationEntryLine } from "./types";
import "./quotation-entry.css";

type CompletionFilter = "all" | "completed" | "incomplete";

function displayCodeOf(line: QuotationEntryLine): string {
  if (line.itemCode) return line.itemCode;
  const [head] = line.description.split(" — ");
  return head && head !== line.description ? head : "—";
}

function displayNameOf(line: QuotationEntryLine): string {
  if (line.itemName) return line.itemName;
  const parts = line.description.split(" — ");
  return parts.length > 1 ? parts.slice(1).join(" — ") : line.description;
}

/**
 * Master-detail entry: navigate items on the left, edit the selected
 * item's commercial data and per-location shipping fees on the right.
 * Reads and writes the exact same lines state as the table view.
 */
export function QuotationDetailView({
  lines,
  onLinesChange,
  currency,
  disabled = false,
  isRequiredDateLocked,
  detailExtra,
}: {
  lines: QuotationEntryLine[];
  onLinesChange: LinesUpdater;
  currency: string;
  disabled?: boolean;
  isRequiredDateLocked?: (line: QuotationEntryLine) => boolean;
  detailExtra?: (line: QuotationEntryLine) => ReactNode;
}) {
  const { t, locale } = useI18n();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CompletionFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [narrow, setNarrow] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 900px)").matches,
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lines.filter((line) => {
      if (filter === "completed" && !isEntryLineCompleted(line)) return false;
      if (filter === "incomplete" && isEntryLineCompleted(line)) return false;
      if (!q) return true;
      const haystack =
        `${displayCodeOf(line)} ${displayNameOf(line)} ${line.description}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [lines, search, filter]);

  const selected =
    filtered.find((l) => l.eventLineId === selectedId) ?? filtered[0] ?? null;
  const selectedIndex = selected
    ? filtered.findIndex((l) => l.eventLineId === selected.eventLineId)
    : -1;
  const summary = useMemo(() => summarizeQuotation(lines), [lines]);
  const progressPercent = summary.totalItems
    ? Math.round((summary.completedItems / summary.totalItems) * 100)
    : 0;

  useEffect(() => {
    if (!selected) return;
    document
      .querySelector(`[data-qentry-item="${selected.eventLineId}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selected?.eventLineId]);

  const selectLine = (line: QuotationEntryLine, focusUnit = false) => {
    setSelectedId(line.eventLineId);
    if (focusUnit) {
      window.setTimeout(
        () =>
          document.getElementById(`qdetail-unit-${line.eventLineId}`)?.focus(),
        60,
      );
    }
  };

  const nextIncomplete = (() => {
    if (selectedIndex < 0) return undefined;
    for (let i = selectedIndex + 1; i < filtered.length; i += 1) {
      if (!isEntryLineCompleted(filtered[i])) return filtered[i];
    }
    return undefined;
  })();

  const patchLine = (patch: Partial<QuotationEntryLine>) => {
    if (!selected) return;
    const lineId = selected.eventLineId;
    onLinesChange((prev) =>
      prev.map((l) => (l.eventLineId === lineId ? { ...l, ...patch } : l)),
    );
  };

  const patchFee = (deliveryLocationId: string, feeAmount: string) => {
    if (!selected) return;
    const lineId = selected.eventLineId;
    onLinesChange((prev) =>
      prev.map((l) =>
        l.eventLineId === lineId
          ? {
              ...l,
              fees: l.fees.map((f) =>
                f.deliveryLocationId === deliveryLocationId
                  ? { ...f, feeAmount }
                  : f,
              ),
            }
          : l,
      ),
    );
  };

  const itemAmountCents = selected ? lineItemAmountCents(selected) : 0;
  const shippingCents = selected ? lineShippingCents(selected) : 0;

  return (
    <Splitter
      layout={narrow ? "vertical" : "horizontal"}
      className="qentry-splitter"
    >
      <Splitter.Panel
        defaultSize={narrow ? "42%" : "34%"}
        min={narrow ? 180 : 240}
        max={narrow ? "70%" : "55%"}
        className="qentry-master-panel"
      >
        <div className="qentry-master">
          <div className="qentry-master-tools">
            <Input
              allowClear
              prefix={<SearchOutlined aria-hidden="true" />}
              placeholder={t("qentry.searchItems")}
              aria-label={t("qentry.searchItems")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Segmented
              size="small"
              value={filter}
              onChange={(v) => setFilter(v as CompletionFilter)}
              options={[
                { label: t("common.all"), value: "all" },
                {
                  label: t("sourcing.suppliers.completionCompleted"),
                  value: "completed",
                },
                {
                  label: t("sourcing.suppliers.completionIncomplete"),
                  value: "incomplete",
                },
              ]}
            />
            <div className="qentry-master-progress">
              <Typography.Text type="secondary">
                {summary.completedItems}/{summary.totalItems}{" "}
                {t("sourcing.suppliers.summaryCompleted")}
              </Typography.Text>
              <Progress
                percent={progressPercent}
                size="small"
                showInfo={false}
                style={{ flex: 1 }}
              />
            </div>
          </div>
          <div
            className="qentry-master-list"
            role="listbox"
            aria-label={t("qentry.itemInfo")}
          >
            {filtered.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("notify.empty")}
              />
            ) : (
              filtered.map((line) => {
                const active = selected?.eventLineId === line.eventLineId;
                const completed = isEntryLineCompleted(line);
                return (
                  <button
                    key={line.eventLineId}
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-qentry-item={line.eventLineId}
                    className={`qentry-master-item${active ? " is-active" : ""}`}
                    onClick={() => selectLine(line)}
                  >
                    <span className="qentry-master-top">
                      <span className="qentry-master-code">
                        {displayCodeOf(line)}
                      </span>
                      <Tag
                        color={completed ? "success" : "warning"}
                        style={{ margin: 0 }}
                      >
                        {completed
                          ? t("sourcing.suppliers.completionCompleted")
                          : t("sourcing.suppliers.completionIncomplete")}
                      </Tag>
                    </span>
                    <span className="qentry-master-name">
                      {displayNameOf(line)}
                    </span>
                    <span className="qentry-master-meta">
                      {formatQtyDisplay(line.quantity)}
                      {line.uom ? ` ${line.uom}` : ""} · {line.fees.length}{" "}
                      {t("qentry.deliveryLocations").toLowerCase()} ·{" "}
                      {line.unitPrice
                        ? formatMoney(
                            (lineItemAmountCents(line) / 100).toFixed(2),
                            currency,
                            locale,
                          )
                        : "—"}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </Splitter.Panel>

      <Splitter.Panel className="qentry-detail-panel">
        {selected ? (
          <div className="qentry-detail">
            <div className="qentry-detail-scroll">
              <section className="qentry-section">
                <Typography.Title level={5} style={{ margin: 0 }}>
                  {t("qentry.itemInfo")}
                </Typography.Title>
                <div className="qentry-info-grid">
                  <div className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("master.field.code")}
                    </Typography.Text>
                    <span>{displayCodeOf(selected)}</span>
                  </div>
                  <div className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("rfq.col.item")}
                    </Typography.Text>
                    <span>{displayNameOf(selected)}</span>
                  </div>
                  <div className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("qentry.requiredQty")}
                    </Typography.Text>
                    <span>
                      {formatQtyDisplay(selected.quantity)}
                      {selected.uom ? ` ${selected.uom}` : ""}
                    </span>
                  </div>
                  <div className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("sourcingDetail.col.neededBy")}
                    </Typography.Text>
                    {isRequiredDateLocked?.(selected) ? (
                      <span>
                        {selected.neededByDate
                          ? formatDate(selected.neededByDate, locale)
                          : "—"}
                      </span>
                    ) : (
                      <DatePicker
                        format="YYYY-MM-DD"
                        disabled={disabled}
                        style={{ width: "100%" }}
                        status={selected.neededByDate ? undefined : "warning"}
                        value={
                          selected.neededByDate
                            ? dayjs(selected.neededByDate)
                            : null
                        }
                        onChange={(d) =>
                          patchLine({
                            neededByDate: d?.format("YYYY-MM-DD") ?? "",
                          })
                        }
                      />
                    )}
                  </div>
                </div>
              </section>

              <section className="qentry-section">
                <Typography.Title level={5} style={{ margin: 0 }}>
                  {t("qentry.commercial")}
                </Typography.Title>
                <div className="qentry-info-grid">
                  <div className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("sourcingDetail.col.unitPrice")}
                    </Typography.Text>
                    <InputNumber
                      id={`qdetail-unit-${selected.eventLineId}`}
                      min={0}
                      precision={0}
                      step={1}
                      disabled={disabled}
                      status={
                        Number(selected.unitPrice) > 0 ? undefined : "warning"
                      }
                      formatter={(v) => moneyInputFormatter(v, locale)}
                      parser={(v) => moneyInputParser(v, locale)}
                      style={{ width: "100%", height: 32 }}
                      value={
                        selected.unitPrice === ""
                          ? undefined
                          : Number(selected.unitPrice)
                      }
                      onChange={(v) =>
                        patchLine({ unitPrice: v?.toString() ?? "" })
                      }
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        e.preventDefault();
                        const next = filtered[selectedIndex + 1];
                        if (next) selectLine(next, true);
                      }}
                    />
                  </div>
                  <div className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("sourcing.expectedDeliveryDate")}
                    </Typography.Text>
                    <DatePicker
                      format="YYYY-MM-DD"
                      disabled={disabled}
                      style={{ width: "100%" }}
                      value={
                        selected.expectedDeliveryDate
                          ? dayjs(selected.expectedDeliveryDate)
                          : null
                      }
                      onChange={(d) =>
                        patchLine({
                          expectedDeliveryDate: d?.format("YYYY-MM-DD") ?? "",
                        })
                      }
                    />
                  </div>
                  <div className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("sourcing.suppliers.summaryItemAmount")}
                    </Typography.Text>
                    <span>
                      {selected.unitPrice
                        ? formatMoney(
                            (itemAmountCents / 100).toFixed(2),
                            currency,
                            locale,
                          )
                        : "—"}
                    </span>
                  </div>
                </div>
                {detailExtra?.(selected)}
              </section>

              <section className="qentry-section">
                <Typography.Title level={5} style={{ margin: 0 }}>
                  {t("qentry.deliveryLocations")} ({selected.fees.length})
                </Typography.Title>
                <div className="qentry-loc-list">
                  {selected.fees.map((fee) => (
                    <div
                      key={fee.deliveryLocationId}
                      className="qentry-loc-card"
                    >
                      <div className="qentry-loc-head">
                        <Typography.Text strong>
                          {fee.name || fee.code || "—"}
                        </Typography.Text>
                        {fee.code && fee.name ? (
                          <Typography.Text type="secondary">
                            {fee.code}
                          </Typography.Text>
                        ) : null}
                      </div>
                      {fee.address ? (
                        <Typography.Text
                          type="secondary"
                          className="qentry-loc-address"
                        >
                          {fee.address}
                        </Typography.Text>
                      ) : null}
                      <div className="qentry-loc-fee-row">
                        <Typography.Text type="secondary">
                          {t("sourcing.suppliers.colAllocatedQty")}:{" "}
                          {fee.quantity ? formatQtyDisplay(fee.quantity) : "—"}
                        </Typography.Text>
                        <span className="qentry-loc-fee-input">
                          <Typography.Text type="secondary">
                            {t("pr.field.deliveryCharge")}
                          </Typography.Text>
                          <InputNumber
                            min={0}
                            precision={2}
                            step={0.01}
                            disabled={disabled}
                            formatter={(v) => moneyInputFormatter(v, locale)}
                            parser={(v) => moneyInputParser(v, locale)}
                            style={{ width: 180, height: 32 }}
                            value={
                              fee.feeAmount === ""
                                ? undefined
                                : Number(fee.feeAmount)
                            }
                            placeholder="0"
                            onChange={(v) =>
                              patchFee(
                                fee.deliveryLocationId,
                                v?.toString() ?? "",
                              )
                            }
                          />
                          <Checkbox
                            checked={fee.feeAmount === "0"}
                            disabled={disabled}
                            onChange={(e) =>
                              patchFee(
                                fee.deliveryLocationId,
                                e.target.checked ? "0" : "",
                              )
                            }
                          >
                            {t("qentry.freeShipping")}
                          </Checkbox>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="qentry-section qentry-cost-summary">
                <Typography.Title level={5} style={{ margin: 0 }}>
                  {t("qentry.itemCostSummary")}
                </Typography.Title>
                <div className="qentry-cost-stats">
                  <span className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("sourcing.suppliers.summaryItemAmount")}
                    </Typography.Text>
                    <span>
                      {selected.unitPrice
                        ? formatMoney(
                            (itemAmountCents / 100).toFixed(2),
                            currency,
                            locale,
                          )
                        : "—"}
                    </span>
                  </span>
                  <span className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("sourcing.suppliers.priceTotalFees")}
                    </Typography.Text>
                    <span>
                      {selected.fees.some((f) => f.feeAmount !== "")
                        ? formatMoney(
                            (shippingCents / 100).toFixed(2),
                            currency,
                            locale,
                          )
                        : "—"}
                    </span>
                  </span>
                  <span className="qentry-info-field">
                    <Typography.Text type="secondary">
                      {t("qentry.totalItemAmount")}
                    </Typography.Text>
                    <strong>
                      {formatMoney(
                        ((itemAmountCents + shippingCents) / 100).toFixed(2),
                        currency,
                        locale,
                      )}
                    </strong>
                  </span>
                </div>
              </section>
            </div>

            <div className="qentry-detail-nav">
              <Button
                icon={<ArrowLeftOutlined aria-hidden="true" />}
                disabled={selectedIndex <= 0}
                onClick={() => {
                  const prev = filtered[selectedIndex - 1];
                  if (prev) selectLine(prev);
                }}
              >
                {t("qentry.prevItem")}
              </Button>
              <Typography.Text type="secondary">
                {selectedIndex + 1}/{filtered.length}
              </Typography.Text>
              <Space>
                <Button
                  disabled={!nextIncomplete}
                  onClick={() => {
                    if (nextIncomplete) selectLine(nextIncomplete, true);
                  }}
                >
                  {t("qentry.nextIncomplete")}
                </Button>
                <Button
                  type="primary"
                  disabled={
                    selectedIndex < 0 || selectedIndex >= filtered.length - 1
                  }
                  onClick={() => {
                    const next = filtered[selectedIndex + 1];
                    if (next) selectLine(next, true);
                  }}
                >
                  {t("qentry.nextItem")}
                  <ArrowRightOutlined aria-hidden="true" />
                </Button>
              </Space>
            </div>
          </div>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t("notify.empty")}
          />
        )}
      </Splitter.Panel>
    </Splitter>
  );
}
