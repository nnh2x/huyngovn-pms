import {
  BLUEPRINT_VERSION,
  GENERATOR_VERSION,
  clampBusinessDate,
  historicalYears,
  type DemoBlueprint,
  type DemoScenario,
  type NormalizedRequest,
  type ScenarioKind,
  mulberry32,
} from './demo-blueprint';
import type { IndustryProfile } from './demo-industry.registry';

const CITIES = [
  'Ha Noi',
  'Ho Chi Minh City',
  'Da Nang',
  'Hai Phong',
  'Can Tho',
];

const KIND_CYCLE: ScenarioKind[] = [
  'direct_po',
  'rfq_awarded',
  'rfq_open',
  'rfq_declined',
  'pr_rejected',
  'pr_cancelled',
  'pr_draft',
  'pr_pending',
  'emergency',
  'direct_po',
  'rfq_awarded',
  'direct_po',
];

type CatalogDraft = {
  companyName?: string;
  description?: string;
  operatingModel?: string;
  city?: string;
  categories?: Array<{ code?: string; name?: string }>;
  units?: Array<{ code?: string; name?: string }>;
  items?: Array<{
    itemCode?: string;
    name?: string;
    categoryCode?: string;
    uomCode?: string;
    unitPrice?: number;
    taxRate?: number;
    specs?: string;
  }>;
  suppliers?: Array<{
    code?: string;
    legalName?: string;
    city?: string;
    onTimeRate?: number;
    priceFactor?: number;
  }>;
  departments?: Array<{ code?: string; name?: string }>;
  locations?: Array<{ code?: string; name?: string; city?: string }>;
};

function pick<T>(rand: () => number, rows: T[]): T {
  return rows[Math.floor(rand() * rows.length) % rows.length];
}

function code(prefix: string, index: number): string {
  return `${prefix}-${String(index + 1).padStart(3, '0')}`;
}

function fakeTaxId(rand: () => number): string {
  let out = '8';
  for (let i = 0; i < 9; i += 1) out += String(Math.floor(rand() * 10));
  return out;
}

function clampPrice(profile: IndustryProfile, value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return profile.unitPriceMin;
  }
  return Math.round(
    Math.min(profile.unitPriceMax, Math.max(profile.unitPriceMin, value)),
  );
}

function synthesizeCatalog(input: NormalizedRequest): CatalogDraft {
  const rand = mulberry32(`${input.seed}:catalog`);
  const primary = input.profiles[0];
  const departments = Array.from(
    { length: input.volume.departments },
    (_, i) => ({
      code: code('DEP', i),
      name: primary.departmentNames[i % primary.departmentNames.length],
    }),
  );
  const categories = input.profiles.slice(0, 4).map((profile, i) => ({
    code: code('CAT', i),
    name: profile.name,
  }));
  const units = [
    { code: 'EA', name: 'Each' },
    { code: 'BOX', name: 'Box' },
    { code: 'SET', name: 'Set' },
  ];
  const items = Array.from({ length: input.volume.items }, (_, i) => {
    const profile = input.profiles[i % input.profiles.length];
    const span = profile.unitPriceMax - profile.unitPriceMin;
    return {
      itemCode: code('ITM', i),
      name: `${pick(rand, profile.qualifiers)} ${pick(rand, profile.nouns)} ${i + 1}`,
      categoryCode: categories[i % categories.length].code,
      uomCode: units[i % units.length].code,
      unitPrice: Math.round(profile.unitPriceMin + rand() * span),
      taxRate: rand() > 0.85 ? 8 : 10,
      specs: `${profile.code} fictional spec ${i + 1}`,
    };
  });
  const suppliers = Array.from({ length: input.volume.suppliers }, (_, i) => {
    const profile = input.profiles[i % input.profiles.length];
    return {
      code: code('SUP', i),
      legalName: `${pick(rand, profile.supplierStems)} ${i + 1} Co.`,
      city: CITIES[i % CITIES.length],
      onTimeRate: Math.round(78 + rand() * 20),
      priceFactor: Math.round((0.9 + rand() * 0.28) * 100) / 100,
    };
  });
  const locations = Array.from({ length: input.volume.locations }, (_, i) => ({
    code: code('LOC', i),
    name: `${CITIES[i % CITIES.length]} site ${i + 1}`,
    city: CITIES[i % CITIES.length],
  }));
  return {
    companyName: input.companyName,
    description:
      input.businessDescription ??
      input.industryOther ??
      `Fictional ${primary.name} buyer used only for a product demo.`,
    operatingModel: `${input.companySize} ${primary.name} procurement operation`,
    city: 'Ha Noi',
    categories,
    units,
    items,
    suppliers,
    departments,
    locations,
  };
}

