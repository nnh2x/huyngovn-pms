import { toItemSnapshot } from './item-snapshot';
import type { ItemMaster } from '../../database/entities/item-master.entity';

describe('item snapshot', () => {
  it('captures stable PR fields', () => {
    const item = {
      id: 'id-1',
      itemCode: 'SKU-1',
      name: 'Widget',
      itemType: 'goods',
      categoryId: null,
      defaultUomCode: 'EA',
      defaultTaxRate: '10.00',
    } as ItemMaster;
    const snap = toItemSnapshot(item);
    expect(snap.itemCode).toBe('SKU-1');
    expect(snap.name).toBe('Widget');
  });
});
