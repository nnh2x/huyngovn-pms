import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager, type Repository } from 'typeorm';
import { BudgetAccount } from '../../../database/entities/budget-account.entity';
import { BudgetLedgerEntry } from '../../../database/entities/budget-ledger-entry.entity';
import { BuyerSupplierRelationship } from '../../../database/entities/buyer-supplier-relationship.entity';
import { CompanyProfile } from '../../../database/entities/company-profile.entity';
import { CostCenter } from '../../../database/entities/cost-center.entity';
import { Currency } from '../../../database/entities/currency.entity';
import { DeliveryLocation } from '../../../database/entities/delivery-location.entity';
import { DeliveryTerm } from '../../../database/entities/delivery-term.entity';
import { EmployeeProfile } from '../../../database/entities/employee-profile.entity';
import { FiscalPeriod } from '../../../database/entities/fiscal-period.entity';
import { FiscalYear } from '../../../database/entities/fiscal-year.entity';
import { GoodsReceipt } from '../../../database/entities/goods-receipt.entity';
import { GoodsReceiptLine } from '../../../database/entities/goods-receipt-line.entity';
import { InAppNotification } from '../../../database/entities/in-app-notification.entity';
import { ItemCategory } from '../../../database/entities/item-category.entity';
import { ItemMaster } from '../../../database/entities/item-master.entity';
import { OrgUnit } from '../../../database/entities/org-unit.entity';
import { PaymentMethod } from '../../../database/entities/payment-method.entity';
import { PaymentTerm } from '../../../database/entities/payment-term.entity';
import { ProcurementConfig } from '../../../database/entities/procurement-config.entity';
import { PurchaseOrder } from '../../../database/entities/purchase-order.entity';
import { PurchaseOrderLine } from '../../../database/entities/purchase-order-line.entity';
import { PurchaseRequisition } from '../../../database/entities/purchase-requisition.entity';
import { PurchaseRequisitionLine } from '../../../database/entities/purchase-requisition-line.entity';
import { SourcingEvent } from '../../../database/entities/sourcing-event.entity';
import { SourcingEventLine } from '../../../database/entities/sourcing-event-line.entity';
import { SourcingEventSupplierInvitation } from '../../../database/entities/sourcing-event-supplier-invitation.entity';
import { SupplierContact } from '../../../database/entities/supplier-contact.entity';
import { SupplierInvoice } from '../../../database/entities/supplier-invoice.entity';
import { SupplierInvoiceLine } from '../../../database/entities/supplier-invoice-line.entity';
import { SupplierProfile } from '../../../database/entities/supplier-profile.entity';
import { SupplierQuotation } from '../../../database/entities/supplier-quotation.entity';
import { SupplierQuotationLine } from '../../../database/entities/supplier-quotation-line.entity';
import { UnitOfMeasure } from '../../../database/entities/unit-of-measure.entity';
import {
  lineGross,
  lineNet,
  money,
  type DemoBlueprint,
  type DemoScenario,
  type ScenarioKind,
} from './demo-blueprint';
import { enrichOperationalChain } from './demo-chain.enricher';

export type DemoApplyContext = {
  buyerTenantId: string;
  adminUserId: string;
  supplierUsers: Array<{
    code: string;
    userId: string;
    tenantId: string;
    profileId: string;
  }>;
};

export type DemoApplySummary = {
  counts: Record<string, number>;
  coverage: Array<{
    module: string;
    status: 'generated' | 'skipped';
    note: string;
  }>;
};

const SKIPPED = [
  [
    'approval-inbox',
    'Workflow definitions are active so new documents can be submitted. Historical documents are already approved.',
  ],
  [
    'information-survey',
    'Optional survey module; not required to buy, receive, or pay.',
  ],
  [
    'goods-returns',
    'Posted receipts exist so the user can start a return themselves.',
  ],
] as const;