function asCatalog(raw: unknown, input: NormalizedRequest): CatalogDraft {
  if (!raw || typeof raw !== 'object') return synthesizeCatalog(input);
  return { ...synthesizeCatalog(input), ...(raw as CatalogDraft) };
}

export function buildBlueprint(
  input: NormalizedRequest,
  rawCatalog: unknown,
  source: 'ai' | 'fallback',
): DemoBlueprint {
  const rand = mulberry32(`${input.seed}:plan`);
  const draft = asCatalog(source === 'ai' ? rawCatalog : null, input);
  const primary = input.profiles[0];
  const categories = (draft.categories ?? [])
    .filter((row) => row.code && row.name)
    .slice(0, 8)
    .map((row) => ({ code: String(row.code), name: String(row.name) }));
  if (!categories.length) {
    categories.push({ code: 'CAT-001', name: primary.name });
  }
  const units = (draft.units ?? [])
    .filter((row) => row.code && row.name)
    .slice(0, 6)
    .map((row) => ({
      code: String(row.code).slice(0, 16),
      name: String(row.name),
    }));
  if (!units.length) units.push({ code: 'EA', name: 'Each' });
  const departments = (draft.departments ?? [])
    .filter((row) => row.name)
    .slice(0, input.volume.departments)
    .map((row, i) => ({
      code: String(row.code || code('DEP', i)).slice(0, 32),
      name: String(row.name).slice(0, 120),
    }));
  while (departments.length < Math.min(3, input.volume.departments)) {
    departments.push({
      code: code('DEP', departments.length),
      name: primary.departmentNames[
        departments.length % primary.departmentNames.length
      ],
    });
  }
  const locations = (draft.locations ?? [])
    .filter((row) => row.name)
    .slice(0, input.volume.locations)
    .map((row, i) => ({
      code: String(row.code || code('LOC', i)).slice(0, 32),
      name: String(row.name).slice(0, 120),
      city: String(row.city || CITIES[i % CITIES.length]),
      address: `Fictional delivery address ${i + 1}, ${row.city || 'Ha Noi'}`,
    }));
  while (locations.length < input.volume.locations) {
    const i = locations.length;
    locations.push({
      code: code('LOC', i),
      name: `${CITIES[i % CITIES.length]} warehouse`,
      city: CITIES[i % CITIES.length],
      address: `Fictional delivery address ${i + 1}`,
    });
  }
  const items = (draft.items ?? [])
    .filter((row) => row.name)
    .slice(0, input.volume.items)
    .map((row, i) => {
      const profile = input.profiles[i % input.profiles.length];
      return {
        itemCode: String(row.itemCode || code('ITM', i)).slice(0, 32),
        name: String(row.name).slice(0, 180),
        categoryCode: categories.some((c) => c.code === row.categoryCode)
          ? String(row.categoryCode)
          : categories[i % categories.length].code,
        uomCode: units.some((u) => u.code === row.uomCode)
          ? String(row.uomCode)
          : units[i % units.length].code,
        unitPrice: clampPrice(profile, Number(row.unitPrice)),
        taxRate: row.taxRate === 8 || row.taxRate === 10 ? row.taxRate : 10,
        specs: String(
          row.specs || `${profile.code} fictional specification`,
        ).slice(0, 240),
      };
    });
  const synthesized = synthesizeCatalog(input);
  while (items.length < Math.min(6, input.volume.items)) {
    const extra = synthesized.items?.[items.length];
    if (!extra?.name || !extra.itemCode) break;
    items.push({
      itemCode: extra.itemCode,
      name: extra.name,
      categoryCode: categories[0].code,
      uomCode: units[0].code,
      unitPrice: clampPrice(primary, Number(extra.unitPrice)),
      taxRate: 10,
      specs: extra.specs ?? 'fictional specification',
    });
  }
  const suppliers = (draft.suppliers ?? [])
    .filter((row) => row.legalName)
    .slice(0, input.volume.suppliers)
    .map((row, i) => ({
      code: String(row.code || code('SUP', i)).slice(0, 32),
      legalName: String(row.legalName).replace(/@/g, '').slice(0, 180),
      taxId: fakeTaxId(rand),
      city: String(row.city || CITIES[i % CITIES.length]),
      address: `Fictional supplier address ${i + 1}`,
      onTimeRate: Math.min(
        99,
        Math.max(60, Math.round(Number(row.onTimeRate) || 88)),
      ),
      priceFactor: Math.min(1.35, Math.max(0.85, Number(row.priceFactor) || 1)),
      paymentTermCode: i % 3 === 0 ? 'NET15' : i % 3 === 1 ? 'NET30' : 'NET45',
    }));
  while (suppliers.length < Math.min(3, input.volume.suppliers)) {
    const i = suppliers.length;
    const stem = synthesized.suppliers?.[i];
    suppliers.push({
      code: code('SUP', i),
      legalName: stem?.legalName ?? `Fictional Supplier ${i + 1} Co.`,
      taxId: fakeTaxId(rand),
      city: CITIES[i % CITIES.length],
      address: `Fictional supplier address ${i + 1}`,
      onTimeRate: 86,
      priceFactor: 1,
      paymentTermCode: 'NET30',
    });
  }

  const years = historicalYears(input.now, input.historicalYears);
  const annualBudget =
    input.annualBudget ??
    Math.round(
      items.reduce((sum, item) => sum + item.unitPrice, 0) *
        (input.companySize === 'enterprise' ? 80 : 24),
    );
  const scenarios = planScenarios(input, {
    items,
    suppliers,
    departments,
    locations,
    years,
    rand,
  });

  return {
    version: BLUEPRINT_VERSION,
    generatorVersion: GENERATOR_VERSION,
    seed: input.seed,
    source,
    industryCodes: input.industries,
    company: {
      name: (
        input.companyName ||
        draft.companyName ||
        'PMS Demo Company'
      ).slice(0, 180),
      description: String(
        draft.description ||
          input.businessDescription ||
          'Fictional company generated for a product demo.',
      ).slice(0, 500),
      taxId: fakeTaxId(rand),
      city: String(draft.city || 'Ha Noi'),
      country: input.country,
      currency: input.currency,
      operatingModel: String(
        draft.operatingModel || `${input.companySize} procurement operation`,
      ).slice(0, 240),
    },
    departments,
    branches: locations
      .slice(0, Math.min(3, locations.length))
      .map((row, i) => ({
        code: code('BR', i),
        name: row.name,
        city: row.city,
      })),
    categories,
    units,
    items,
    suppliers,
    locations,
    paymentTerms: [
      { code: 'NET15', name: 'Net 15 days', days: 15 },
      { code: 'NET30', name: 'Net 30 days', days: 30 },
      { code: 'NET45', name: 'Net 45 days', days: 45 },
    ],
    deliveryTerms: [
      { code: 'DAP15', name: 'Delivered in 15 days', leadTimeDays: 15 },
      { code: 'DAP30', name: 'Delivered in 30 days', leadTimeDays: 30 },
      { code: 'DAP60', name: 'Delivered in 60 days', leadTimeDays: 60 },
    ],
    annualBudget,
    growthRate: 0.08,
    years,
    scenarios,
    coverageNotes: [
      'Master data, budgets, PR, RFQ, quotations, PO, goods receipts and invoices are generated.',
      'Approval inbox instances, information surveys, payments and goods returns are not fabricated.',
      'Derived totals are calculated by the backend, not by the model.',
    ],
  };
}

