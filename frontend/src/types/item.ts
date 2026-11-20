export type ItemMaster = {
  id: string;
  itemCode: string;
  name: string;
  itemType: 'goods' | 'service';
  categoryId: string | null;
  defaultUomCode: string | null;
  defaultTaxRate: string | null;
  nonCatalogRequest: boolean;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
};

export type ItemCategory = {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
};