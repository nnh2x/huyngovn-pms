import type { ItemMaster } from '../../database/entities/item-master.entity';

/** Frozen item attributes for PR line references. */
export type ItemSnapshot = Pick<
  ItemMaster,
  'id' | 'itemCode' | 'name' | 'itemType' | 'defaultUomCode' | 'defaultTaxRate'
> & { categoryId: string | null };

export function toItemSnapshot(item: ItemMaster): ItemSnapshot {
  return {
    id: item.id,
    itemCode: item.itemCode,
    name: item.name,
    itemType: item.itemType,
    categoryId: item.categoryId,
    defaultUomCode: item.defaultUomCode,
    defaultTaxRate: item.defaultTaxRate,
  };
}
