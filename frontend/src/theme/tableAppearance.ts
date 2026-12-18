/**
 * Global table appearance system.
 *
 * One appearance object drives every table in the app through two
 * channels (see §9 of the table task):
 *  1. the centralized resolver below, which produces Ant Design
 *     Table component tokens (applied globally via ConfigProvider)
 *     plus CSS variables for the parts antd tokens do not cover
 *     (grouped headers, zebra rows, summary/expanded rows,
 *     typography, dividers);
 *  2. per-table overrides merged over the saved appearance inside
 *     EnterpriseTable.
 *
 * Priority: system defaults → global theme (light/dark) → preset →
 * user appearance → per-table override → accessibility constraints
 * (contrast auto-fix). Semantic status colors (--status-*) are
 * never touched here.
 */

export type TableDensity = "compact" | "standard" | "comfortable" | "custom";

export type TableAppearancePresetId =
  | "enterprise"
  | "modern-blue"
  | "minimal-white"
  | "high-contrast"
  | "compact-grid"
  | "dark-header"
  | "custom";

export interface TableAppearance {
  presetId: TableAppearancePresetId;
  /* Header */
  headerBg: string;
  headerFg: string;
  headerFontSize: number;
  headerFontWeight: number;
  headerPaddingBlock: number;
  groupHeaderBg: string;
  groupHeaderFg: string;
  /* Body */
  rowBg: string;
  rowFg: string;
  altRowBg: string;
  hoverBg: string;
  selectedBg: string;
  selectedFg: string;
  expandedBg: string;
  summaryBg: string;
  summaryFg: string;
  /* Borders */
  borderColor: string;
  dividerColor: string;
  outerBorder: boolean;
  /* Typography */
  bodyFontSize: number;
  bodyFontWeight: number;
  numericFontWeight: number;
  lineHeight: number;
  /* Density */
  density: TableDensity;
  rowPaddingBlock: number;
  rowPaddingInline: number;
  /* Display behavior */
  zebra: boolean;
  hoverHighlight: boolean;
  selectedHighlight: boolean;
  horizontalDividers: boolean;
  verticalDividers: boolean;
  headerBold: boolean;
  cellWrap: boolean;
  cellEllipsis: boolean;
  stickyHeader: boolean;
  fixedPagination: boolean;
}

export interface TablePaginationPrefs {
  pageSize: number;
  showTotal: boolean;
  showSizeChanger: boolean;
  showQuickJumper: boolean;
  compact: boolean;
  align: "start" | "center" | "end";
}

export const TABLE_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export const DEFAULT_TABLE_PAGINATION: TablePaginationPrefs = {
  pageSize: 20,
  showTotal: true,
  showSizeChanger: true,
  showQuickJumper: true,
  compact: false,
  align: "end",
};

const LIGHT_BASE: Omit<TableAppearance, "presetId"> = {
  headerBg: "#e9efea",
  headerFg: "#334155",
  headerFontSize: 12,
  headerFontWeight: 600,
  headerPaddingBlock: 10,
  groupHeaderBg: "#d8e3d9",
  groupHeaderFg: "#1f2a24",
  rowBg: "#ffffff",
  rowFg: "#1f2a24",
  altRowBg: "#f3f7f3",
  hoverBg: "#eef4ee",
  selectedBg: "#dcefe2",
  selectedFg: "#14532d",
  expandedBg: "#f8fafc",
  summaryBg: "#eef2ee",
  summaryFg: "#1f2a24",
  borderColor: "#e2e8f0",
  dividerColor: "#e8eee9",
  outerBorder: false,
  bodyFontSize: 14,
  bodyFontWeight: 400,
  numericFontWeight: 600,
  lineHeight: 1.5,
  density: "standard",
  rowPaddingBlock: 10,
  rowPaddingInline: 12,
  zebra: false,
  hoverHighlight: true,
  selectedHighlight: true,
  horizontalDividers: true,
  verticalDividers: false,
  headerBold: true,
  cellWrap: false,
  cellEllipsis: true,
  stickyHeader: true,
  fixedPagination: true,
};

const DARK_BASE: Omit<TableAppearance, "presetId"> = {
  ...LIGHT_BASE,
  headerBg: "#1e2b25",
  headerFg: "#dbe7dd",
  groupHeaderBg: "#2a3f34",
  groupHeaderFg: "#e7eee9",
  rowBg: "#19231f",
  rowFg: "#e7eee9",
  altRowBg: "#1f2d27",
  hoverBg: "#24382f",
  selectedBg: "#274434",
  selectedFg: "#d9f99d",
  expandedBg: "#16211c",
  summaryBg: "#223129",
  summaryFg: "#e7eee9",
  borderColor: "#2b3932",
  dividerColor: "#26352d",
};

