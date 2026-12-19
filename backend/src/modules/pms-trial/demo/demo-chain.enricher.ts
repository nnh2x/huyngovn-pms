import type { EntityManager } from 'typeorm';
import { ApprovalWorkflowDefinition } from '../../../database/entities/approval-workflow-definition.entity';
import { InvoiceMatchRunLine } from '../../../database/entities/invoice-match-run-line.entity';
import { PoBudgetCommitment } from '../../../database/entities/po-budget-commitment.entity';
import { PrBudgetReservation } from '../../../database/entities/pr-budget-reservation.entity';
import { PurchaseRequisition } from '../../../database/entities/purchase-requisition.entity';
import { ApprovalWorkflowStep } from '../../../database/entities/approval-workflow-step.entity';
import { BudgetAccount } from '../../../database/entities/budget-account.entity';
import { BudgetLedgerEntry } from '../../../database/entities/budget-ledger-entry.entity';
import { CompanyBankAccount } from '../../../database/entities/company-bank-account.entity';
import { CompanyProfile } from '../../../database/entities/company-profile.entity';
import { Currency } from '../../../database/entities/currency.entity';
import { CurrencyExchangeRate } from '../../../database/entities/currency-exchange-rate.entity';
import { EmployeeOrgMembership } from '../../../database/entities/employee-org-membership.entity';
import { InvoiceMatchRun } from '../../../database/entities/invoice-match-run.entity';
import { ItemMasterCategory } from '../../../database/entities/item-master-category.entity';
import { NumberSequence } from '../../../database/entities/number-sequence.entity';
import { OrgUnit } from '../../../database/entities/org-unit.entity';
import { PaymentRequest } from '../../../database/entities/payment-request.entity';
import { PaymentTerm } from '../../../database/entities/payment-term.entity';
import { PaymentTermSchedule } from '../../../database/entities/payment-term-schedule.entity';
import { PoDeliveryShipment } from '../../../database/entities/po-delivery-shipment.entity';
import { PurchaseOrder } from '../../../database/entities/purchase-order.entity';
import { PurchaseOrderLine } from '../../../database/entities/purchase-order-line.entity';
import { PurchaseRequisitionLine } from '../../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../../database/entities/purchase-requisition-line-delivery-allocation.entity';
import { ShippingMethod } from '../../../database/entities/shipping-method.entity';
import { SourcingEventAward } from '../../../database/entities/sourcing-event-award.entity';
import { SourcingEventAwardLine } from '../../../database/entities/sourcing-event-award-line.entity';
import { SupplierContact } from '../../../database/entities/supplier-contact.entity';
import { SupplierInvoice } from '../../../database/entities/supplier-invoice.entity';
import { SupplierProfile } from '../../../database/entities/supplier-profile.entity';
import { SupplierQuotation } from '../../../database/entities/supplier-quotation.entity';
import { SupplierQuotationLine } from '../../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotationVersion } from '../../../database/entities/supplier-quotation-version.entity';
import { SupplierQuotationVersionLine } from '../../../database/entities/supplier-quotation-version-line.entity';
import type { DemoApplyContext } from './demo-data-applier.service';

const SEQUENCE_KEYS = [
  'purchase_requisition',
  'sourcing_event',
  'sourcing_award',
  'supplier_quotation',
  'purchase_order',
  'goods_receipt',
  'goods_return',
  'payment_request',
  'employee',
];

export async function enrichOperationalChain(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  counts.workflows = await workflows(manager, ctx);
  counts.sequences = await sequences(manager, ctx);
  counts.itemCategories = await itemLinks(manager, ctx);
  counts.paymentSchedules = await paymentSchedules(manager, ctx);
  counts.memberships = await membership(manager, ctx);
  counts.bankAccounts = await bank(manager, ctx);
  counts.shippingMethods = await shipping(manager, ctx);
  counts.exchangeRates = await fx(manager, ctx);
  counts.supplierContacts = await contacts(manager, ctx);
  counts.deliveryAllocations = await allocations(manager, ctx);
  counts.quotationVersions = await quotationVersions(manager, ctx);
  counts.awards = await awards(manager, ctx);
  counts.shipments = await shipments(manager, ctx);
  counts.budgetPostings = await budgetUsage(manager, ctx);
  counts.reservations = await reservations(manager, ctx);
  counts.commitments = await commitments(manager, ctx);
  counts.invoiceMatches = await matches(manager, ctx);
  counts.payments = await payments(manager, ctx);
  return counts;
}

