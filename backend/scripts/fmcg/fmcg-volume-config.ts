export const FMCG_MAX_ITEMS = 100;
export const FMCG_MAX_PR_LINES = 100;
export const FMCG_MAX_EXTRA_DRAFT_PRS = 99;

export type FmcgVolumeConfig = {
  itemCount: number;
  prLineCount: number;
  extraDraftPrs: number;
};

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function resolveFmcgVolumeConfig(
  env: NodeJS.ProcessEnv = process.env,
): FmcgVolumeConfig {
  const defaults =
    env.PMS_SEED_SCENARIO === 'fmcg-volume-v1'
      ? { itemCount: 100, prLineCount: 100, extraDraftPrs: 99 }
      : { itemCount: 12, prLineCount: 2, extraDraftPrs: 0 };

  return {
    itemCount: clampInt(
      Number(env.PMS_FMCG_ITEM_COUNT ?? defaults.itemCount),
      6,
      FMCG_MAX_ITEMS,
      defaults.itemCount,
    ),
    prLineCount: clampInt(
      Number(env.PMS_FMCG_PR_LINE_COUNT ?? defaults.prLineCount),
      2,
      FMCG_MAX_PR_LINES,
      defaults.prLineCount,
    ),
    extraDraftPrs: clampInt(
      Number(env.PMS_FMCG_EXTRA_DRAFT_PRS ?? defaults.extraDraftPrs),
      0,
      FMCG_MAX_EXTRA_DRAFT_PRS,
      defaults.extraDraftPrs,
    ),
  };
}

export function buildPrLinePricing(lineIndex: number): {
  quantity: string;
  unitPrice: string;
  amount: string;
} {
  const quantity = '10.0000';
  const unitPrice = (285_000 + (lineIndex % 20) * 12_000).toFixed(2);
  const amount = (Number(quantity) * Number(unitPrice)).toFixed(2);
  return { quantity, unitPrice, amount };
}