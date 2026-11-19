import type { EntityManager } from 'typeorm';
import { asMoney } from '../../common/money';
import type { BudgetAccount } from '../../database/entities/budget-account.entity';
import {
  BudgetLedgerEntry,
  type BudgetLedgerEventType,
} from '../../database/entities/budget-ledger-entry.entity';

export interface BudgetLedgerDeltas {
  allocated?: string;
  reserved?: string;
  committed?: string;
  consumed?: string;
}

export async function appendBudgetLedger(
  manager: EntityManager,
  account: BudgetAccount,
  input: {
    eventType: BudgetLedgerEventType;
    eventKey: string;
    sourceType: string;
    sourceId: string;
    deltas: BudgetLedgerDeltas;
    userId: string;
  },
): Promise<BudgetLedgerEntry> {
  const repo = manager.getRepository(BudgetLedgerEntry);
  return repo.save(
    repo.create({
      tenantId: account.tenantId,
      budgetAccountId: account.id,
      eventType: input.eventType,
      eventKey: input.eventKey,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      allocatedDelta: input.deltas.allocated ?? '0.00',
      reservedDelta: input.deltas.reserved ?? '0.00',
      committedDelta: input.deltas.committed ?? '0.00',
      consumedDelta: input.deltas.consumed ?? '0.00',
      allocatedBalance: asMoney(account.allocatedAmount),
      reservedBalance: asMoney(account.reservedAmount),
      committedBalance: asMoney(account.committedAmount),
      consumedBalance: asMoney(account.consumedAmount),
      createdByUserId: input.userId,
    }),
  );
}