async function workflows(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const defs = manager.getRepository(ApprovalWorkflowDefinition);
  const steps = manager.getRepository(ApprovalWorkflowStep);
  const types = ['purchase_requisition', 'purchase_order', 'cancellation'] as const;
  let n = 0;
  for (const documentType of types) {
    let def = await defs.findOne({
      where: { tenantId: ctx.buyerTenantId, documentType, name: 'Demo approval', version: 1 },
    });
    if (!def) {
      def = await defs.save(
        defs.create({
          tenantId: ctx.buyerTenantId,
          documentType,
          name: 'Demo approval',
          version: 1,
          status: 'active',
        }),
      );
      await steps.save(
        steps.create({
          tenantId: ctx.buyerTenantId,
          definitionId: def.id,
          stepIndex: 1,
          approverRole: 'buyer',
          approverUserId: ctx.adminUserId,
        }),
      );
      n += 1;
    }
  }
  return n;
}

async function sequences(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const repo = manager.getRepository(NumberSequence);
  for (const sequenceKey of SEQUENCE_KEYS) {
    const existing = await repo.findOne({
      where: { tenantId: ctx.buyerTenantId, sequenceKey },
    });
    if (!existing) {
      await repo.save(
        repo.create({
          tenantId: ctx.buyerTenantId,
          sequenceKey,
          lastValue: 1000,
        }),
      );
    }
  }
  return SEQUENCE_KEYS.length;
}

async function itemLinks(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const items = await manager.query(
    `SELECT id, category_id FROM item_masters WHERE tenant_id = $1 AND category_id IS NOT NULL`,
    [ctx.buyerTenantId],
  ) as Array<{ id: string; category_id: string }>;
  const repo = manager.getRepository(ItemMasterCategory);
  let n = 0;
  for (const item of items) {
    const existing = await repo.findOne({
      where: { itemMasterId: item.id, categoryId: item.category_id },
    });
    if (existing) continue;
    await repo.save(
      repo.create({ itemMasterId: item.id, categoryId: item.category_id }),
    );
    n += 1;
  }
  return n;
}

async function paymentSchedules(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const terms = await manager.getRepository(PaymentTerm).find({
    where: { tenantId: ctx.buyerTenantId },
  });
  const repo = manager.getRepository(PaymentTermSchedule);
  let n = 0;
  for (const term of terms) {
    const existing = await repo.findOne({
      where: { paymentTermId: term.id, sequence: 1 },
    });
    if (existing) continue;
    const days = term.code === 'NET15' ? 15 : term.code === 'NET45' ? 45 : 30;
    await repo.save(
      repo.create({
        tenantId: ctx.buyerTenantId,
        paymentTermId: term.id,
        sequence: 1,
        milestoneName: 'Invoice approved',
        paymentPercentage: '100.00',
        paymentTrigger: 'invoice_approved',
        dueDays: days,
      }),
    );
    n += 1;
  }
  return n;
}

async function membership(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const org = await manager.getRepository(OrgUnit).findOne({
    where: { tenantId: ctx.buyerTenantId, type: 'department' },
  });
  if (!org) return 0;
  const repo = manager.getRepository(EmployeeOrgMembership);
  const existing = await repo.findOne({
    where: { tenantId: ctx.buyerTenantId, userId: ctx.adminUserId },
  });
  if (existing) return 0;
  await repo.save(
    repo.create({
      tenantId: ctx.buyerTenantId,
      userId: ctx.adminUserId,
      orgUnitId: org.id,
      managerUserId: null,
    }),
  );
  org.managerUserId = ctx.adminUserId;
  await manager.getRepository(OrgUnit).save(org);
  return 1;
}

async function bank(manager: EntityManager, ctx: DemoApplyContext): Promise<number> {
  const profile = await manager.getRepository(CompanyProfile).findOne({
    where: { tenantId: ctx.buyerTenantId },
  });
  if (!profile) return 0;
  const repo = manager.getRepository(CompanyBankAccount);
  const existing = await repo.findOne({
    where: { profileId: profile.id, accountNumber: '000123456789' },
  });
  if (existing) return 0;
  await repo.save(
    repo.create({
      profileId: profile.id,
      bankName: 'Demo Commercial Bank',
      accountNumber: '000123456789',
      accountName: profile.legalName,
      currency: 'VND',
      isPrimary: true,
    }),
  );
  return 1;
}