@Injectable()
export class DemoDataApplierService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async apply(
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<DemoApplySummary> {
    const counts: Record<string, number> = {};
    await this.db.transaction(async (manager) => {
      counts.company = await this.company(manager, blueprint, ctx);
      counts.departments = await this.org(manager, blueprint, ctx);
      counts.fiscalPeriods = await this.fiscal(manager, blueprint, ctx);
      counts.currencies = await this.currency(manager, blueprint, ctx);
      counts.units = await this.units(manager, blueprint, ctx);
      counts.categories = await this.categories(manager, blueprint, ctx);
      counts.items = await this.items(manager, blueprint, ctx);
      counts.locations = await this.locations(manager, blueprint, ctx);
      counts.terms = await this.terms(manager, blueprint, ctx);
      counts.suppliers = ctx.supplierUsers.length;
      counts.budgetAccounts = await this.budgets(manager, blueprint, ctx);
      const tx = await this.transactions(manager, blueprint, ctx);
      Object.assign(counts, tx.counts);
      counts.notifications = await this.notify(
        manager,
        blueprint,
        ctx,
        tx.openPr,
      );
      Object.assign(counts, await enrichOperationalChain(manager, ctx));
    });
    return {
      counts,
      coverage: [
        ...Object.keys(counts).map((module) => ({
          module,
          status: 'generated' as const,
          note: `${counts[module]} records`,
        })),
        ...SKIPPED.map(([module, note]) => ({
          module,
          status: 'skipped' as const,
          note,
        })),
      ],
    };
  }

  private async company(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const repo = manager.getRepository(CompanyProfile);
    const existing = await repo.findOne({
      where: { tenantId: ctx.buyerTenantId },
    });
    const row = existing ?? repo.create({ tenantId: ctx.buyerTenantId });
    row.legalName = blueprint.company.name;
    row.taxId = blueprint.company.taxId;
    row.legalAddressLine1 = `Fictional head office, ${blueprint.company.city}`;
    row.legalCity = blueprint.company.city;
    row.legalCountry = blueprint.company.country;
    row.locale = blueprint.company.country === 'VN' ? 'vi-VN' : 'en-US';
    await repo.save(row);
    const config = manager.getRepository(ProcurementConfig);
    const cfg =
      (await config.findOne({ where: { tenantId: ctx.buyerTenantId } })) ??
      config.create({ tenantId: ctx.buyerTenantId });
    cfg.settings = {
      defaultCurrency: blueprint.company.currency,
      defaultPaymentTermsDays: 30,
      defaultTaxRatePercent: 10,
      receivingTolerancePercent: 5,
      invoiceQtyTolerancePercent: 5,
      invoicePriceTolerancePercent: 2,
    };
    await config.save(cfg);
    return 1;
  }

  private async org(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const orgs = manager.getRepository(OrgUnit);
    const costs = manager.getRepository(CostCenter);
    let n = 0;
    for (const branch of blueprint.branches) {
      await this.upsertOrg(
        orgs,
        ctx.buyerTenantId,
        'branch',
        branch.code,
        branch.name,
        null,
      );
      n += 1;
    }
    for (const dep of blueprint.departments) {
      const org = await this.upsertOrg(
        orgs,
        ctx.buyerTenantId,
        'department',
        dep.code,
        dep.name,
        null,
      );
      const cc = await costs.findOne({
        where: { tenantId: ctx.buyerTenantId, code: dep.code },
      });
      await costs.save(
        costs.create({
          ...(cc ?? {}),
          tenantId: ctx.buyerTenantId,
          code: dep.code,
          name: dep.name,
          parentId: null,
          status: 'active',
          id: cc?.id,
        }),
      );
      void org;
      n += 1;
    }
    const employees = manager.getRepository(EmployeeProfile);
    const existing = await employees.findOne({
      where: { userId: ctx.adminUserId },
    });
    if (!existing) {
      await employees.save(
        employees.create({
          userId: ctx.adminUserId,
          tenantId: ctx.buyerTenantId,
          employeeCode: 'EMP-ADMIN',
          fullName: 'Demo Buyer Admin',
          jobTitle: 'Procurement Admin',
        }),
      );
    }
    return n;
  }

  private async upsertOrg(
    repo: Repository<OrgUnit>,
    tenantId: string,
    type: 'branch' | 'department',
    code: string,
    name: string,
    parentId: string | null,
  ): Promise<OrgUnit> {
    const existing = await repo.findOne({ where: { tenantId, code } });
    const row =
      existing ?? repo.create({ tenantId, type, code, name, parentId });
    row.type = type;
    row.name = name;
    row.parentId = parentId;
    return repo.save(row);
  }

  private async fiscal(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const years = manager.getRepository(FiscalYear);
    const periods = manager.getRepository(FiscalPeriod);
    let n = 0;
    for (const year of blueprint.years) {
      let fy = await years.findOne({
        where: { tenantId: ctx.buyerTenantId, code: String(year) },
      });
      fy = await years.save(
        years.create({
          ...(fy ?? {}),
          tenantId: ctx.buyerTenantId,
          code: String(year),
          startsOn: `${year}-01-01`,
          endsOn: `${year}-12-31`,
          status: 'open',
          id: fy?.id,
        }),
      );
      for (let month = 1; month <= 12; month += 1) {
        const code = `${year}-${String(month).padStart(2, '0')}`;
        const start = `${year}-${String(month).padStart(2, '0')}-01`;
        const endDate = new Date(Date.UTC(year, month, 0));
        const existing = await periods.findOne({
          where: { fiscalYearId: fy.id, code },
        });
        await periods.save(
          periods.create({
            ...(existing ?? {}),
            fiscalYearId: fy.id,
            code,
            granularity: 'month',
            periodIndex: month,
            startsOn: start,
            endsOn: endDate.toISOString().slice(0, 10),
            status: 'open',
            id: existing?.id,
          }),
        );
        n += 1;
      }
    }
    return n;
  }

  private async currency(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const repo = manager.getRepository(Currency);
    const code = blueprint.company.currency;
    const existing = await repo.findOne({
      where: { tenantId: ctx.buyerTenantId, code },
    });
    await repo.save(
      repo.create({
        ...(existing ?? {}),
        tenantId: ctx.buyerTenantId,
        code,
        name: code === 'VND' ? 'Viet Nam Dong' : code,
        symbol: code === 'VND' ? '₫' : code,
        decimalPlaces: code === 'VND' ? 0 : 2,
        status: 'active',
        id: existing?.id,
      }),
    );
    return 1;
  }

  private async units(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const repo = manager.getRepository(UnitOfMeasure);
    for (const row of blueprint.units) {
      const existing = await repo.findOne({
        where: { tenantId: ctx.buyerTenantId, code: row.code },
      });
      await repo.save(
        repo.create({
          ...(existing ?? {}),
          tenantId: ctx.buyerTenantId,
          code: row.code,
          name: row.name,
          decimalPrecision: 4,
          roundingPolicy: 'half_up',
          status: 'active',
          id: existing?.id,
        }),
      );
    }
    return blueprint.units.length;
  }

  private async categories(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const repo = manager.getRepository(ItemCategory);
    for (const row of blueprint.categories) {
      const existing = await repo.findOne({
        where: { tenantId: ctx.buyerTenantId, code: row.code },
      });
      await repo.save(
        repo.create({
          ...(existing ?? {}),
          tenantId: ctx.buyerTenantId,
          code: row.code,
          name: row.name,
          status: 'active',
          id: existing?.id,
        }),
      );
    }
    return blueprint.categories.length;
  }

  private async items(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const repo = manager.getRepository(ItemMaster);
    const categories = await manager.getRepository(ItemCategory).find({
      where: { tenantId: ctx.buyerTenantId },
    });
    const byCode = new Map(categories.map((row) => [row.code, row.id]));
    for (const row of blueprint.items) {
      const existing = await repo.findOne({
        where: { tenantId: ctx.buyerTenantId, itemCode: row.itemCode },
      });
      await repo.save(
        repo.create({
          ...(existing ?? {}),
          tenantId: ctx.buyerTenantId,
          itemCode: row.itemCode,
          name: row.name,
          itemType: 'goods',
          categoryId: byCode.get(row.categoryCode) ?? null,
          defaultUomCode: row.uomCode,
          defaultTaxRate: row.taxRate.toFixed(2),
          technicalSpecs: {
            referenceUnitPrice: row.unitPrice,
            specs: row.specs,
            source: 'demo-blueprint-v1',
          },
          nonCatalogRequest: false,
          status: 'active',
          id: existing?.id,
        }),
      );
    }
    return blueprint.items.length;
  }

  private async locations(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const repo = manager.getRepository(DeliveryLocation);
    for (const row of blueprint.locations) {
      const existing = await repo.findOne({
        where: { tenantId: ctx.buyerTenantId, code: row.code },
      });
      await repo.save(
        repo.create({
          ...(existing ?? {}),
          tenantId: ctx.buyerTenantId,
          code: row.code,
          name: row.name,
          addressLine1: row.address,
          city: row.city,
          country: blueprint.company.country,
          status: 'active',
          id: existing?.id,
        }),
      );
    }
    return blueprint.locations.length;
  }

  private async terms(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const methods = manager.getRepository(PaymentMethod);
    let method = await methods.findOne({
      where: { tenantId: ctx.buyerTenantId, code: 'BANK' },
    });
    method = await methods.save(
      methods.create({
        ...(method ?? {}),
        tenantId: ctx.buyerTenantId,
        code: 'BANK',
        name: 'Bank transfer',
        sortOrder: 1,
        status: 'active',
        id: method?.id,
      }),
    );
    const payments = manager.getRepository(PaymentTerm);
    for (const [index, row] of blueprint.paymentTerms.entries()) {
      const existing = await payments.findOne({
        where: { tenantId: ctx.buyerTenantId, code: row.code },
      });
      await payments.save(
        payments.create({
          ...(existing ?? {}),
          tenantId: ctx.buyerTenantId,
          code: row.code,
          name: row.name,
          paymentType: 'single',
          paymentMethodId: method.id,
          isDefault: index === 1,
          status: 'active',
          id: existing?.id,
        }),
      );
    }
    const deliveries = manager.getRepository(DeliveryTerm);
    for (const [index, row] of blueprint.deliveryTerms.entries()) {
      const existing = await deliveries.findOne({
        where: { tenantId: ctx.buyerTenantId, code: row.code },
      });
      await deliveries.save(
        deliveries.create({
          ...(existing ?? {}),
          tenantId: ctx.buyerTenantId,
          code: row.code,
          name: row.name,
          leadTimeDays: row.leadTimeDays,
          leadTimeUnit: 'day',
          leadTimeBasis: 'calendar_days',
          leadTimeTrigger: 'po_issued',
          isDefault: index === 0,
          status: 'active',
          id: existing?.id,
        }),
      );
    }
    return blueprint.paymentTerms.length + blueprint.deliveryTerms.length;
  }

  private async budgets(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<number> {
    const periods = await manager
      .getRepository(FiscalPeriod)
      .createQueryBuilder('p')
      .innerJoin(FiscalYear, 'y', 'y.id = p.fiscal_year_id')
      .where('y.tenant_id = :tenantId', { tenantId: ctx.buyerTenantId })
      .getMany();
    const costs = await manager.getRepository(CostCenter).find({
      where: { tenantId: ctx.buyerTenantId },
    });
    const accounts = manager.getRepository(BudgetAccount);
    const ledger = manager.getRepository(BudgetLedgerEntry);
    const share = blueprint.departments.length * 12 || 1;
    let n = 0;
    for (const year of blueprint.years) {
      const yearIndex = Math.max(0, blueprint.years.indexOf(year));
      const yearBudget = Math.round(
        blueprint.annualBudget * (1 + blueprint.growthRate) ** yearIndex,
      );
      const monthAmount = Math.round(yearBudget / share);
      for (const cost of costs) {
        for (let month = 1; month <= 12; month += 1) {
          const period = periods.find(
            (row) => row.code === `${year}-${String(month).padStart(2, '0')}`,
          );
          if (!period) continue;
          const code = `BDG-${cost.code}-${period.code}`;
          const existing = await accounts.findOne({
            where: { tenantId: ctx.buyerTenantId, code },
          });
          const account = await accounts.save(
            accounts.create({
              ...(existing ?? {}),
              tenantId: ctx.buyerTenantId,
              fiscalPeriodId: period.id,
              costCenterId: cost.id,
              code,
              name: `${cost.name} ${period.code}`,
              allocatedAmount: money(monthAmount),
              reservedAmount: '0.00',
              committedAmount: '0.00',
              consumedAmount: '0.00',
              overspendPolicy: 'block',
              status: 'active',
              id: existing?.id,
            }),
          );
          const eventKey = `demo-allocate:${account.id}`;
          const posted = await ledger.findOne({
            where: { tenantId: ctx.buyerTenantId, eventKey },
          });
          if (!posted) {
            await ledger.save(
              ledger.create({
                tenantId: ctx.buyerTenantId,
                budgetAccountId: account.id,
                eventType: 'allocate',
                eventKey,
                sourceType: 'demo_blueprint',
                sourceId: blueprint.seed,
                allocatedDelta: money(monthAmount),
                reservedDelta: '0.00',
                committedDelta: '0.00',
                consumedDelta: '0.00',
                allocatedBalance: money(monthAmount),
                reservedBalance: '0.00',
                committedBalance: '0.00',
                consumedBalance: '0.00',
                createdByUserId: ctx.adminUserId,
              }),
            );
          }
          n += 1;
        }
      }
    }
    return n;
  }

  private async transactions(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
  ): Promise<{ counts: Record<string, number>; openPr: string | null }> {
    const counts = {
      prs: 0,
      rfqs: 0,
      quotations: 0,
      pos: 0,
      receipts: 0,
      invoices: 0,
    };
    const items = new Map(
      (
        await manager.getRepository(ItemMaster).find({
          where: { tenantId: ctx.buyerTenantId },
        })
      ).map((row) => [row.itemCode, row]),
    );
    const locations = new Map(
      (
        await manager.getRepository(DeliveryLocation).find({
          where: { tenantId: ctx.buyerTenantId },
        })
      ).map((row) => [row.code, row]),
    );
    const orgs = new Map(
      (
        await manager.getRepository(OrgUnit).find({
          where: { tenantId: ctx.buyerTenantId },
        })
      ).map((row) => [row.code, row]),
    );
    const suppliers = new Map(ctx.supplierUsers.map((row) => [row.code, row]));
    const periods = await manager
      .getRepository(FiscalPeriod)
      .createQueryBuilder('p')
      .innerJoin(FiscalYear, 'y', 'y.id = p.fiscal_year_id')
      .where('y.tenant_id = :tenantId', { tenantId: ctx.buyerTenantId })
      .getMany();
    const accounts = await manager.getRepository(BudgetAccount).find({
      where: { tenantId: ctx.buyerTenantId },
    });
    let openPr: string | null = null;
    for (const [index, scenario] of blueprint.scenarios.entries()) {
      const doc = await this.oneScenario(
        manager,
        blueprint,
        ctx,
        scenario,
        index,
        {
          items,
          locations,
          orgs,
          suppliers,
          periods,
          accounts,
        },
      );
      counts.prs += doc.pr;
      counts.rfqs += doc.rfq;
      counts.quotations += doc.quotations;
      counts.pos += doc.po;
      counts.receipts += doc.receipt;
      counts.invoices += doc.invoice;
      if (
        !openPr &&
        (scenario.kind === 'pr_draft' ||
          scenario.kind === 'pr_pending' ||
          scenario.kind === 'rfq_open')
      ) {
        openPr = doc.prNumber;
      }
    }
    return { counts, openPr };
  }

  private async oneScenario(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
    scenario: DemoScenario,
    index: number,
    maps: {
      items: Map<string, ItemMaster>;
      locations: Map<string, DeliveryLocation>;
      orgs: Map<string, OrgUnit>;
      suppliers: Map<string, DemoApplyContext['supplierUsers'][number]>;
      periods: FiscalPeriod[];
      accounts: BudgetAccount[];
    },
  ): Promise<{
    pr: number;
    rfq: number;
    quotations: number;
    po: number;
    receipt: number;
    invoice: number;
    prNumber: string;
  }> {
    const prNumber = `PR-${scenario.date.slice(0, 4)}-${String(index + 1).padStart(4, '0')}`;
    const prs = manager.getRepository(PurchaseRequisition);
    const existing = await prs.findOne({
      where: { tenantId: ctx.buyerTenantId, documentNumber: prNumber },
    });
    if (existing) {
      return {
        pr: 0,
        rfq: 0,
        quotations: 0,
        po: 0,
        receipt: 0,
        invoice: 0,
        prNumber,
      };
    }
    const period = maps.periods.find(
      (row) => row.code === scenario.date.slice(0, 7),
    );
    const org = maps.orgs.get(scenario.departmentCode);
    const location = maps.locations.get(scenario.locationCode);
    const account =
      maps.accounts.find(
        (row) =>
          row.code.includes(scenario.departmentCode) &&
          row.code.includes(scenario.date.slice(0, 7)),
      ) ?? maps.accounts[0];
    if (!period || !account) {
      throw new Error(`Missing fiscal period or budget for ${scenario.key}`);
    }
    const status = prStatus(scenario.kind);
    const when = new Date(`${scenario.date}T08:00:00.000Z`);
    const pr = await prs.save(
      prs.create({
        tenantId: ctx.buyerTenantId,
        documentNumber: prNumber,
        status,
        requisitionType: 'goods',
        currency: blueprint.company.currency,
        quotationCurrencies: [blueprint.company.currency],
        baseCurrency: blueprint.company.currency,
        fiscalPeriodId: period.id,
        title: `${scenario.priority === 'urgent' ? 'Urgent' : 'Planned'} buy ${scenario.key}`,
        orgUnitId: org?.id ?? null,
        deliveryLocationId: location?.id ?? null,
        requireDelivery: true,
        neededByDate: scenario.date,
        notes: `Demo scenario ${scenario.kind}. Fictional data.`,
        approvalStatus: approvalStatus(status),
        createdByUserId: ctx.adminUserId,
        requestedByUserId: ctx.adminUserId,
        createdAt: when,
        updatedAt: when,
      }),
    );
    const lines = manager.getRepository(PurchaseRequisitionLine);
    const savedLines: PurchaseRequisitionLine[] = [];
    for (const [lineIndex, line] of scenario.lines.entries()) {
      const item = maps.items.get(line.itemCode);
      const net = lineNet(line);
      savedLines.push(
        await lines.save(
          lines.create({
            tenantId: ctx.buyerTenantId,
            purchaseRequisitionId: pr.id,
            lineNumber: lineIndex + 1,
            lineType: 'goods',
            deliveryLocationId: location?.id ?? null,
            deliveryLocationCode: location?.code ?? null,
            deliveryLocationName: location?.name ?? null,
            deliveryAddress: location?.addressLine1 ?? null,
            budgetAccountId: account.id,
            itemMasterId: item?.id ?? null,
            quantity: line.quantity.toFixed(4),
            unitPrice: money(line.unitPrice),
            neededByDate: scenario.date,
            amount: money(net),
            orderedAmount: '0.00',
          }),
        ),
      );
    }

    let rfq = 0;
    let quotations = 0;
    let po = 0;
    let receipt = 0;
    let invoice = 0;
    const sourcingKinds = new Set(['rfq_awarded', 'rfq_open', 'rfq_declined']);
    let event: SourcingEvent | null = null;
    let eventLines: SourcingEventLine[] = [];
    if (sourcingKinds.has(scenario.kind)) {
      const created = await this.rfq(
        manager,
        blueprint,
        ctx,
        scenario,
        pr,
        savedLines,
        maps.suppliers,
        when,
      );
      event = created.event;
      eventLines = created.lines;
      quotations = created.quotations;
      rfq = 1;
    }
    if (
      scenario.kind === 'direct_po' ||
      scenario.kind === 'rfq_awarded' ||
      scenario.kind === 'emergency'
    ) {
      const awarded = maps.suppliers.get(
        scenario.awardedSupplierCode ?? scenario.supplierCodes[0],
      );
      if (awarded && location) {
        const created = await this.purchaseOrder(
          manager,
          blueprint,
          ctx,
          scenario,
          pr,
          savedLines,
          event,
          eventLines,
          awarded,
          location,
          when,
        );
        po = 1;
        if (
          scenario.date < new Date().toISOString().slice(0, 10) &&
          scenario.kind !== 'emergency'
        ) {
          receipt = await this.receipt(manager, ctx, created, location, when);
          invoice = await this.invoice(
            manager,
            blueprint,
            ctx,
            created,
            awarded,
            scenario,
            when,
          );
        }
      }
    }
    return { pr: 1, rfq, quotations, po, receipt, invoice, prNumber };
  }

  private async rfq(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
    scenario: DemoScenario,
    pr: PurchaseRequisition,
    prLines: PurchaseRequisitionLine[],
    suppliers: Map<string, DemoApplyContext['supplierUsers'][number]>,
    when: Date,
  ): Promise<{
    event: SourcingEvent;
    lines: SourcingEventLine[];
    quotations: number;
  }> {
    const events = manager.getRepository(SourcingEvent);
    const event = await events.save(
      events.create({
        tenantId: ctx.buyerTenantId,
        documentNumber: pr.documentNumber.replace('PR-', 'RFQ-'),
        eventType: 'rfq',
        status: scenario.kind === 'rfq_awarded' ? 'closed' : 'sent',
        title: `RFQ for ${pr.documentNumber}`,
        responseDeadline:
          scenario.kind === 'rfq_open'
            ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            : when,
        responseStartAt: when,
        quotationsOpenedAt: scenario.kind === 'rfq_awarded' ? when : null,
        idempotencyKey: `demo:${blueprint.seed}:${scenario.key}`,
        createdByUserId: ctx.adminUserId,
        createdAt: when,
        updatedAt: when,
      }),
    );
    const lineRepo = manager.getRepository(SourcingEventLine);
    const lines: SourcingEventLine[] = [];
    for (const prLine of prLines) {
      lines.push(
        await lineRepo.save(
          lineRepo.create({
            tenantId: ctx.buyerTenantId,
            sourcingEventId: event.id,
            purchaseRequisitionId: pr.id,
            purchaseRequisitionLineId: prLine.id,
            amount: prLine.amount,
          }),
        ),
      );
    }
    const invites = manager.getRepository(SourcingEventSupplierInvitation);
    const relationships = manager.getRepository(BuyerSupplierRelationship);
    let quotations = 0;
    for (const [index, code] of scenario.supplierCodes.entries()) {
      const supplier = suppliers.get(code);
      if (!supplier) continue;
      const relationship = await relationships.findOne({
        where: {
          buyerTenantId: ctx.buyerTenantId,
          supplierTenantId: supplier.tenantId,
        },
      });
      if (!relationship) continue;
      const declined = scenario.kind === 'rfq_declined' && index > 0;
      const awaitingQuote = scenario.kind === 'rfq_open' && index === 0;
      const invitation = await invites.save(
        invites.create({
          tenantId: ctx.buyerTenantId,
          sourcingEventId: event.id,
          buyerSupplierRelationshipId: relationship.id,
          supplierTenantId: supplier.tenantId,
          status: declined ? 'declined' : 'accepted',
          invitedByUserId: ctx.adminUserId,
          inviteBatchKey: `demo:${scenario.key}`,
          respondedAt: when,
        }),
      );
      if (!declined && !awaitingQuote) {
        await this.quotation(
          manager,
          blueprint,
          scenario,
          event,
          invitation,
          lines,
          supplier,
          index,
          when,
        );
        quotations += 1;
      }
    }
    return { event, lines, quotations };
  }

  private async quotation(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    scenario: DemoScenario,
    event: SourcingEvent,
    invitation: SourcingEventSupplierInvitation,
    lines: SourcingEventLine[],
    supplier: DemoApplyContext['supplierUsers'][number],
    supplierIndex: number,
    when: Date,
  ): Promise<void> {
    const factor = 0.94 + supplierIndex * 0.07;
    const quoteLines = scenario.lines.map((line, i) => {
      const unitPrice = Math.round(line.unitPrice * factor);
      const net = Math.round(line.quantity * unitPrice * 100) / 100;
      const tax = Math.round(net * (line.taxRate / 100) * 100) / 100;
      return {
        sourcingEventLineId: lines[i].id,
        quantity: line.quantity,
        unitPrice,
        tax,
        total: Math.round((net + tax) * 100) / 100,
      };
    });
    const total = quoteLines.reduce((sum, line) => sum + line.total, 0);
    const quotes = manager.getRepository(SupplierQuotation);
    const quote = await quotes.save(
      quotes.create({
        buyerTenantId: invitation.tenantId,
        supplierTenantId: supplier.tenantId,
        sourcingEventId: event.id,
        sourcingEventSupplierInvitationId: invitation.id,
        documentNumber: `${event.documentNumber}-Q${supplierIndex + 1}`,
        status: 'submitted',
        currency: blueprint.company.currency,
        validityDate: scenario.date,
        leadTimeDays: 15 + supplierIndex * 5,
        totalAmount: money(total),
        submittedAt: when,
        createdByUserId: supplier.userId,
        revisionNumber: supplierIndex === 0 ? 1 : 0,
      }),
    );
    const repo = manager.getRepository(SupplierQuotationLine);
    for (const line of quoteLines) {
      await repo.save(
        repo.create({
          tenantId: supplier.tenantId,
          supplierQuotationId: quote.id,
          sourcingEventLineId: line.sourcingEventLineId,
          quantity: line.quantity.toFixed(4),
          unitPrice: money(line.unitPrice),
          taxAmount: money(line.tax),
          lineTotal: money(line.total),
          neededByDate: scenario.date,
          expectedDeliveryDate: scenario.date,
        }),
      );
    }
  }

  private async purchaseOrder(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
    scenario: DemoScenario,
    pr: PurchaseRequisition,
    prLines: PurchaseRequisitionLine[],
    event: SourcingEvent | null,
    eventLines: SourcingEventLine[],
    supplier: DemoApplyContext['supplierUsers'][number],
    location: DeliveryLocation,
    when: Date,
  ): Promise<{ order: PurchaseOrder; lines: PurchaseOrderLine[] }> {
    const priced = scenario.lines.map((line) => {
      const net = lineNet(line);
      const gross = lineGross(line);
      return { net, tax: Math.round((gross - net) * 100) / 100, gross };
    });
    const total = priced.reduce((sum, line) => sum + line.gross, 0);
    const orders = manager.getRepository(PurchaseOrder);
    const order = await orders.save(
      orders.create({
        sourceType: event ? 'rfq' : 'pr',
        sourcePurchaseRequisitionId: pr.id,
        poDate: scenario.date,
        poType: scenario.priority === 'urgent' ? 'urgent' : 'standard',
        tenantId: ctx.buyerTenantId,
        supplierTenantId: supplier.tenantId,
        sourcingEventId: event?.id ?? null,
        documentNumber: pr.documentNumber.replace('PR-', 'PO-'),
        status: 'issued',
        approvalStatus: 'approved',
        supplierConfirmationStatus:
          scenario.kind === 'emergency' ? 'pending' : 'acknowledged',
        currency: blueprint.company.currency,
        baseCurrency: blueprint.company.currency,
        exchangeRate: '1',
        totalAmount: money(total),
        shippingAmount: '0.00',
        deliveryLocationId: location.id,
        paymentTerms: 'NET30',
        issuedAt: when,
        createdByUserId: ctx.adminUserId,
        createdAt: when,
        updatedAt: when,
      }),
    );
    const repo = manager.getRepository(PurchaseOrderLine);
    const lines: PurchaseOrderLine[] = [];
    for (const [index, line] of scenario.lines.entries()) {
      lines.push(
        await repo.save(
          repo.create({
            tenantId: ctx.buyerTenantId,
            purchaseOrderId: order.id,
            lineNumber: index + 1,
            purchaseRequisitionLineId: prLines[index].id,
            sourcingEventLineId: eventLines[index]?.id ?? null,
            unitPrice: money(line.unitPrice),
            shippingAmount: '0.00',
            taxAmount: money(priced[index].tax),
            lineTotal: money(priced[index].gross),
            quantity: line.quantity.toFixed(4),
          }),
        ),
      );
    }
    return { order, lines };
  }

  private async receipt(
    manager: EntityManager,
    ctx: DemoApplyContext,
    created: { order: PurchaseOrder; lines: PurchaseOrderLine[] },
    location: DeliveryLocation,
    when: Date,
  ): Promise<number> {
    const receipts = manager.getRepository(GoodsReceipt);
    const receipt = await receipts.save(
      receipts.create({
        tenantId: ctx.buyerTenantId,
        purchaseOrderId: created.order.id,
        deliveryLocationId: location.id,
        documentNumber: created.order.documentNumber.replace('PO-', 'GRN-'),
        status: 'posted',
        createIdempotencyKey: `demo-grn:${created.order.id}`,
        postIdempotencyKey: `demo-grn-post:${created.order.id}`,
        postedAt: when,
        postedByUserId: ctx.adminUserId,
        createdByUserId: ctx.adminUserId,
        createdAt: when,
      }),
    );
    const lines = manager.getRepository(GoodsReceiptLine);
    for (const line of created.lines) {
      await lines.save(
        lines.create({
          tenantId: ctx.buyerTenantId,
          goodsReceiptId: receipt.id,
          purchaseOrderLineId: line.id,
          quantityAccepted: line.quantity ?? '0.0000',
          quantityRejected: '0.0000',
        }),
      );
    }
    return 1;
  }

  private async invoice(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
    created: { order: PurchaseOrder; lines: PurchaseOrderLine[] },
    supplier: DemoApplyContext['supplierUsers'][number],
    scenario: DemoScenario,
    when: Date,
  ): Promise<number> {
    const tax = created.lines.reduce(
      (sum, line) => sum + Number(line.taxAmount),
      0,
    );
    const total = Number(created.order.totalAmount);
    const invoices = manager.getRepository(SupplierInvoice);
    const invoice = await invoices.save(
      invoices.create({
        tenantId: ctx.buyerTenantId,
        supplierTenantId: supplier.tenantId,
        purchaseOrderId: created.order.id,
        supplierInvoiceNumber: created.order.documentNumber.replace(
          'PO-',
          'INV-',
        ),
        invoiceDate: scenario.date,
        currency: blueprint.company.currency,
        subtotalAmount: money(total - tax),
        taxTotalAmount: money(tax),
        totalAmount: money(total),
        status: 'submitted',
        createIdempotencyKey: `demo-inv:${created.order.id}`,
        submittedAt: when,
        createdByUserId: supplier.userId,
        createdAt: when,
      }),
    );
    const lines = manager.getRepository(SupplierInvoiceLine);
    for (const [index, line] of created.lines.entries()) {
      await lines.save(
        lines.create({
          tenantId: ctx.buyerTenantId,
          supplierInvoiceId: invoice.id,
          purchaseOrderLineId: line.id,
          lineNumber: index + 1,
          quantity: line.quantity ?? '1.0000',
          unitPrice: line.unitPrice,
          taxAmount: line.taxAmount,
          lineTotal: line.lineTotal,
        }),
      );
    }
    return 1;
  }

  private async notify(
    manager: EntityManager,
    blueprint: DemoBlueprint,
    ctx: DemoApplyContext,
    openPr: string | null,
  ): Promise<number> {
    const repo = manager.getRepository(InAppNotification);
    await repo.save(
      repo.create({
        tenantId: ctx.buyerTenantId,
        recipientUserId: ctx.adminUserId,
        eventType: 'demo.ready',
        title: `${blueprint.company.name} demo is ready`,
        body: openPr
          ? `Historical purchasing data is loaded. ${openPr} is waiting for you to continue.`
          : 'Historical purchasing data is loaded. You can create a new requisition at any time.',
        payload: { seed: blueprint.seed },
      }),
    );
    return 1;
  }
}

function prStatus(kind: ScenarioKind): PurchaseRequisition['status'] {
  switch (kind) {
    case 'pr_rejected':
      return 'rejected';
    case 'pr_cancelled':
      return 'cancelled';
    case 'pr_draft':
      return 'draft';
    case 'pr_pending':
      return 'pending_approval';
    case 'rfq_open':
    case 'rfq_declined':
      return 'approved';
    default:
      return 'approved';
  }
}

function approvalStatus(
  status: PurchaseRequisition['status'],
): PurchaseRequisition['approvalStatus'] {
  if (status === 'approved' || status === 'closed') return 'approved';
  if (status === 'rejected') return 'rejected';
  if (status === 'pending_approval') return 'pending';
  if (status === 'returned') return 'returned';
  return 'none';
}
