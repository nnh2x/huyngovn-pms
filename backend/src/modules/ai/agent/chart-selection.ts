import type { ChartType } from './agent.types';

/**
 * Deterministic chart heuristics (defaults, not hard limits):
 * 1 supplier -> detailed line; 2-5 -> multi-series line;
 * 6-10 -> line over the top suppliers; 11-20 -> heatmap;
 * >20 -> heatmap/ranking. Shipping comparisons always get their
 * own horizontal bar so small fees stay visible.
 */
export function selectChartType(input: {
  supplierCount: number;
  metric?: string;
  intent?: string;
}): ChartType {
  const metric = input.metric ?? '';
  const intent = (input.intent ?? '').toLowerCase();
  if (
    intent.includes('heatmap') ||
    intent.includes('bản đồ') ||
    intent.includes('ban do')
  ) {
    return 'heatmap';
  }
  if (
    metric === 'shipping' ||
    intent.includes('shipping') ||
    intent.includes('vận chuyển') ||
    intent.includes('van chuyen')
  ) {
    return 'horizontal_bar';
  }
  if (
    intent.includes('breakdown') ||
    intent.includes('cơ cấu') ||
    intent.includes('co cau')
  ) {
    return 'stacked_bar';
  }
  if (
    intent.includes('saving') ||
    intent.includes('tiết kiệm') ||
    intent.includes('tiet kiem')
  ) {
    return 'waterfall';
  }
  if (input.supplierCount <= 1) return 'line';
  if (input.supplierCount <= 10) return 'line';
  return 'heatmap';
}