async function shipping(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const repo = manager.getRepository(ShippingMethod);
  const existing = await repo.findOne({
    where: { tenantId: ctx.buyerTenantId, code: 'ROAD' },
  });
  if (existing) return 0;
  await repo.save(
    repo.create({
      tenantId: ctx.buyerTenantId,
      code: 'ROAD',
      name: 'Road freight',
      status: 'active',
    }),
  );
  return 1;
}

async function fx(manager: EntityManager, ctx: DemoApplyContext): Promise<number> {
  const currencies = manager.getRepository(Currency);
  const base = await currencies.findOne({
    where: { tenantId: ctx.buyerTenantId, code: 'VND' },
  });
  if (!base) return 0;
  let usd = await currencies.findOne({
    where: { tenantId: ctx.buyerTenantId, code: 'USD' },
  });
  if (!usd) {
    usd = await currencies.save(
      currencies.create({
        tenantId: ctx.buyerTenantId,
        code: 'USD',
        name: 'US Dollar',
        symbol: '$',
        decimalPlaces: 2,
        status: 'active',
      }),
    );
  }
  const rates = manager.getRepository(CurrencyExchangeRate);
  const existing = await rates.findOne({
    where: {
      tenantId: ctx.buyerTenantId,
      fromCurrencyId: usd.id,
      toCurrencyId: base.id,
    },
  });
  if (existing) return 0;
  await rates.save(
    rates.create({
      tenantId: ctx.buyerTenantId,
      fromCurrencyId: usd.id,
      toCurrencyId: base.id,
      rate: '25450.0000000000',
      rateDate: new Date().toISOString().slice(0, 10),
      source: 'demo',
    }),
  );
  return 1;
}

async function contacts(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const profiles = await manager.getRepository(SupplierProfile).find({
    where: { buyerTenantId: ctx.buyerTenantId },
  });
  const repo = manager.getRepository(SupplierContact);
  let n = 0;
  for (const profile of profiles) {
    const existing = await repo.findOne({ where: { profileId: profile.id } });
    if (existing) continue;
    await repo.save(
      repo.create({
        profileId: profile.id,
        name: profile.contactName || 'Demo contact',
        email: profile.contactEmail || `supplier-${profile.id.slice(0, 8)}@pms.demo`,
        phone: '0900000000',
        isPrimary: true,
      }),
    );
    n += 1;
  }
  return n;
}

async function allocations(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const lines = await manager.getRepository(PurchaseRequisitionLine).find({
    where: { tenantId: ctx.buyerTenantId },
  });
  const repo = manager.getRepository(PurchaseRequisitionLineDeliveryAllocation);
  let n = 0;
  for (const line of lines) {
    if (!line.deliveryLocationId || !line.quantity) continue;
    const existing = await repo.findOne({
      where: {
        purchaseRequisitionLineId: line.id,
        deliveryLocationId: line.deliveryLocationId,
      },
    });
    if (existing) continue;
    await repo.save(
      repo.create({
        tenantId: ctx.buyerTenantId,
        purchaseRequisitionLineId: line.id,
        deliveryLocationId: line.deliveryLocationId,
        quantity: line.quantity,
        deliveryFeeAmount: '0.00',
      }),
    );
    n += 1;
  }
  return n;
}

async function quotationVersions(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const quotes = await manager.getRepository(SupplierQuotation).find({
    where: { buyerTenantId: ctx.buyerTenantId, status: 'submitted' },
  });
  const versions = manager.getRepository(SupplierQuotationVersion);
  const versionLines = manager.getRepository(SupplierQuotationVersionLine);
  const lines = manager.getRepository(SupplierQuotationLine);
  let n = 0;
  for (const quote of quotes) {
    const existing = await versions.findOne({
      where: { supplierQuotationId: quote.id, versionNumber: 1 },
    });
    if (existing) continue;
    const version = await versions.save(
      versions.create({
        supplierQuotationId: quote.id,
        versionNumber: 1,
        currency: quote.currency,
        validityDate: quote.validityDate,
        leadTimeDays: quote.leadTimeDays,
        totalAmount: quote.totalAmount,
        submittedAt: quote.submittedAt ?? new Date(),
        submittedByUserId: quote.createdByUserId,
      }),
    );
    const quoteLines = await lines.find({
      where: { supplierQuotationId: quote.id },
    });
    for (const line of quoteLines) {
      await versionLines.save(
        versionLines.create({
          supplierQuotationVersionId: version.id,
          sourcingEventLineId: line.sourcingEventLineId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          taxAmount: line.taxAmount,
          lineTotal: line.lineTotal,
        }),
      );
    }
    n += 1;
  }
  return n;
}

