import type { SchemaInventoryRow } from './schema-inventory';
import {
  PMS_DEFAULT_SCENARIO,
  PMS_FMCG_SCENARIO,
  PMS_PARTIAL_FULFILLMENT_SCENARIO,
  PMS_FMCG_VOLUME_SCENARIO,
} from '../../src/modules/tenant-seed/tenant-seed.constants';

export type CoverageGateResult = {
  ok: boolean;
  scenario: string;
  mode: 'all_tenant_business' | 'required_manifest';
  required_total: number;
  populated: number;
  missing: string[];
  exempt: string[];
  details: Array<{ table: string; rowCount: number; required: boolean }>;
};

/** Tables never required for tenant seed coverage (registry, platform-global). */
const GLOBAL_EXEMPT_TABLES = new Set([
  'tenant_seed_runs',
  'migrations',
  'tenants',
  'app_bootstrap',
]);

/**
 * Tenant-scoped tables not touched by a scenario but allowed empty until a broader flow exists.
 */
const SCENARIO_EMPTY_OK: Record<string, Set<string>> = {
  [PMS_DEFAULT_SCENARIO]: new Set([
    'employee_profiles',
    'employee_org_memberships',
    'org_units',
    'cost_center_org_units',
    'cost_center_budget_managers',
    'approval_delegations',
    'budget_adjustment_requests',
    'budget_adjustment_ledger_entries',
    'budget_releases',
    'budget_account_policy_revisions',
    'in_app_notifications',
    'stored_documents',
    'supplier_document_links',
    'supplier_bank_accounts',
    'supplier_contacts',
    'supplier_quotation_clarifications',
    'supplier_quotation_attachments',
    'sourcing_event_attachments',
    'purchase_requisition_attachments',
    'uom_conversions',
    'number_sequences',
    'outbox_messages',
    'tenant_memberships',
    'refresh_sessions',
    'audit_events',
    'approval_instance_events',
  ]),
  [PMS_FMCG_SCENARIO]: new Set([
    'po_amendment_requests',
    'po_amendment_request_lines',
    'po_amendment_events',
    'goods_returns',
    'goods_return_lines',
    'goods_return_events',
    'payment_requests',
    'pr_budget_reservations',
    'budget_consumptions',
    'budget_releases',
    'budget_adjustment_requests',
    'budget_adjustment_ledger_entries',
    'company_bank_accounts',
    'employee_profiles',
    'employee_org_memberships',
    'org_units',
    'cost_center_org_units',
    'cost_center_budget_managers',
    'approval_delegations',
    'in_app_notifications',
    'stored_documents',
    'supplier_document_links',
    'supplier_bank_accounts',
    'supplier_contacts',
    'supplier_quotation_clarifications',
    'supplier_quotation_attachments',
    'sourcing_event_attachments',
    'purchase_requisition_attachments',
    'uom_conversions',
    'number_sequences',
    'outbox_messages',
    'tenant_memberships',
    'refresh_sessions',
    'audit_events',
    'approval_instance_events',
    'supplier_quotation_versions',
    'supplier_quotation_version_lines',
    'supplier_quotation_evaluation_scores',
    'purchase_order_generations',
    'purchase_order_issued_versions',
    'purchase_order_issued_version_lines',
    'sourcing_evaluation_criteria',
  ]),
  [PMS_FMCG_VOLUME_SCENARIO]: new Set([
    'po_amendment_requests',
    'po_amendment_request_lines',
    'po_amendment_events',
    'goods_returns',
    'goods_return_lines',
    'goods_return_events',
    'payment_requests',
    'pr_budget_reservations',
    'budget_consumptions',
    'budget_releases',
    'budget_adjustment_requests',
    'budget_adjustment_ledger_entries',
    'company_bank_accounts',
    'employee_profiles',
    'employee_org_memberships',
    'org_units',
    'cost_center_org_units',
    'cost_center_budget_managers',
    'approval_delegations',
    'in_app_notifications',
    'stored_documents',
    'supplier_document_links',
    'supplier_bank_accounts',
    'supplier_contacts',
    'supplier_quotation_clarifications',
    'supplier_quotation_attachments',
    'sourcing_event_attachments',
    'purchase_requisition_attachments',
    'uom_conversions',
    'number_sequences',
    'outbox_messages',
    'tenant_memberships',
    'refresh_sessions',
    'audit_events',
    'approval_instance_events',
    'supplier_quotation_versions',
    'supplier_quotation_version_lines',
    'supplier_quotation_evaluation_scores',
    'purchase_order_generations',
    'purchase_order_issued_versions',
    'purchase_order_issued_version_lines',
    'sourcing_evaluation_criteria',
  ]),
  [PMS_PARTIAL_FULFILLMENT_SCENARIO]: new Set([
    'po_amendment_requests',
    'po_amendment_request_lines',
    'po_amendment_events',
    'pr_budget_reservations',
    'budget_consumptions',
    'budget_releases',
    'budget_adjustment_requests',
    'budget_adjustment_ledger_entries',
    'company_bank_accounts',
    'employee_profiles',
    'employee_org_memberships',
    'org_units',
    'cost_center_org_units',
    'cost_center_budget_managers',
    'approval_delegations',
    'in_app_notifications',
    'stored_documents',
    'supplier_document_links',
    'supplier_bank_accounts',
    'supplier_contacts',
    'supplier_quotation_clarifications',
    'supplier_quotation_attachments',
    'sourcing_event_attachments',
    'purchase_requisition_attachments',
    'uom_conversions',
    'number_sequences',
    'outbox_messages',
    'tenant_memberships',
    'refresh_sessions',
    'audit_events',
    'approval_instance_events',
    'supplier_quotation_versions',
    'supplier_quotation_version_lines',
    'supplier_quotation_evaluation_scores',
    'purchase_order_generations',
    'purchase_order_issued_versions',
    'purchase_order_issued_version_lines',
    'sourcing_evaluation_criteria',
  ]),
};