function planScenarios(
  input: NormalizedRequest,
  ctx: {
    items: DemoBlueprint['items'];
    suppliers: DemoBlueprint['suppliers'];
    departments: DemoBlueprint['departments'];
    locations: DemoBlueprint['locations'];
    years: number[];
    rand: () => number;
  },
): DemoScenario[] {
  const today = input.now;
  const currentYear = today.getUTCFullYear();
  const scenarios: DemoScenario[] = [];
  const rfqBudget = input.volume.rfqs;
  const poBudget = input.volume.purchaseOrders;
  let rfqUsed = 0;
  let poUsed = 0;
  for (let i = 0; i < input.volume.purchaseRequisitions; i += 1) {
    let kind = KIND_CYCLE[i % KIND_CYCLE.length];
    const needsRfq =
      kind === 'rfq_awarded' || kind === 'rfq_open' || kind === 'rfq_declined';
    const needsPo =
      kind === 'direct_po' || kind === 'rfq_awarded' || kind === 'emergency';
    if (needsRfq && rfqUsed >= rfqBudget) kind = 'direct_po';
    if (
      (kind === 'direct_po' ||
        kind === 'rfq_awarded' ||
        kind === 'emergency') &&
      poUsed >= poBudget
    ) {
      kind = i % 2 === 0 ? 'pr_draft' : 'pr_pending';
    }
    if (
      kind === 'rfq_awarded' ||
      kind === 'rfq_open' ||
      kind === 'rfq_declined'
    )
      rfqUsed += 1;
    if (kind === 'direct_po' || kind === 'rfq_awarded' || kind === 'emergency')
      poUsed += 1;

    const year = ctx.years[i % ctx.years.length];
    const month =
      1 +
      Math.floor(
        ctx.rand() * (year === currentYear ? today.getUTCMonth() + 1 : 12),
      );
    const day = 1 + Math.floor(ctx.rand() * 27);
    const date = clampBusinessDate(year, month, day, today);
    const yearIndex = Math.max(0, ctx.years.indexOf(year));
    const growth = 1 + yearIndex * 0.06;
    const lineCount = 1 + Math.floor(ctx.rand() * 3);
    const lines = Array.from({ length: lineCount }, (_, lineIndex) => {
      const item = ctx.items[(i + lineIndex) % ctx.items.length];
      const profile = input.profiles[(i + lineIndex) % input.profiles.length];
      const qty =
        profile.qtyMin +
        Math.floor(ctx.rand() * Math.max(1, profile.qtyMax - profile.qtyMin));
      return {
        itemCode: item.itemCode,
        quantity: Math.max(1, qty),
        unitPrice: Math.round(item.unitPrice * growth),
        taxRate: item.taxRate,
      };
    });
    const supplierCount = kind.startsWith('rfq') ? 2 + (i % 2) : 1;
    const supplierCodes = Array.from({ length: supplierCount }, (_, s) => {
      return ctx.suppliers[(i + s) % ctx.suppliers.length].code;
    });
    const uniqueSuppliers = [...new Set(supplierCodes)];
    scenarios.push({
      key: `SCN-${String(i + 1).padStart(4, '0')}`,
      kind,
      date,
      departmentCode: ctx.departments[i % ctx.departments.length].code,
      locationCode: ctx.locations[i % ctx.locations.length].code,
      lines,
      supplierCodes: uniqueSuppliers,
      awardedSupplierCode:
        kind === 'rfq_awarded' || kind === 'direct_po' || kind === 'emergency'
          ? uniqueSuppliers[0]
          : null,
      priority: kind === 'emergency' ? 'urgent' : 'normal',
    });
  }
  return scenarios;
}
