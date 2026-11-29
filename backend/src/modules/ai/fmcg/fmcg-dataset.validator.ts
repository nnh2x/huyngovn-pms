import { BadRequestException } from '@nestjs/common';

export type FmcgKpiBlock = {
  monthlyProcurementSpendVnd: number;
  activeSkuCount: number;
  avgGrossMarginPercent: number;
  topCategoryCode: string;
};

export type FmcgCategoryRow = {
  code: string;
  name: string;
};

export type FmcgUnitRow = {
  code: string;
  name: string;
};

export type FmcgItemRow = {
  itemCode: string;
  name: string;
  categoryCode: string;
  uomCode: string;
  unitPriceVnd: number;
  taxRatePercent: number;
  brand?: string;
  packSize?: string;
};

export type FmcgSupplierRow = {
  legalName: string;
  taxId: string;
  legalAddress: string;
};

export type FmcgGeneratedDataset = {
  meta: {
    companyName: string;
    industry: 'FMCG';
    currency: 'VND';
    locale: 'vi-VN';
    description: string;
  };
  categories: FmcgCategoryRow[];
  units: FmcgUnitRow[];
  items: FmcgItemRow[];
  suppliers: FmcgSupplierRow[];
  kpis: FmcgKpiBlock;
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function requireString(
  obj: Record<string, unknown>,
  key: string,
  maxLen: number,
): string {
  const v = obj[key];
  if (typeof v !== 'string' || !v.trim() || v.length > maxLen) {
    throw new BadRequestException(`Invalid field: ${key}`);
  }
  return v.trim();
}

function requireInt(
  obj: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
): number {
  const v = obj[key];
  if (typeof v !== 'number' || !Number.isFinite(v) || v % 1 !== 0) {
    throw new BadRequestException(`Invalid integer: ${key}`);
  }
  if (v < min || v > max) {
    throw new BadRequestException(`${key} out of range`);
  }
  return v;
}

export function validateFmcgDataset(raw: unknown): FmcgGeneratedDataset {
  if (!isRecord(raw)) {
    throw new BadRequestException('Dataset must be a JSON object');
  }

  const meta = raw.meta;
  if (!isRecord(meta) || meta.industry !== 'FMCG' || meta.currency !== 'VND') {
    throw new BadRequestException('Invalid meta block');
  }
  if (meta.locale !== 'vi-VN') {
    throw new BadRequestException('locale must be vi-VN');
  }

  const categories = raw.categories;
  const units = raw.units;
  const items = raw.items;
  const suppliers = raw.suppliers;
  const kpis = raw.kpis;

  if (
    !Array.isArray(categories) ||
    categories.length < 3 ||
    categories.length > 16
  ) {
    throw new BadRequestException('categories length must be 3–16');
  }
  if (!Array.isArray(units) || units.length < 2 || units.length > 8) {
    throw new BadRequestException('units length must be 2–8');
  }
  if (!Array.isArray(items) || items.length < 6 || items.length > 100) {
    throw new BadRequestException('items length must be 6–100');
  }
  if (
    !Array.isArray(suppliers) ||
    suppliers.length < 2 ||
    suppliers.length > 10
  ) {
    throw new BadRequestException('suppliers length must be 2–10');
  }
  if (!isRecord(kpis)) {
    throw new BadRequestException('kpis required');
  }

  const parsedCategories: FmcgCategoryRow[] = categories.map((row, i) => {
    if (!isRecord(row))
      throw new BadRequestException(`categories[${i}] invalid`);
    return {
      code: requireString(row, 'code', 64).toUpperCase(),
      name: requireString(row, 'name', 255),
    };
  });

  const parsedUnits: FmcgUnitRow[] = units.map((row, i) => {
    if (!isRecord(row)) throw new BadRequestException(`units[${i}] invalid`);
    return {
      code: requireString(row, 'code', 32).toUpperCase(),
      name: requireString(row, 'name', 255),
    };
  });

  const categoryCodes = new Set(parsedCategories.map((c) => c.code));
  const uomCodes = new Set(parsedUnits.map((u) => u.code));

  const parsedItems: FmcgItemRow[] = items.map((row, i) => {
    if (!isRecord(row)) throw new BadRequestException(`items[${i}] invalid`);
    const categoryCode = requireString(row, 'categoryCode', 64).toUpperCase();
    const uomCode = requireString(row, 'uomCode', 32).toUpperCase();
    if (!categoryCodes.has(categoryCode)) {
      throw new BadRequestException(`items[${i}] unknown categoryCode`);
    }
    if (!uomCodes.has(uomCode)) {
      throw new BadRequestException(`items[${i}] unknown uomCode`);
    }
    const taxRatePercent = requireInt(row, 'taxRatePercent', 0, 15);
    if (
      taxRatePercent !== 0 &&
      taxRatePercent !== 5 &&
      taxRatePercent !== 8 &&
      taxRatePercent !== 10
    ) {
      throw new BadRequestException(
        `items[${i}] taxRatePercent must be 0,5,8,10`,
      );
    }
    const unitPriceVnd = requireInt(row, 'unitPriceVnd', 1_000, 500_000_000);
    const item: FmcgItemRow = {
      itemCode: requireString(row, 'itemCode', 64),
      name: requireString(row, 'name', 255),
      categoryCode,
      uomCode,
      unitPriceVnd,
      taxRatePercent,
    };
    if (row.brand != null) {
      item.brand = requireString(row as Record<string, unknown>, 'brand', 128);
    }
    if (row.packSize != null) {
      item.packSize = requireString(
        row as Record<string, unknown>,
        'packSize',
        64,
      );
    }
    return item;
  });

  const parsedSuppliers: FmcgSupplierRow[] = suppliers.map((row, i) => {
    if (!isRecord(row))
      throw new BadRequestException(`suppliers[${i}] invalid`);
    const legalName =
      typeof row.legalName === 'string' && row.legalName.trim()
        ? row.legalName.trim()
        : typeof row.name === 'string' && row.name.trim()
          ? row.name.trim()
          : null;
    if (!legalName || legalName.length > 255) {
      throw new BadRequestException(`suppliers[${i}] legalName required`);
    }
    return {
      legalName,
      taxId: requireString(row, 'taxId', 32),
      legalAddress: requireString(row, 'legalAddress', 512),
    };
  });

  const monthlySpend = requireInt(
    kpis,
    'monthlyProcurementSpendVnd',
    100_000_000,
    900_000_000_000,
  );
  const activeSku = requireInt(kpis, 'activeSkuCount', 1, 100_000);
  const margin = requireInt(kpis, 'avgGrossMarginPercent', 1, 60);
  const topCategoryCode = requireString(
    kpis,
    'topCategoryCode',
    64,
  ).toUpperCase();
  if (!categoryCodes.has(topCategoryCode)) {
    throw new BadRequestException('kpis.topCategoryCode unknown');
  }
  if (activeSku !== parsedItems.length) {
    throw new BadRequestException(
      'kpis.activeSkuCount must equal items.length',
    );
  }

  return {
    meta: {
      companyName: requireString(meta, 'companyName', 255),
      industry: 'FMCG',
      currency: 'VND',
      locale: 'vi-VN',
      description: requireString(meta, 'description', 2000),
    },
    categories: parsedCategories,
    units: parsedUnits,
    items: parsedItems,
    suppliers: parsedSuppliers,
    kpis: {
      monthlyProcurementSpendVnd: monthlySpend,
      activeSkuCount: activeSku,
      avgGrossMarginPercent: margin,
      topCategoryCode,
    },
  };
}