type PresetDef = {
  light: Partial<TableAppearance>;
  dark: Partial<TableAppearance>;
};

export const TABLE_APPEARANCE_PRESETS: Record<
  Exclude<TableAppearancePresetId, "custom">,
  PresetDef
> = {
  enterprise: { light: {}, dark: {} },
  "modern-blue": {
    light: {
      headerBg: "#dbeafe",
      headerFg: "#1e3a8a",
      groupHeaderBg: "#bfdbfe",
      groupHeaderFg: "#1e40af",
      hoverBg: "#eff6ff",
      selectedBg: "#dbeafe",
      selectedFg: "#1e3a8a",
      borderColor: "#bfdbfe",
      dividerColor: "#dbeafe",
      summaryBg: "#eff6ff",
    },
    dark: {
      headerBg: "#1e3a5f",
      headerFg: "#bfdbfe",
      groupHeaderBg: "#172e4d",
      groupHeaderFg: "#dbeafe",
      hoverBg: "#1e3453",
      selectedBg: "#1d4ed8",
      selectedFg: "#ffffff",
      borderColor: "#2b4a73",
      dividerColor: "#24405f",
      summaryBg: "#1e3453",
    },
  },
  "minimal-white": {
    light: {
      headerBg: "#ffffff",
      headerFg: "#374151",
      groupHeaderBg: "#f8fafc",
      groupHeaderFg: "#4b5563",
      altRowBg: "#fafafa",
      hoverBg: "#f9fafb",
      selectedBg: "#f3f4f6",
      selectedFg: "#111827",
      expandedBg: "#ffffff",
      summaryBg: "#f9fafb",
      borderColor: "#e5e7eb",
      dividerColor: "#eef0f2",
    },
    dark: {
      headerBg: "#19231f",
      headerFg: "#e7eee9",
      groupHeaderBg: "#151f1a",
      groupHeaderFg: "#cbd5e1",
      altRowBg: "#1f2d27",
      summaryBg: "#1c2921",
    },
  },
  "high-contrast": {
    light: {
      headerBg: "#111827",
      headerFg: "#ffffff",
      groupHeaderBg: "#1f2937",
      groupHeaderFg: "#ffffff",
      rowBg: "#ffffff",
      rowFg: "#111827",
      altRowBg: "#f3f4f6",
      hoverBg: "#e5e7eb",
      selectedBg: "#111827",
      selectedFg: "#ffffff",
      expandedBg: "#f9fafb",
      summaryBg: "#e5e7eb",
      summaryFg: "#111827",
      borderColor: "#9ca3af",
      dividerColor: "#d1d5db",
    },
    dark: {
      headerBg: "#f8fafc",
      headerFg: "#111827",
      groupHeaderBg: "#e2e8f0",
      groupHeaderFg: "#111827",
      rowBg: "#111916",
      rowFg: "#f8fafc",
      altRowBg: "#1c2921",
      hoverBg: "#24382f",
      selectedBg: "#f8fafc",
      selectedFg: "#111827",
      expandedBg: "#16211c",
      summaryBg: "#24382f",
      summaryFg: "#f8fafc",
      borderColor: "#475569",
      dividerColor: "#334155",
    },
  },
  "compact-grid": {
    light: {
      headerBg: "#e5e7eb",
      headerFg: "#1f2937",
      groupHeaderBg: "#d1d5db",
      groupHeaderFg: "#111827",
      hoverBg: "#f3f4f6",
      selectedBg: "#e5e7eb",
      borderColor: "#9ca3af",
      dividerColor: "#d1d5db",
      outerBorder: true,
      verticalDividers: true,
      zebra: true,
      density: "compact",
      rowPaddingBlock: 6,
      rowPaddingInline: 8,
      headerPaddingBlock: 6,
      bodyFontSize: 13,
    },
    dark: {
      headerBg: "#2a3f34",
      groupHeaderBg: "#22362b",
      borderColor: "#4b6255",
      dividerColor: "#35493e",
      outerBorder: true,
      verticalDividers: true,
      zebra: true,
      density: "compact",
      rowPaddingBlock: 6,
      rowPaddingInline: 8,
      headerPaddingBlock: 6,
      bodyFontSize: 13,
    },
  },
  "dark-header": {
    light: {
      headerBg: "#1f2937",
      headerFg: "#f9fafb",
      groupHeaderBg: "#111827",
      groupHeaderFg: "#e5e7eb",
      hoverBg: "#f3f4f6",
      selectedBg: "#e5e7eb",
      selectedFg: "#111827",
      summaryBg: "#f3f4f6",
    },
    dark: {
      headerBg: "#0b120e",
      headerFg: "#e7eee9",
      groupHeaderBg: "#101a14",
      groupHeaderFg: "#cbd5e1",
      summaryBg: "#1c2921",
    },
  },
};

