import { selectChartType } from './chart-selection';

describe('selectChartType', () => {
  it('uses line charts up to 10 suppliers', () => {
    expect(selectChartType({ supplierCount: 1 })).toBe('line');
    expect(selectChartType({ supplierCount: 5 })).toBe('line');
    expect(selectChartType({ supplierCount: 10 })).toBe('line');
  });

  it('uses heatmap above 10 suppliers', () => {
    expect(selectChartType({ supplierCount: 11 })).toBe('heatmap');
    expect(selectChartType({ supplierCount: 100 })).toBe('heatmap');
  });

  it('gives shipping its own horizontal bar', () => {
    expect(selectChartType({ supplierCount: 3, metric: 'shipping' })).toBe(
      'horizontal_bar',
    );
  });

  it('maps savings intent to waterfall and breakdown to stacked bar', () => {
    expect(
      selectChartType({ supplierCount: 4, intent: 'savings analysis' }),
    ).toBe('waterfall');
    expect(
      selectChartType({ supplierCount: 4, intent: 'cost breakdown' }),
    ).toBe('stacked_bar');
  });
});
