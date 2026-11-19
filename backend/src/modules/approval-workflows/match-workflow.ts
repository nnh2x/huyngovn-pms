import { asMoney, compareMoney } from '../../common/money';
import type {
  ApprovalDocumentType,
  ApprovalWorkflowDefinitionStatus,
} from '../../database/entities/approval-workflow-definition.entity';

export type WorkflowDefinitionCandidate = {
  id: string;
  documentType: ApprovalDocumentType;
  status: ApprovalWorkflowDefinitionStatus;
  version: number;
  orgUnitId: string | null;
  costCenterId: string | null;
  minAmount: string | null;
  maxAmount: string | null;
};

export type WorkflowMatchContext = {
  documentType: ApprovalDocumentType;
  amount: string;
  orgUnitId?: string | null;
  costCenterId?: string | null;
};

export function workflowMatcherScore(def: WorkflowDefinitionCandidate): number {
  let score = 0;
  if (def.costCenterId) score += 4;
  if (def.orgUnitId) score += 2;
  if (def.minAmount !== null || def.maxAmount !== null) score += 1;
  return score;
}

export function amountMatchesWorkflowThreshold(
  amount: string,
  minAmount: string | null,
  maxAmount: string | null,
): boolean {
  const value = asMoney(amount);
  if (minAmount !== null && compareMoney(value, asMoney(minAmount)) < 0) {
    return false;
  }
  if (maxAmount !== null && compareMoney(value, asMoney(maxAmount)) > 0) {
    return false;
  }
  return true;
}

export function definitionMatchesContext(
  def: WorkflowDefinitionCandidate,
  ctx: WorkflowMatchContext,
): boolean {
  if (def.status !== 'active' || def.documentType !== ctx.documentType) {
    return false;
  }
  if (def.orgUnitId && def.orgUnitId !== (ctx.orgUnitId ?? null)) {
    return false;
  }
  if (def.costCenterId && def.costCenterId !== (ctx.costCenterId ?? null)) {
    return false;
  }
  return amountMatchesWorkflowThreshold(
    ctx.amount,
    def.minAmount,
    def.maxAmount,
  );
}

export function pickBestWorkflowDefinition<
  T extends WorkflowDefinitionCandidate,
>(definitions: T[], ctx: WorkflowMatchContext): T | null {
  const matching = definitions.filter((def) =>
    definitionMatchesContext(def, ctx),
  );
  if (matching.length === 0) return null;

  const ranked = [...matching].sort((a, b) => {
    const specificity = workflowMatcherScore(b) - workflowMatcherScore(a);
    if (specificity !== 0) return specificity;
    const version = b.version - a.version;
    if (version !== 0) return version;
    return a.id.localeCompare(b.id);
  });

  return ranked[0] ?? null;
}