export function buildPresetAppearance(
  presetId: Exclude<TableAppearancePresetId, "custom">,
  dark: boolean,
): TableAppearance {
  const base = dark ? DARK_BASE : LIGHT_BASE;
  const preset = TABLE_APPEARANCE_PRESETS[presetId];
  return {
    ...base,
    ...(dark ? preset.dark : preset.light),
    presetId,
  };
}

export const DEFAULT_TABLE_APPEARANCE: TableAppearance = buildPresetAppearance(
  "enterprise",
  false,
);

/** Merge a partial (saved/legacy) appearance over the defaults, clamping numbers. */
export function normalizeTableAppearance(
  input: Partial<TableAppearance> | null | undefined,
): TableAppearance {
  const merged: TableAppearance = {
    ...DEFAULT_TABLE_APPEARANCE,
    ...(input ?? {}),
  };
  const clamp = (v: number, min: number, max: number, fallback: number) =>
    Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  merged.headerFontSize = clamp(merged.headerFontSize, 10, 18, 12);
  merged.bodyFontSize = clamp(merged.bodyFontSize, 11, 18, 14);
  merged.headerFontWeight = clamp(merged.headerFontWeight, 400, 700, 600);
  merged.bodyFontWeight = clamp(merged.bodyFontWeight, 300, 700, 400);
  merged.numericFontWeight = clamp(merged.numericFontWeight, 400, 700, 600);
  merged.lineHeight = clamp(merged.lineHeight, 1.1, 2, 1.5);
  merged.rowPaddingBlock = clamp(merged.rowPaddingBlock, 2, 24, 10);
  merged.rowPaddingInline = clamp(merged.rowPaddingInline, 4, 32, 12);
  merged.headerPaddingBlock = clamp(merged.headerPaddingBlock, 2, 24, 10);
  if (
    !["compact", "standard", "comfortable", "custom"].includes(merged.density)
  ) {
    merged.density = "standard";
  }
  if (
    ![
      "enterprise",
      "modern-blue",
      "minimal-white",
      "high-contrast",
      "compact-grid",
      "dark-header",
      "custom",
    ].includes(merged.presetId)
  ) {
    merged.presetId = "enterprise";
  }
  return merged;
}

