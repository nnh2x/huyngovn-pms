import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  App,
  Button,
  ColorPicker,
  InputNumber,
  Segmented,
  Select,
  Slider,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from "antd";
import {
  CheckCircleOutlined,
  UndoOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import type { TableColumnsType } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { pushRecentColor, setPreferences } from "../../store/preferencesSlice";
import { useUserPreferencesApi } from "../../api/user-preferences";
import {
  buildPresetAppearance,
  DEFAULT_TABLE_PAGINATION,
  validateAppearance,
  TABLE_PAGE_SIZE_OPTIONS,
  type TableAppearance,
  type TableAppearancePresetId,
  type TablePaginationPrefs,
} from "../../theme/tableAppearance";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import {
  FinancialIndicator,
  StatusTag,
} from "../../components/layout/StatusTag";
import { formatMoney } from "../../utils/format";
import type { MessageKey } from "../../i18n/messages";

function Row({
  label,
  children,
  disabled,
}: {
  label: string;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className={`prefs-row${disabled ? " is-disabled" : ""}`}>
      <Typography.Text>{label}</Typography.Text>
      <span className="prefs-row__control">{children}</span>
    </div>
  );
}

const COLOR_PRESETS = [
  {
    label: "PMS",
    colors: [
      "#E9EFEA",
      "#D8E3D9",
      "#DCFCE7",
      "#166534",
      "#DBEAFE",
      "#1D4ED8",
      "#FEF3C7",
      "#92400E",
      "#FEE2E2",
      "#B91C1C",
      "#F3E8FF",
      "#6D28D9",
    ],
  },
  {
    label: "Neutrals",
    colors: [
      "#FFFFFF",
      "#F8FAFC",
      "#F1F5F9",
      "#E2E8F0",
      "#CBD5E1",
      "#64748B",
      "#334155",
      "#111827",
      "#19231F",
      "#1E2B25",
    ],
  },
];

type PreviewRow = {
  id: string;
  item: string;
  supplier: string;
  before: number;
  target: number;
  response: number;
  status: "accepted_target" | "counter" | "pending";
  qty: number;
};

const PREVIEW_ROWS: PreviewRow[] = [
  {
    id: "1",
    item: "FMCG-CARE-001 · Shampoo",
    supplier: "Acme Foods",
    before: 196560,
    target: 190000,
    response: 190000,
    status: "accepted_target",
    qty: 10,
  },
  {
    id: "2",
    item: "FMCG-CARE-028 · Biscuits",
    supplier: "Acme Foods",
    before: 41091,
    target: 39653,
    response: 40200,
    status: "counter",
    qty: 25,
  },
  {
    id: "3",
    item: "ITEM-001 · Example Item",
    supplier: "Beta Supply",
    before: 80968,
    target: 77729,
    response: 81616,
    status: "counter",
    qty: 5,
  },
  {
    id: "4",
    item: "FMCG-CARE-100 · Biscuits",
    supplier: "Beta Supply",
    before: 286625,
    target: 276593,
    response: 276593,
    status: "pending",
    qty: 8,
  },
];

/**
 * Table Appearance settings (draft → live preview → save).
 * Edits stay in a local draft: the preview renders the real
 * EnterpriseTable with the draft as a per-table override, nothing
 * is applied globally until Save dispatches + persists it.
 */
export function TableAppearanceSection({
  open,
  dark,
  onClose,
}: {
  open: boolean;
  dark: boolean;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const { message } = App.useApp();
  const dispatch = useAppDispatch();
  const savedAppearance = useAppSelector((s) => s.preferences.tableAppearance);
  const recentColors = useAppSelector((s) => s.preferences.recentColors);
  const savedPagination = useAppSelector((s) => s.preferences.tablePagination);
  const { putUserPreference } = useUserPreferencesApi();

  const [draft, setDraft] = useState<TableAppearance>(savedAppearance);
  const [paginationDraft, setPaginationDraft] =
    useState<TablePaginationPrefs>(savedPagination);

  useEffect(() => {
    if (open) {
      setDraft(savedAppearance);
      setPaginationDraft(savedPagination);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const reports = useMemo(() => validateAppearance(draft), [draft]);
  const blockingFails = reports.some(
    (r) => !r.pass && (r.pair === "header" || r.pair === "body"),
  );

  const presetBase = useMemo(
    () =>
      buildPresetAppearance(
        draft.presetId === "custom" ? "enterprise" : draft.presetId,
        dark,
      ),
    [draft.presetId, dark],
  );

  const update = (patch: Partial<TableAppearance>) =>
    setDraft((prev) => ({ ...prev, ...patch, presetId: "custom" }));

  const applyPreset = (id: TableAppearancePresetId) => {
    if (id === "custom") {
      setDraft((prev) => ({ ...prev, presetId: "custom" }));
      return;
    }
    setDraft(buildPresetAppearance(id, dark));
  };

  const resetGroup = (fields: (keyof TableAppearance)[]) => {
    setDraft((prev) => {
      const next = { ...prev };
      for (const f of fields) {
        (next as Record<string, unknown>)[f] = presetBase[f];
      }
      next.presetId = "custom";
      return next;
    });
  };

  const restoreDefaults = () => {
    setDraft(buildPresetAppearance("enterprise", dark));
    setPaginationDraft(DEFAULT_TABLE_PAGINATION);
  };

  const autoContrast = () => {
    setDraft((prev) => {
      const next = { ...prev, presetId: "custom" as TableAppearancePresetId };
      for (const r of reports) {
        if (r.pass) continue;
        const field =
          r.pair === "header"
            ? "headerFg"
            : r.pair === "groupHeader"
              ? "groupHeaderFg"
              : r.pair === "body" ||
                  r.pair === "bodyAlt" ||
                  r.pair === "bodyHover"
                ? "rowFg"
                : r.pair === "selected"
                  ? "selectedFg"
                  : "summaryFg";
        (next as Record<string, unknown>)[field] = r.suggestedFg;
      }
      return next;
    });
  };

  const handleSave = async () => {
    dispatch(
      setPreferences({
        tableAppearance: draft,
        tablePagination: paginationDraft,
      }),
    );
    try {
      await putUserPreference(
        "tableAppearance",
        draft as unknown as Record<string, unknown>,
      );
      message.success(t("prefs.table.saved"));
    } catch {
      message.warning(t("prefs.table.saved"));
    }
    onClose();
  };

  const handleCancel = () => {
    setDraft(savedAppearance);
    setPaginationDraft(savedPagination);
    onClose();
  };

  const colorRow = (
    label: string,
    field:
      | "headerBg"
      | "headerFg"
      | "groupHeaderBg"
      | "groupHeaderFg"
      | "rowBg"
      | "rowFg"
      | "altRowBg"
      | "hoverBg"
      | "selectedBg"
      | "selectedFg"
      | "expandedBg"
      | "summaryBg"
      | "summaryFg"
      | "borderColor"
      | "dividerColor",
  ) => (
    <Row label={label}>
      <Space size={6} align="center">
        <ColorPicker
          value={draft[field]}
          presets={
            recentColors.length
              ? [...COLOR_PRESETS, { label: "Recent", colors: recentColors }]
              : COLOR_PRESETS
          }
          showText
          onChangeComplete={(c) => {
            update({ [field]: c.toHexString() });
            dispatch(pushRecentColor(c.toHexString()));
          }}
        />
        <Button
          type="text"
          size="small"
          icon={<UndoOutlined />}
          aria-label={t("prefs.table.resetColor")}
          title={t("prefs.table.resetColor")}
          onClick={() => update({ [field]: presetBase[field] as string })}
        />
      </Space>
    </Row>
  );

  const weightOptions = [400, 500, 600, 700].map((v) => ({
    value: v,
    label: String(v),
  }));

  const previewColumns: TableColumnsType<PreviewRow> = [
    {
      title: t("prefs.table.preview"),
      children: [
        {
          title: "Item",
          dataIndex: "item",
          key: "item",
          width: 150,
          ellipsis: true,
        },
        {
          title: t("negHistory.col.supplier"),
          dataIndex: "supplier",
          key: "supplier",
          width: 120,
          ellipsis: true,
        },
      ],
    },
    {
      title: t("negHistory.groupTarget"),
      children: [
        {
          title: t("negHistory.col.targetPrice"),
          key: "target",
          width: 110,
          align: "right",
          render: (_, row) => formatMoney(row.target, "VND", locale),
        },
        {
          title: t("negHistory.col.responsePrice"),
          key: "response",
          width: 120,
          align: "right",
          render: (_, row) => (
            <FinancialIndicator
              value={row.response}
              currency="VND"
              changePct={
                row.before
                  ? ((row.response - row.before) / row.before) * 100
                  : null
              }
              changeAmount={row.response - row.before}
              impact={
                row.response < row.before
                  ? "favorable"
                  : row.response > row.before
                    ? "unfavorable"
                    : "neutral"
              }
            />
          ),
        },
        {
          title: t("negHistory.col.responseStatus"),
          key: "status",
          width: 118,
          render: (_, row) => (
            <StatusTag
              domain="negotiation"
              status={row.status}
              size="compact"
            />
          ),
        },
      ],
    },
    {
      title: "Qty (editable)",
      dataIndex: "qty",
      key: "qty",
      width: 84,
      align: "right",
      render: (_, row) => (
        <InputNumber size="small" defaultValue={row.qty} min={0} />
      ),
    },
  ];

  return (
    <div>
      <Row label={t("prefs.table.preset")}>
        <Select<TableAppearancePresetId>
          value={draft.presetId}
          onChange={applyPreset}
          options={[
            { value: "enterprise", label: t("prefs.table.presetEnterprise") },
            { value: "modern-blue", label: t("prefs.table.presetModernBlue") },
            {
              value: "minimal-white",
              label: t("prefs.table.presetMinimalWhite"),
            },
            {
              value: "high-contrast",
              label: t("prefs.table.presetHighContrast"),
            },
            {
              value: "compact-grid",
              label: t("prefs.table.presetCompactGrid"),
            },
            { value: "dark-header", label: t("prefs.table.presetDarkHeader") },
            { value: "custom", label: t("prefs.table.presetCustom") },
          ]}
        />
      </Row>

      <Typography.Text
        strong
        style={{ display: "block", margin: "10px 0 4px" }}
      >
        {t("prefs.table.header")}{" "}
        <Button
          type="link"
          size="small"
          onClick={() =>
            resetGroup([
              "headerBg",
              "headerFg",
              "headerFontSize",
              "headerFontWeight",
              "headerPaddingBlock",
              "groupHeaderBg",
              "groupHeaderFg",
            ])
          }
        >
          {t("prefs.table.resetSection")}
        </Button>
      </Typography.Text>
      {colorRow(t("prefs.table.headerBg"), "headerBg")}
      {colorRow(t("prefs.table.headerFg"), "headerFg")}
      {colorRow(t("prefs.table.groupHeaderBg"), "groupHeaderBg")}
      {colorRow(t("prefs.table.groupHeaderFg"), "groupHeaderFg")}
      <Row label={t("prefs.table.headerFontSize")}>
        <Select
          value={draft.headerFontSize}
          options={[11, 12, 13, 14].map((v) => ({ value: v, label: `${v}px` }))}
          onChange={(v) => update({ headerFontSize: v })}
        />
      </Row>
      <Row label={t("prefs.table.headerFontWeight")}>
        <Select
          value={draft.headerFontWeight}
          options={weightOptions}
          onChange={(v) => update({ headerFontWeight: v })}
        />
      </Row>
      <Row label={t("prefs.table.headerPadding")}>
        <Slider
          min={4}
          max={20}
          value={draft.headerPaddingBlock}
          onChange={(v) => update({ headerPaddingBlock: Number(v) })}
          style={{ width: 160 }}
        />
      </Row>

      <Typography.Text
        strong
        style={{ display: "block", margin: "10px 0 4px" }}
      >
        {t("prefs.table.body")}{" "}
        <Button
          type="link"
          size="small"
          onClick={() =>
            resetGroup([
              "rowBg",
              "rowFg",
              "altRowBg",
              "hoverBg",
              "selectedBg",
              "selectedFg",
              "expandedBg",
              "summaryBg",
              "summaryFg",
            ])
          }
        >
          {t("prefs.table.resetSection")}
        </Button>
      </Typography.Text>
      {colorRow(t("prefs.table.rowBg"), "rowBg")}
      {colorRow(t("prefs.table.rowFg"), "rowFg")}
      {colorRow(t("prefs.table.altRowBg"), "altRowBg")}
      {colorRow(t("prefs.table.hoverBg"), "hoverBg")}
      {colorRow(t("prefs.table.selectedBg"), "selectedBg")}
      {colorRow(t("prefs.table.selectedFg"), "selectedFg")}
      {colorRow(t("prefs.table.expandedBg"), "expandedBg")}
      {colorRow(t("prefs.table.summaryBg"), "summaryBg")}
      {colorRow(t("prefs.table.summaryFg"), "summaryFg")}

      <Typography.Text
        strong
        style={{ display: "block", margin: "10px 0 4px" }}
      >
        {t("prefs.table.borders")}{" "}
        <Button
          type="link"
          size="small"
          onClick={() =>
            resetGroup(["borderColor", "dividerColor", "outerBorder"])
          }
        >
          {t("prefs.table.resetSection")}
        </Button>
      </Typography.Text>
      {colorRow(t("prefs.table.borderColor"), "borderColor")}
      {colorRow(t("prefs.table.dividerColor"), "dividerColor")}
      <Row label={t("prefs.table.outerBorder")}>
        <Switch
          checked={draft.outerBorder}
          onChange={(v) => update({ outerBorder: v })}
        />
      </Row>

      <Typography.Text
        strong
        style={{ display: "block", margin: "10px 0 4px" }}
      >
        {t("prefs.table.typography")}
      </Typography.Text>
      <Row label={t("prefs.table.bodyFontSize")}>
        <Select
          value={draft.bodyFontSize}
          options={[12, 13, 14, 15, 16].map((v) => ({
            value: v,
            label: `${v}px`,
          }))}
          onChange={(v) => update({ bodyFontSize: v })}
        />
      </Row>
      <Row label={t("prefs.table.bodyFontWeight")}>
        <Select
          value={draft.bodyFontWeight}
          options={weightOptions}
          onChange={(v) => update({ bodyFontWeight: v })}
        />
      </Row>
      <Row label={t("prefs.table.numericFontWeight")}>
        <Select
          value={draft.numericFontWeight}
          options={weightOptions}
          onChange={(v) => update({ numericFontWeight: v })}
        />
      </Row>
      <Row label={t("prefs.table.lineHeight")}>
        <Select
          value={draft.lineHeight}
          options={[1.3, 1.5, 1.7].map((v) => ({ value: v, label: String(v) }))}
          onChange={(v) => update({ lineHeight: v })}
        />
      </Row>

      <Typography.Text
        strong
        style={{ display: "block", margin: "10px 0 4px" }}
      >
        {t("prefs.table.density")}
      </Typography.Text>
      <Row label={t("prefs.table.density")}>
        <Segmented
          value={draft.density}
          onChange={(v) => {
            const density = v as TableAppearance["density"];
            const padding =
              density === "compact"
                ? {
                    rowPaddingBlock: 6,
                    rowPaddingInline: 8,
                    headerPaddingBlock: 6,
                  }
                : density === "comfortable"
                  ? {
                      rowPaddingBlock: 16,
                      rowPaddingInline: 16,
                      headerPaddingBlock: 14,
                    }
                  : {
                      rowPaddingBlock: 10,
                      rowPaddingInline: 12,
                      headerPaddingBlock: 10,
                    };
            update({ density, ...padding });
          }}
          options={[
            { value: "compact", label: t("prefs.table.densityCompact") },
            { value: "standard", label: t("prefs.table.densityStandard") },
            {
              value: "comfortable",
              label: t("prefs.table.densityComfortable"),
            },
            { value: "custom", label: t("prefs.table.densityCustom") },
          ]}
        />
      </Row>
      <Row label={t("prefs.table.rowPaddingBlock")}>
        <Slider
          min={2}
          max={24}
          value={draft.rowPaddingBlock}
          onChange={(v) =>
            update({ rowPaddingBlock: Number(v), density: "custom" })
          }
          style={{ width: 160 }}
        />
      </Row>
      <Row label={t("prefs.table.rowPaddingInline")}>
        <Slider
          min={4}
          max={32}
          value={draft.rowPaddingInline}
          onChange={(v) =>
            update({ rowPaddingInline: Number(v), density: "custom" })
          }
          style={{ width: 160 }}
        />
      </Row>

      <Typography.Text
        strong
        style={{ display: "block", margin: "10px 0 4px" }}
      >
        {t("prefs.table.display")}
      </Typography.Text>
      {(
        [
          ["zebra", t("prefs.table.zebra")],
          ["hoverHighlight", t("prefs.table.hoverHighlight")],
          ["selectedHighlight", t("prefs.table.selectedHighlight")],
          ["horizontalDividers", t("prefs.table.horizontalDividers")],
          ["verticalDividers", t("prefs.table.verticalDividers")],
          ["headerBold", t("prefs.table.headerBold")],
          ["cellWrap", t("prefs.table.cellWrap")],
          ["cellEllipsis", t("prefs.table.cellEllipsis")],
          ["stickyHeader", t("prefs.table.stickyHeader")],
          ["fixedPagination", t("prefs.table.fixedPagination")],
        ] as Array<[keyof TableAppearance, string]>
      ).map(([field, label]) => (
        <Row key={field} label={label}>
          <Switch
            checked={Boolean(draft[field])}
            onChange={(v) => update({ [field]: v } as Partial<TableAppearance>)}
          />
        </Row>
      ))}

      <Typography.Text
        strong
        style={{ display: "block", margin: "10px 0 4px" }}
      >
        {t("prefs.table.pagination")}
      </Typography.Text>
      <Row label={t("prefs.table.pageSize")}>
        <Select
          value={paginationDraft.pageSize}
          options={TABLE_PAGE_SIZE_OPTIONS.map((v) => ({
            value: v,
            label: String(v),
          }))}
          onChange={(v) => setPaginationDraft((p) => ({ ...p, pageSize: v }))}
        />
      </Row>
      {(
        [
          ["showTotal", t("prefs.table.showTotal")],
          ["showSizeChanger", t("prefs.table.showSizeChanger")],
          ["showQuickJumper", t("prefs.table.showQuickJumper")],
          ["compact", t("prefs.table.compactPagination")],
        ] as Array<[keyof TablePaginationPrefs, string]>
      ).map(([field, label]) => (
        <Row key={field} label={label}>
          <Switch
            checked={Boolean(paginationDraft[field])}
            onChange={(v) => setPaginationDraft((p) => ({ ...p, [field]: v }))}
          />
        </Row>
      ))}
      <Row label={t("prefs.table.align")}>
        <Segmented
          value={paginationDraft.align}
          onChange={(v) =>
            setPaginationDraft((p) => ({
              ...p,
              align: v as TablePaginationPrefs["align"],
            }))
          }
          options={[
            { value: "start", label: t("prefs.table.alignStart") },
            { value: "center", label: t("prefs.table.alignCenter") },
            { value: "end", label: t("prefs.table.alignEnd") },
          ]}
        />
      </Row>

      <Typography.Text
        strong
        style={{ display: "block", margin: "12px 0 4px" }}
      >
        {t("prefs.table.contrast")}
      </Typography.Text>
      <Space direction="vertical" size={2} style={{ width: "100%" }}>
        {reports.map((r) => (
          <Typography.Text key={r.pair} type={r.pass ? undefined : "danger"}>
            {r.pass ? (
              <CheckCircleOutlined aria-hidden="true" />
            ) : (
              <WarningOutlined aria-hidden="true" />
            )}{" "}
            {t(`prefs.table.contrastPair.${r.pair}` as MessageKey)}: {r.ratio}:1
            {!r.pass ? (
              <span style={{ marginLeft: 6 }}>
                <Tag>{r.suggestedFg}</Tag>
              </span>
            ) : null}
          </Typography.Text>
        ))}
      </Space>
      <Space style={{ marginTop: 8 }}>
        <Button size="small" onClick={autoContrast}>
          {t("prefs.table.autoContrast")}
        </Button>
        {blockingFails ? (
          <Typography.Text type="danger">
            {t("prefs.table.saveBlocked")}
          </Typography.Text>
        ) : null}
      </Space>

      <Typography.Text
        strong
        style={{ display: "block", margin: "12px 0 4px" }}
      >
        {t("prefs.table.preview")}
      </Typography.Text>
      <EnterpriseTable<PreviewRow>
        rowKey="id"
        columns={previewColumns}
        dataSource={PREVIEW_ROWS}
        pagination={{ pageSize: 3 }}
        appearance={draft}
        rowSelection={{ selectedRowKeys: ["2"] }}
        expandable={{
          expandedRowRender: (row) => (
            <Typography.Text type="secondary">
              {row.supplier} · {row.item} ·{" "}
              {formatMoney(row.before, "VND", locale)}
            </Typography.Text>
          ),
        }}
        summary={() => (
          <Table.Summary>
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={3} align="right">
                <Typography.Text strong>Total</Typography.Text>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={1} align="right">
                {formatMoney(
                  PREVIEW_ROWS.reduce((s, r) => s + r.response, 0),
                  "VND",
                  locale,
                )}
              </Table.Summary.Cell>
              <Table.Summary.Cell index={2} colSpan={2} />
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />

      <Space wrap style={{ marginTop: 12 }}>
        <Button onClick={restoreDefaults}>
          {t("prefs.table.restoreDefaults")}
        </Button>
        <Button onClick={handleCancel}>{t("prefs.table.cancel")}</Button>
        <Button
          type="primary"
          disabled={blockingFails}
          onClick={() => void handleSave()}
        >
          {t("prefs.table.save")}
        </Button>
      </Space>
    </div>
  );
}