async function awards(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const orders = await manager.getRepository(PurchaseOrder).find({
    where: { tenantId: ctx.buyerTenantId, status: 'issued' },
  });
  const awardRepo = manager.getRepository(SourcingEventAward);
  const awardLines = manager.getRepository(SourcingEventAwardLine);
  const poLines = manager.getRepository(PurchaseOrderLine);
  const quotes = manager.getRepository(SupplierQuotation);
  const quoteLines = manager.getRepository(SupplierQuotationLine);
  let n = 0;
  for (const order of orders) {
    if (!order.sourcingEventId || order.awardId) continue;
    const quote = await quotes.findOne({
      where: {
        sourcingEventId: order.sourcingEventId,
        supplierTenantId: order.supplierTenantId,
        status: 'submitted',
      },
    });
    if (!quote) continue;
    let award = await awardRepo.findOne({
      where: { sourcingEventId: order.sourcingEventId },
    });
    if (!award) {
      award = await awardRepo.save(
        awardRepo.create({
          tenantId: ctx.buyerTenantId,
          sourcingEventId: order.sourcingEventId,
          documentNumber: order.documentNumber.replace('PO-', 'AWD-'),
          status: 'approved',
          totalAwardedAmount: order.totalAmount,
          strategy: 'single_supplier',
          recommendationMethod: 'lowest_evaluated_cost',
          approvedAt: order.issuedAt,
          approvedByUserId: ctx.adminUserId,
          createdByUserId: ctx.adminUserId,
        }),
      );
    }
    const lines = await poLines.find({ where: { purchaseOrderId: order.id } });
    for (const line of lines) {
      if (!line.sourcingEventLineId || line.sourcingEventAwardLineId) continue;
      const qLine = await quoteLines.findOne({
        where: {
          supplierQuotationId: quote.id,
          sourcingEventLineId: line.sourcingEventLineId,
        },
      });
      if (!qLine) continue;
      const awardLine = await awardLines.save(
        awardLines.create({
          tenantId: ctx.buyerTenantId,
          awardId: award.id,
          sourcingEventLineId: line.sourcingEventLineId,
          supplierQuotationId: quote.id,
          supplierQuotationLineId: qLine.id,
          supplierTenantId: order.supplierTenantId,
          purchaseRequisitionLineId: line.purchaseRequisitionLineId,
          awardedAmount: line.lineTotal,
          unitPriceSnapshot: line.unitPrice,
          taxAmountSnapshot: line.taxAmount,
          awardedQuantity: line.quantity,
        }),
      );
      line.sourcingEventAwardLineId = awardLine.id;
      line.supplierQuotationId = quote.id;
      line.supplierQuotationLineId = qLine.id;
      await poLines.save(line);
    }
    order.awardId = award.id;
    await manager.getRepository(PurchaseOrder).save(order);
    n += 1;
  }
  return n;
}

async function shipments(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const orders = await manager.getRepository(PurchaseOrder).find({
    where: { tenantId: ctx.buyerTenantId, status: 'issued' },
  });
  const receipts = await manager.query(
    `SELECT purchase_order_id FROM goods_receipts WHERE tenant_id = $1 AND status = 'posted'`,
    [ctx.buyerTenantId],
  ) as Array<{ purchase_order_id: string }>;
  const received = new Set(receipts.map((row) => row.purchase_order_id));
  const repo = manager.getRepository(PoDeliveryShipment);
  let n = 0;
  for (const order of orders) {
    const existing = await repo.findOne({
      where: { purchaseOrderId: order.id, shipmentNumber: 1 },
    });
    if (existing) continue;
    const delivered = received.has(order.id);
    await repo.save(
      repo.create({
        tenantId: ctx.buyerTenantId,
        purchaseOrderId: order.id,
        shipmentNumber: 1,
        status: delivered ? 'delivered' : 'in_transit',
        carrier: 'Demo Logistics',
        waybillNumber: `WB-${order.documentNumber}`,
        trackingStatus: delivered ? 'delivered' : 'in_transit',
        trackingReference: order.documentNumber,
        plannedShipDate: order.poDate,
        idempotencyKey: `demo-ship:${order.id}`,
        createdByUserId: ctx.adminUserId,
      }),
    );
    n += 1;
  }
  return n;
}