// ---------------------------------------------------------------------------
// Contrast utilities (WCAG 2.x relative luminance)
// ---------------------------------------------------------------------------

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3,8})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  if (h.length === 8) h = h.slice(0, 6);
  if (h.length !== 6) return null;
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(fg: string, bg: string): number {
  const a = hexToRgb(fg);
  const b = hexToRgb(bg);
  if (!a || !b) return 1;
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** Pick the higher-contrast of near-black / near-white text for a background. */
export function suggestForeground(bg: string): string {
  const dark = "#111827";
  const light = "#f8fafc";
  return contrastRatio(dark, bg) >= contrastRatio(light, bg) ? dark : light;
}

export type ContrastPairReport = {
  pair: string;
  fg: string;
  bg: string;
  ratio: number;
  pass: boolean;
  suggestedFg: string;
};

const CONTRAST_PAIRS: Array<{
  pair: string;
  fg: keyof TableAppearance;
  bg: keyof TableAppearance;
}> = [
  { pair: "header", fg: "headerFg", bg: "headerBg" },
  { pair: "groupHeader", fg: "groupHeaderFg", bg: "groupHeaderBg" },
  { pair: "body", fg: "rowFg", bg: "rowBg" },
  { pair: "bodyAlt", fg: "rowFg", bg: "altRowBg" },
  { pair: "bodyHover", fg: "rowFg", bg: "hoverBg" },
  { pair: "selected", fg: "selectedFg", bg: "selectedBg" },
  { pair: "summary", fg: "summaryFg", bg: "summaryBg" },
];

export function validateAppearance(
  appearance: TableAppearance,
): ContrastPairReport[] {
  return CONTRAST_PAIRS.map(({ pair, fg, bg }) => {
    const fgValue = String(appearance[fg]);
    const bgValue = String(appearance[bg]);
    const ratio = contrastRatio(fgValue, bgValue);
    return {
      pair,
      fg: fgValue,
      bg: bgValue,
      ratio: Math.round(ratio * 100) / 100,
      pass: ratio >= 4.5,
      suggestedFg: suggestForeground(bgValue),
    };
  });
}

// ---------------------------------------------------------------------------
// Resolver: appearance + theme context -> antd tokens + CSS variables
// ---------------------------------------------------------------------------

export type ResolvedTableTheme = {
  appearance: TableAppearance;
  densitySize: "small" | "middle" | "large";
  antdTokens: {
    headerBg: string;
    headerColor: string;
    rowHoverBg: string;
    rowSelectedBg: string;
    borderColor: string;
    cellPaddingBlock: number;
    cellPaddingInline: number;
  };
  cssVars: Record<string, string>;
  contrastReports: ContrastPairReport[];
};

export function resolveTableAppearance(
  input: Partial<TableAppearance> | null | undefined,
  opts: {
    dark: boolean;
    /** When true, failing foregrounds are auto-fixed to a readable color. */
    enforceContrast?: boolean;
  },
): ResolvedTableTheme {
  const base = opts.dark ? DARK_BASE : LIGHT_BASE;
  const appearance = normalizeTableAppearance({ ...base, ...(input ?? {}) });

  // Accessibility constraint layer: guarantee ≥4.5:1 on text pairs by
  // swapping failing foregrounds for the best-contrast suggestion.
  const reports = validateAppearance(appearance);
  if (opts.enforceContrast !== false) {
    for (const report of reports) {
      if (report.pass) continue;
      const entry = CONTRAST_PAIRS.find((p) => p.pair === report.pair);
      if (entry) {
        (appearance as unknown as Record<string, unknown>)[entry.fg] =
          report.suggestedFg;
      }
    }
  }

  const densitySize =
    appearance.density === "compact"
      ? "small"
      : appearance.density === "comfortable"
        ? "large"
        : "middle";

  const cssVars: Record<string, string> = {
    "--ta-header-bg": appearance.headerBg,
    "--ta-header-fg": appearance.headerFg,
    "--ta-header-font-size": `${appearance.headerFontSize}px`,
    "--ta-header-font-weight": String(
      appearance.headerBold
        ? Math.max(appearance.headerFontWeight, 600)
        : appearance.headerFontWeight,
    ),
    "--ta-header-pad-block": `${appearance.headerPaddingBlock}px`,
    "--ta-group-bg": appearance.groupHeaderBg,
    "--ta-group-fg": appearance.groupHeaderFg,
    "--ta-row-bg": appearance.rowBg,
    "--ta-row-fg": appearance.rowFg,
    "--ta-row-alt-bg": appearance.altRowBg,
    "--ta-hover-bg": appearance.hoverBg,
    "--ta-selected-bg": appearance.selectedBg,
    "--ta-selected-fg": appearance.selectedFg,
    "--ta-expanded-bg": appearance.expandedBg,
    "--ta-summary-bg": appearance.summaryBg,
    "--ta-summary-fg": appearance.summaryFg,
    "--ta-border": appearance.borderColor,
    "--ta-divider": appearance.dividerColor,
    "--ta-body-font-size": `${appearance.bodyFontSize}px`,
    "--ta-body-font-weight": String(appearance.bodyFontWeight),
    "--ta-numeric-font-weight": String(appearance.numericFontWeight),
    "--ta-line-height": String(appearance.lineHeight),
    "--ta-cell-pad-block": `${appearance.rowPaddingBlock}px`,
    "--ta-cell-pad-inline": `${appearance.rowPaddingInline}px`,
  };

  return {
    appearance,
    densitySize,
    antdTokens: {
      headerBg: appearance.headerBg,
      headerColor: appearance.headerFg,
      rowHoverBg: appearance.hoverHighlight
        ? appearance.hoverBg
        : appearance.rowBg,
      rowSelectedBg: appearance.selectedHighlight
        ? appearance.selectedBg
        : "transparent",
      borderColor: appearance.borderColor,
      cellPaddingBlock: appearance.rowPaddingBlock,
      cellPaddingInline: appearance.rowPaddingInline,
    },
    cssVars,
    contrastReports: reports,
  };
}

/** Merge a per-table override over the saved appearance. */
export function mergeAppearance(
  base: TableAppearance,
  override?: Partial<TableAppearance>,
): TableAppearance {
  return normalizeTableAppearance({ ...base, ...(override ?? {}) });
}
