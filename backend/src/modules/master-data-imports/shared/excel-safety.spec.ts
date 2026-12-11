import { safeExcelValue } from './excel-safety';

describe('safeExcelValue', () => {
  it.each(['=1+1', '+SUM(A1:A2)', '@cmd', '-2+3', '  =1+1'])(
    'prefixes formula-like string %s before writing an Excel cell',
    (value) => expect(safeExcelValue(value)).toBe(`'${value}`),
  );

  it('preserves numeric cells and ordinary text', () => {
    expect(safeExcelValue(42)).toBe(42);
    expect(safeExcelValue('Item A')).toBe('Item A');
  });
});