/** Core procurement chain tables (must exist on `tenant_id` after FMCG seed). */
const FMCG_MANIFEST_HINTS = new Set([
  'users',
  'item_categories',
  'units_of_measure',
  'item_masters',
  'company_profiles',
  'procurement_configs',
  'fiscal_years',
  'cost_centers',
  'budget_accounts',
  'budget_ledger_entries',
  'delivery_locations',
  'approval_workflow_definitions',
  'approval_workflow_steps',
  'purchase_requisitions',
  'purchase_requisition_lines',
  'sourcing_events',
  'sourcing_event_lines',
  'sourcing_event_supplier_invitations',
  'sourcing_event_awards',
  'sourcing_event_award_lines',
  'purchase_orders',
  'purchase_order_lines',
  'po_budget_commitments',
  'approval_instances',
  'approval_instance_tasks',
  'purchase_order_confirmation_events',
  'po_delivery_shipments',
  'po_delivery_shipment_lines',
  'goods_receipts',
  'goods_receipt_lines',
  'supplier_invoices',
  'supplier_invoice_lines',
  'invoice_match_runs',
  'invoice_match_run_lines',
  'buyer_supplier_relationships',
]);

const PARTIAL_MANIFEST_HINTS = new Set([
  'goods_returns',
  'goods_return_lines',
  'goods_return_events',
  'payment_requests',
]);

function inScopeBusinessTables(inventory: SchemaInventoryRow[]): string[] {
  return inventory
    .filter(
      (t) =>
        t.hasTenantIdColumn &&
        (t.classification === 'TENANT_MASTER' ||
          t.classification === 'TRANSACTION') &&
        !GLOBAL_EXEMPT_TABLES.has(t.table),
    )
    .map((t) => t.table);
}

export function evaluateCoverageGate(
  inventory: SchemaInventoryRow[],
  rowCounts: Array<{ table: string; rowCount: number }>,
  scenario: string,
): CoverageGateResult {
  const countByTable = new Map(rowCounts.map((r) => [r.table, r.rowCount]));
  const emptyOk = SCENARIO_EMPTY_OK[scenario] ?? new Set<string>();
  const exempt = [...GLOBAL_EXEMPT_TABLES, ...emptyOk];

  if (scenario === PMS_DEFAULT_SCENARIO) {
    const required = inScopeBusinessTables(inventory).filter(
      (table) => !emptyOk.has(table),
    );
    const missing = required.filter(
      (table) => (countByTable.get(table) ?? 0) < 1,
    );
    const details = required.map((table) => ({
      table,
      rowCount: countByTable.get(table) ?? 0,
      required: true,
    }));
    return {
      ok: missing.length === 0,
      scenario,
      mode: 'all_tenant_business',
      required_total: required.length,
      populated: required.length - missing.length,
      missing,
      exempt: [...exempt],
      details,
    };
  }

  const hint =
    scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO
      ? new Set([...FMCG_MANIFEST_HINTS, ...PARTIAL_MANIFEST_HINTS])
      : scenario === PMS_FMCG_VOLUME_SCENARIO
        ? FMCG_MANIFEST_HINTS
        : FMCG_MANIFEST_HINTS;
  const manifest = inScopeBusinessTables(inventory).filter(
    (table) => hint.has(table) && !emptyOk.has(table),
  );
  const missing = manifest.filter(
    (table) => (countByTable.get(table) ?? 0) < 1,
  );
  const details = manifest.map((table) => ({
    table,
    rowCount: countByTable.get(table) ?? 0,
    required: true,
  }));
  return {
    ok: missing.length === 0,
    scenario,
    mode: 'required_manifest',
    required_total: manifest.length,
    populated: manifest.length - missing.length,
    missing,
    exempt: [...exempt],
    details,
  };
}
