export const PMS_DEMO_TENANT_ID = '32f5e8bd-2150-4f8b-9b33-2177689c5f4b';
/** Linked supplier org for cross-tenant buyer–supplier flows in full-procurement seed. */
export const PMS_DEMO_SUPPLIER_TENANT_ID =
  'c8d1e2f3-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
export const PMS_DEFAULT_SEED_KEY = 'pms-full-e2e-v1';
export const PMS_DEFAULT_SCENARIO = 'full-procurement';
export const PMS_DEFAULT_SEED_VERSION = 1;
export const PMS_DEMO_TENANT_SLUG = 'pms-full-e2e-v1';

/** Demo tenant for AI-generated FMCG master data (no e2e-smoke junk). */
export const PMS_FMCG_DEMO_TENANT_ID = 'f1c8e7d6-5b4a-493f-9e2d-1a0b9c8d7e6f';
export const PMS_FMCG_DEMO_TENANT_SLUG = 'pms-fmcg-ai-v1';
export const PMS_FMCG_DEFAULT_SEED_KEY = 'pms-fmcg-ai-v1';
export const PMS_FMCG_SCENARIO = 'fmcg-ai-v1';
export const PMS_FMCG_SUPPLIER_TENANT_ID =
  'a2b3c4d5-6e7f-4890-a1b2-c3d4e5f67890';
export const PMS_FMCG_SUPPLIER_TENANT_SLUG = 'pms-fmcg-supplier-v1';

/** Partial ship/GRN/invoice + goods return on FMCG master data. */
export const PMS_PARTIAL_FULFILLMENT_SCENARIO = 'partial-fulfillment';
export const PMS_PARTIAL_FULFILLMENT_SEED_KEY = 'pms-partial-fulfillment-v1';

/** 100 SKUs, PR 100 dòng, ~100 draft PR bổ sung cho volume master/transaction. */
export const PMS_FMCG_VOLUME_SCENARIO = 'fmcg-volume-v1';
export const PMS_FMCG_VOLUME_SEED_KEY = 'pms-fmcg-volume-v1';

export const SEED_ALLOWED_NODE_ENVS = [
  'development',
  'test',
  'staging',
] as const;