async function budgetUsage(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const lines = await manager.getRepository(PurchaseOrderLine).find({
    where: { tenantId: ctx.buyerTenantId },
  });
  const prLines = manager.getRepository(PurchaseRequisitionLine);
  const accounts = manager.getRepository(BudgetAccount);
  const ledger = manager.getRepository(BudgetLedgerEntry);
  const orders = await manager.getRepository(PurchaseOrder).find({
    where: { tenantId: ctx.buyerTenantId, status: 'issued' },
  });
  const issued = new Set(orders.map((row) => row.id));
  let n = 0;
  for (const line of lines) {
    if (!issued.has(line.purchaseOrderId)) continue;
    const prLine = await prLines.findOne({ where: { id: line.purchaseRequisitionLineId } });
    if (!prLine) continue;
    const account = await accounts.findOne({ where: { id: prLine.budgetAccountId } });
    if (!account) continue;
    const eventKey = `demo-consume:${line.id}`;
    const posted = await ledger.findOne({
      where: { tenantId: ctx.buyerTenantId, eventKey },
    });
    if (posted) continue;
    const amount = Number(line.lineTotal);
    const allocated = Number(account.allocatedAmount);
    const consumed = Number(account.consumedAmount);
    const room = Math.max(0, allocated - consumed);
    const applied = Math.min(amount, room);
    if (applied <= 0) continue;
    const next = (consumed + applied).toFixed(2);
    account.consumedAmount = next;
    account.committedAmount = next;
    await accounts.save(account);
    await ledger.save(
      ledger.create({
        tenantId: ctx.buyerTenantId,
        budgetAccountId: account.id,
        eventType: 'consume',
        eventKey,
        sourceType: 'purchase_order_line',
        sourceId: line.id,
        allocatedDelta: '0.00',
        reservedDelta: '0.00',
        committedDelta: applied.toFixed(2),
        consumedDelta: applied.toFixed(2),
        allocatedBalance: account.allocatedAmount,
        reservedBalance: account.reservedAmount,
        committedBalance: next,
        consumedBalance: next,
        createdByUserId: ctx.adminUserId,
      }),
    );
    n += 1;
  }
  return n;
}

async function matches(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const invoices = await manager.getRepository(SupplierInvoice).find({
    where: { tenantId: ctx.buyerTenantId, status: 'submitted' },
  });
  const repo = manager.getRepository(InvoiceMatchRun);
  let n = 0;
  for (const invoice of invoices) {
    const key = `demo-match:${invoice.id}`;
    const existing = await repo.findOne({
      where: { tenantId: ctx.buyerTenantId, idempotencyKey: key },
    });
    if (existing) continue;
    const run = await repo.save(
      repo.create({
        tenantId: ctx.buyerTenantId,
        supplierInvoiceId: invoice.id,
        purchaseOrderId: invoice.purchaseOrderId,
        status: 'matched',
        idempotencyKey: key,
        runByUserId: ctx.adminUserId,
      }),
    );
    const poLines = await manager.getRepository(PurchaseOrderLine).find({
      where: { purchaseOrderId: invoice.purchaseOrderId },
    });
    const lineRepo = manager.getRepository(InvoiceMatchRunLine);
    for (const poLine of poLines) {
      await lineRepo.save(
        lineRepo.create({
          tenantId: ctx.buyerTenantId,
          invoiceMatchRunId: run.id,
          purchaseOrderLineId: poLine.id,
          poQuantity: poLine.quantity ?? '0.0000',
          poUnitPrice: poLine.unitPrice,
          grnQuantityAccepted: poLine.quantity ?? '0.0000',
          invoiceQuantity: poLine.quantity,
          invoiceUnitPrice: poLine.unitPrice,
          quantityMatch: true,
          priceMatch: true,
        }),
      );
    }
    n += 1;
  }
  return n;
}

