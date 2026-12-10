import type { ItemType } from './enums';

export type ItemMaster = {
  id: string;
  itemCode: string;
  name: string;
  itemType: ItemType;
  categoryId: string | null;
  categoryIds?: string[];
  defaultUomCode: string | null;
  defaultTaxRate: string | null;
  technicalSpecs?: Record<string, unknown> | null;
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
