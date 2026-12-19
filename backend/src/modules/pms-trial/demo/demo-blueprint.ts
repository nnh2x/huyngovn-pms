import { createHash } from 'node:crypto';
import {
  resolveIndustry,
  type IndustryProfile,
} from './demo-industry.registry';
import {
  clampHistoricalYears,
  normalizeCompanySize,
  normalizeVolume,
  volumePlan,
  type CompanySize,
  type DataVolume,
  type VolumePlan,
} from './demo-volume';

export const BLUEPRINT_VERSION = 1 as const;
export const GENERATOR_VERSION = 'demo-gen-v1';

export type ScenarioKind =
  | 'direct_po'
  | 'rfq_awarded'
  | 'rfq_open'
  | 'rfq_declined'
  | 'pr_rejected'
  | 'pr_cancelled'
  | 'pr_draft'
  | 'pr_pending'
  | 'emergency';

export type DemoScenarioLine = {
  itemCode: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
};

export type DemoScenario = {
  key: string;
  kind: ScenarioKind;
  date: string;
  departmentCode: string;
  locationCode: string;
  lines: DemoScenarioLine[];
  supplierCodes: string[];
  awardedSupplierCode: string | null;
  priority: 'normal' | 'urgent';
};

export type DemoBlueprint = {
  version: typeof BLUEPRINT_VERSION;
  generatorVersion: string;
  seed: string;
  source: 'ai' | 'fallback';
  industryCodes: string[];
  company: {
    name: string;
    description: string;
    taxId: string;
    city: string;
    country: string;
    currency: string;
    operatingModel: string;
  };
  departments: Array<{ code: string; name: string }>;
  branches: Array<{ code: string; name: string; city: string }>;
  categories: Array<{ code: string; name: string }>;
  units: Array<{ code: string; name: string }>;
  items: Array<{
    itemCode: string;
    name: string;
    categoryCode: string;
    uomCode: string;
    unitPrice: number;
    taxRate: number;
    specs: string;
  }>;
  suppliers: Array<{
    code: string;
    legalName: string;
    taxId: string;
    city: string;
    address: string;
    onTimeRate: number;
    priceFactor: number;
    paymentTermCode: string;
  }>;
  locations: Array<{
    code: string;
    name: string;
    city: string;
    address: string;
  }>;
  paymentTerms: Array<{ code: string; name: string; days: number }>;
  deliveryTerms: Array<{ code: string; name: string; leadTimeDays: number }>;
  annualBudget: number;
  growthRate: number;
  years: number[];
  scenarios: DemoScenario[];
  coverageNotes: string[];
};

export type BlueprintRequest = {
  seed: string;
  companyName?: string;
  customerName?: string;
  industries: string[];
  industryOther?: string;
  companySize?: string;
  businessDescription?: string;
  dataVolume?: string;
  historicalYears?: number;
  annualBudget?: number;
  currency?: string;
  country?: string;
  additionalInstructions?: string;
  now?: Date;
};

export type NormalizedRequest = {
  seed: string;
  companyName?: string;
  industries: string[];
  industryOther?: string;
  companySize: CompanySize;
  businessDescription?: string;
  dataVolume: DataVolume;
  historicalYears: number;
  annualBudget?: number;
  currency: string;
  country: string;
  additionalInstructions?: string;
  now: Date;
  volume: VolumePlan;
  profiles: IndustryProfile[];
};

export function normalizeRequest(input: BlueprintRequest): NormalizedRequest {
  const industries = (
    input.industries.length ? input.industries : ['FMCG']
  ).map((code) => code.trim().toUpperCase());
  const dataVolume = normalizeVolume(input.dataVolume);
  return {
    seed: input.seed,
    companyName: input.companyName?.trim() || undefined,
    industries,
    industryOther: input.industryOther?.trim() || undefined,
    companySize: normalizeCompanySize(input.companySize),
    businessDescription: input.businessDescription?.trim() || undefined,
    dataVolume,
    historicalYears: clampHistoricalYears(input.historicalYears),
    annualBudget:
      input.annualBudget && input.annualBudget > 0
        ? Math.round(input.annualBudget)
        : undefined,
    currency:
      (input.currency ?? 'VND').trim().toUpperCase().slice(0, 3) || 'VND',
    country: (input.country ?? 'VN').trim().toUpperCase().slice(0, 2) || 'VN',
    additionalInstructions: input.additionalInstructions?.trim() || undefined,
    now: input.now ?? new Date(),
    volume: volumePlan(dataVolume),
    profiles: industries.map((code) => resolveIndustry(code)),
  };
}

export function mulberry32(seed: string): () => number {
  let state = createHash('sha256').update(seed).digest().readUInt32BE(0) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function money(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function historicalYears(now: Date, count: number): number[] {
  const current = now.getUTCFullYear();
  return Array.from(
    { length: count },
    (_, index) => current - (count - 1 - index),
  );
}

export function clampBusinessDate(
  year: number,
  month: number,
  day: number,
  today: Date,
): string {
  const candidate = new Date(Date.UTC(year, month - 1, day));
  const end = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );
  if (candidate.getTime() > end.getTime()) return isoDate(end);
  return isoDate(candidate);
}

const COMPLETED_KINDS = new Set<ScenarioKind>([
  'direct_po',
  'rfq_awarded',
  'pr_rejected',
  'pr_cancelled',
]);

export function assertBlueprint(value: DemoBlueprint): void {
  if (value.version !== BLUEPRINT_VERSION) {
    throw new Error('Unsupported blueprint version');
  }
  if (
    !value.items.length ||
    !value.suppliers.length ||
    !value.departments.length
  ) {
    throw new Error('Blueprint is missing master data');
  }
  if (!value.scenarios.length) {
    throw new Error('Blueprint has no scenarios');
  }
  const itemCodes = new Set(value.items.map((row) => row.itemCode));
  const supplierCodes = new Set(value.suppliers.map((row) => row.code));
  const today = isoDate(new Date());
  for (const scenario of value.scenarios) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(scenario.date)) {
      throw new Error(`Invalid scenario date ${scenario.date}`);
    }
    if (COMPLETED_KINDS.has(scenario.kind) && scenario.date > today) {
      throw new Error(`Completed scenario ${scenario.key} is in the future`);
    }
    if (!scenario.lines.length)
      throw new Error(`Scenario ${scenario.key} has no lines`);
    for (const line of scenario.lines) {
      if (!itemCodes.has(line.itemCode)) {
        throw new Error(`Unknown item ${line.itemCode}`);
      }
      if (line.quantity <= 0 || line.unitPrice < 0) {
        throw new Error(`Invalid line economics on ${scenario.key}`);
      }
    }
    for (const code of scenario.supplierCodes) {
      if (!supplierCodes.has(code)) throw new Error(`Unknown supplier ${code}`);
    }
    if (
      scenario.awardedSupplierCode &&
      !supplierCodes.has(scenario.awardedSupplierCode)
    ) {
      throw new Error(`Unknown awarded supplier on ${scenario.key}`);
    }
  }
}

export function lineNet(line: DemoScenarioLine): number {
  return Math.round(line.quantity * line.unitPrice * 100) / 100;
}

export function lineGross(line: DemoScenarioLine): number {
  const net = lineNet(line);
  return Math.round(net * (1 + line.taxRate / 100) * 100) / 100;
}
