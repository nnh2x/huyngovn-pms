import type { FmcgGeneratedDataset } from '../../src/modules/ai/fmcg/fmcg-dataset.validator';

const MAX_ITEMS = 100;

export function clampFmcgItemCount(value: number): number {
  if (!Number.isFinite(value)) return 12;
  return Math.min(MAX_ITEMS, Math.max(6, Math.round(value)));
}

/** Clone curated items deterministically up to `targetCount` (≤100). */
export function expandFmcgDatasetItems(
  dataset: FmcgGeneratedDataset,
  targetCount: number,
): FmcgGeneratedDataset {
  const count = clampFmcgItemCount(targetCount);
  if (dataset.items.length >= count) {
    return {
      ...dataset,
      items: dataset.items.slice(0, count),
      kpis: {
        ...dataset.kpis,
        activeSkuCount: count,
      },
    };
  }
  const base = dataset.items;
  const categories = dataset.categories.map((c) => c.code);
  const units = dataset.units.map((u) => u.code);
  const items = [...base];
  for (let i = base.length; i < count; i += 1) {
    const src = base[i % base.length];
    const suffix = String(i + 1).padStart(3, '0');
    const cat = categories[i % categories.length];
    const uom = units[i % units.length];
    const priceDelta = (i % 25) * 11_000;
    items.push({
      itemCode: `FMCG-${cat}-${suffix}`,
      name: `${src.name} (lô ${suffix})`,
      categoryCode: cat,
      uomCode: uom,
      unitPriceVnd: Math.max(15_000, src.unitPriceVnd + priceDelta),
      taxRatePercent: src.taxRatePercent,
      brand: src.brand,
      packSize: src.packSize,
    });
  }
  const spend = items.reduce((acc, row) => acc + row.unitPriceVnd * 120, 0);
  return {
    ...dataset,
    items,
    kpis: {
      ...dataset.kpis,
      activeSkuCount: count,
      monthlyProcurementSpendVnd: Math.max(
        dataset.kpis.monthlyProcurementSpendVnd,
        spend,
      ),
    },
  };
}