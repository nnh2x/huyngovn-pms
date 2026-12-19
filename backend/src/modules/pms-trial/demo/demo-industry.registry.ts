/**
 * Configurable industry profiles. The engine looks profiles up by code;
 * adding an industry does not require a change to the provisioning pipeline.
 * Word banks are only used when AI is unavailable — they are not a fixed SKU catalog.
 */
export type IndustryCode =
  | 'FMCG'
  | 'INDUSTRIAL_SUPPLIES'
  | 'EQUIPMENT'
  | 'OFFICE_SUPPLIES'
  | 'IT_EQUIPMENT'
  | 'CONSTRUCTION'
  | 'OTHER';

export type IndustryProfile = {
  code: IndustryCode;
  name: string;
  purchaseFrequency: 'high' | 'medium' | 'low';
  unitPriceMin: number;
  unitPriceMax: number;
  qtyMin: number;
  qtyMax: number;
  nouns: string[];
  qualifiers: string[];
  supplierStems: string[];
  departmentNames: string[];
};

export const DEMO_INDUSTRIES: IndustryProfile[] = [
  {
    code: 'FMCG',
    name: 'Fast-Moving Consumer Goods',
    purchaseFrequency: 'high',
    unitPriceMin: 12_000,
    unitPriceMax: 480_000,
    qtyMin: 20,
    qtyMax: 400,
    nouns: [
      'drinking water',
      'sparkling drink',
      'instant noodles',
      'cooking oil',
      'snack pack',
      'laundry liquid',
      'shampoo',
      'carton box',
      'shrink film',
      'pallet wrap',
    ],
    qualifiers: [
      'family',
      'export',
      'seasonal',
      'value',
      'premium',
      'regional',
    ],
    supplierStems: [
      'Delta Foods',
      'Saigon Pack',
      'Mekong Beverage',
      'Lotus FMCG',
    ],
    departmentNames: [
      'Sales',
      'Distribution',
      'Production',
      'Marketing',
      'Quality',
    ],
  },
  {
    code: 'INDUSTRIAL_SUPPLIES',
    name: 'Industrial supplies',
    purchaseFrequency: 'medium',
    unitPriceMin: 80_000,
    unitPriceMax: 8_500_000,
    qtyMin: 2,
    qtyMax: 80,
    nouns: [
      'bearing',
      'v-belt',
      'industrial lubricant',
      'safety glove',
      'circuit breaker',
      'seal kit',
      'filter cartridge',
      'welding rod',
    ],
    qualifiers: [
      'plant-A',
      'maintenance',
      'critical',
      'standard',
      'heavy-duty',
    ],
    supplierStems: ['An Phat MRO', 'Viet Mech', 'Harbor Parts', 'Kim Khi Co'],
    departmentNames: [
      'Maintenance',
      'Production',
      'EHS',
      'Engineering',
      'Warehouse',
    ],
  },
  {
    code: 'EQUIPMENT',
    name: 'Machinery and equipment',
    purchaseFrequency: 'low',
    unitPriceMin: 4_500_000,
    unitPriceMax: 180_000_000,
    qtyMin: 1,
    qtyMax: 4,
    nouns: [
      'air compressor',
      'forklift',
      'inspection bench',
      'conveyor module',
      'packaging machine',
      'generator set',
    ],
    qualifiers: ['line-2', 'capex', 'spare', 'refurbished-grade', 'new'],
    supplierStems: ['Atlas Motion', 'Dong Nai Equipment', 'Pacific Plant'],
    departmentNames: [
      'Engineering',
      'Capex',
      'Operations',
      'Quality',
      'Projects',
    ],
  },
  {
    code: 'OFFICE_SUPPLIES',
    name: 'Office supplies',
    purchaseFrequency: 'medium',
    unitPriceMin: 15_000,
    unitPriceMax: 2_200_000,
    qtyMin: 5,
    qtyMax: 120,
    nouns: [
      'copy paper',
      'toner cartridge',
      'desk chair',
      'notebook set',
      'whiteboard marker',
      'archive box',
    ],
    qualifiers: ['HQ', 'branch', 'recycled', 'standard'],
    supplierStems: ['Office Lane', 'Paperhouse', 'City Stationery'],
    departmentNames: ['Administration', 'Finance', 'HR', 'Facilities', 'Legal'],
  },
  {
    code: 'IT_EQUIPMENT',
    name: 'Technology equipment',
    purchaseFrequency: 'low',
    unitPriceMin: 450_000,
    unitPriceMax: 42_000_000,
    qtyMin: 1,
    qtyMax: 20,
    nouns: [
      'laptop',
      'monitor',
      'network switch',
      'access point',
      'ssd',
      'docking station',
    ],
    qualifiers: ['standard', 'developer', 'warehouse', 'spare'],
    supplierStems: ['Bytehouse', 'Cloudline VN', 'Nexus Devices'],
    departmentNames: ['IT', 'Security', 'Finance', 'Operations', 'Projects'],
  },
  {
    code: 'CONSTRUCTION',
    name: 'Construction materials',
    purchaseFrequency: 'medium',
    unitPriceMin: 90_000,
    unitPriceMax: 16_000_000,
    qtyMin: 4,
    qtyMax: 200,
    nouns: [
      'cement bag',
      'rebar',
      'plywood sheet',
      'safety helmet',
      'electrical cable',
      'paint pail',
    ],
    qualifiers: ['site-1', 'structural', 'finishing', 'temporary'],
    supplierStems: ['Red River Materials', 'SiteSupply', 'Ha Noi Build'],
    departmentNames: ['Site', 'Procurement', 'QS', 'HSE', 'Engineering'],
  },
  {
    code: 'OTHER',
    name: 'Other',
    purchaseFrequency: 'medium',
    unitPriceMin: 40_000,
    unitPriceMax: 6_000_000,
    qtyMin: 1,
    qtyMax: 60,
    nouns: [
      'operating supply',
      'contracted service kit',
      'spare component',
      'packaging unit',
      'consumable',
    ],
    qualifiers: ['core', 'seasonal', 'project', 'standard'],
    supplierStems: ['General Supply Co', 'Regional Vendor', 'Trade Partner'],
    departmentNames: [
      'Operations',
      'Procurement',
      'Finance',
      'Admin',
      'Projects',
    ],
  },
];

const BY_CODE = new Map(DEMO_INDUSTRIES.map((row) => [row.code, row]));

export function listDemoIndustries(): Array<{ code: string; name: string }> {
  return DEMO_INDUSTRIES.map(({ code, name }) => ({ code, name }));
}

export function resolveIndustry(code: string | undefined): IndustryProfile {
  const normalized = (code ?? '').trim().toUpperCase();
  return BY_CODE.get(normalized as IndustryCode) ?? BY_CODE.get('OTHER')!;
}

export function isKnownIndustry(code: string): boolean {
  return BY_CODE.has(code.trim().toUpperCase() as IndustryCode);
}