async function reservations(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const prs = await manager.getRepository(PurchaseRequisition).find({
    where: { tenantId: ctx.buyerTenantId },
  });
  const reservable = new Set(
    prs
      .filter((row) => row.status === 'approved' || row.status === 'pending_approval' || row.status === 'submitted')
      .map((row) => row.id),
  );
  const lines = await manager.getRepository(PurchaseRequisitionLine).find({
    where: { tenantId: ctx.buyerTenantId },
  });
  const repo = manager.getRepository(PrBudgetReservation);
  const accounts = manager.getRepository(BudgetAccount);
  let n = 0;
  for (const line of lines) {
    if (!reservable.has(line.purchaseRequisitionId)) continue;
    const existing = await repo.findOne({
      where: { purchaseRequisitionLineId: line.id, status: 'active' },
    });
    if (existing) continue;
    const account = await accounts.findOne({ where: { id: line.budgetAccountId } });
    if (!account) continue;
    const amount = Number(line.amount);
    const allocated = Number(account.allocatedAmount);
    const reserved = Number(account.reservedAmount);
    if (allocated < reserved + amount) {
      account.allocatedAmount = (reserved + amount + 1).toFixed(2);
      await accounts.save(account);
    }
    account.reservedAmount = (Number(account.reservedAmount) + amount).toFixed(2);
    await accounts.save(account);
    await repo.save(
      repo.create({
        tenantId: ctx.buyerTenantId,
        purchaseRequisitionId: line.purchaseRequisitionId,
        purchaseRequisitionLineId: line.id,
        budgetAccountId: line.budgetAccountId,
        amount: line.amount,
        committedAmount: '0.00',
        status: 'active',
        lineVersion: 1,
      }),
    );
    n += 1;
  }
  return n;
}

async function commitments(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const orders = await manager.getRepository(PurchaseOrder).find({
    where: { tenantId: ctx.buyerTenantId, status: 'issued' },
  });
  const repo = manager.getRepository(PoBudgetCommitment);
  const lines = manager.getRepository(PurchaseOrderLine);
  const prLines = manager.getRepository(PurchaseRequisitionLine);
  let n = 0;
  for (const order of orders) {
    const poLines = await lines.find({ where: { purchaseOrderId: order.id } });
    for (const line of poLines) {
      const prLine = await prLines.findOne({
        where: { id: line.purchaseRequisitionLineId },
      });
      if (!prLine) continue;
      const key = `demo-commit:${line.id}`;
      const existing = await repo.findOne({
        where: { tenantId: ctx.buyerTenantId, idempotencyKey: key },
      });
      if (existing) continue;
      await repo.save(
        repo.create({
          tenantId: ctx.buyerTenantId,
          purchaseRequisitionId: prLine.purchaseRequisitionId,
          purchaseRequisitionLineId: prLine.id,
          budgetAccountId: prLine.budgetAccountId,
          purchaseOrderReference: order.documentNumber,
          purchaseOrderId: order.id,
          amount: line.lineTotal,
          consumedAmount: line.lineTotal,
          releasedAmount: '0.00',
          reservedAmountApplied: prLine.amount,
          idempotencyKey: key,
        }),
      );
      n += 1;
    }
    if (!order.budgetCommittedAt) {
      order.budgetCommittedAt = order.issuedAt ?? new Date();
      await manager.getRepository(PurchaseOrder).save(order);
    }
  }
  return n;
}

async function payments(
  manager: EntityManager,
  ctx: DemoApplyContext,
): Promise<number> {
  const invoices = await manager.getRepository(SupplierInvoice).find({
    where: { tenantId: ctx.buyerTenantId, status: 'submitted' },
  });
  const repo = manager.getRepository(PaymentRequest);
  const today = new Date().toISOString().slice(0, 7);
  let n = 0;
  for (const invoice of invoices) {
    if (invoice.invoiceDate.slice(0, 7) === today) continue;
    const key = `demo-pay:${invoice.id}`;
    const existing = await repo.findOne({
      where: { tenantId: ctx.buyerTenantId, createIdempotencyKey: key },
    });
    if (existing) continue;
    await repo.save(
      repo.create({
        tenantId: ctx.buyerTenantId,
        supplierTenantId: invoice.supplierTenantId,
        supplierInvoiceId: invoice.id,
        documentNumber: invoice.supplierInvoiceNumber.replace('INV-', 'PAY-'),
        paymentAmount: invoice.totalAmount,
        currency: invoice.currency,
        status: 'posted',
        paymentReference: `DEMO-${invoice.supplierInvoiceNumber}`,
        createIdempotencyKey: key,
        postIdempotencyKey: key,
        postedAt: new Date(`${invoice.invoiceDate}T09:00:00.000Z`),
        createdByUserId: ctx.adminUserId,
      }),
    );
    n += 1;
  }
  return n;
}
