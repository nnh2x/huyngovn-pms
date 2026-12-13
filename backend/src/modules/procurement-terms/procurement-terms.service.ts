import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  addMoney,
  asMoney,
  compareMoney,
  parseMoney,
} from '../../common/money';
import {
  paginationSkipTake,
  toPaginatedResult,
  type PaginationQueryDto,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import { DeliveryTerm } from '../../database/entities/delivery-term.entity';
import { NegotiationTermRevision } from '../../database/entities/negotiation-term-revision.entity';
import { PaymentMethod } from '../../database/entities/payment-method.entity';
import { PaymentTerm } from '../../database/entities/payment-term.entity';
import { PaymentTermSchedule } from '../../database/entities/payment-term-schedule.entity';
import { ShippingMethod } from '../../database/entities/shipping-method.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type {
  CreateDeliveryTermDto,
  CreatePaymentMethodDto,
  CreatePaymentTermDto,
  CreateShippingMethodDto,
  DuplicateTermDto,
  PaymentScheduleInputDto,
  TermResponseDto,
  UpdateDeliveryTermDto,
  UpdatePaymentMethodDto,
  UpdatePaymentTermDto,
  UpdateShippingMethodDto,
} from './dto/procurement-terms.dto';

export type TermConfig = {
  isRequired: boolean;
  isNegotiable: boolean;
  allowDeviation: boolean;
};

export type PaymentScheduleSnapshot = {
  sequence: number;
  milestoneName: string;
  paymentPercentage: string;
  paymentTrigger: string;
  customTriggerDescription: string | null;
  dueDays: number;
  remark: string | null;
};

export type PaymentTermSnapshot = {
  termId: string;
  code: string;
  name: string;
  paymentType: string;
  paymentMethodId: string;
  paymentMethod: { code: string; name: string } | null;
  earlyPaymentDiscount: string | null;
  earlyPaymentDays: number | null;
  additionalTerms: string | null;
  schedules: PaymentScheduleSnapshot[];
} & TermConfig;

export type DeliveryTermSnapshot = {
  termId: string;
  code: string;
  name: string;
  leadTimeDays: number | null;
  leadTimeUnit: string | null;
  leadTimeBasis: string | null;
  leadTimeTrigger: string | null;
  shippingMethodId: string | null;
  shippingMethod: { code: string; name: string } | null;
  freightResponsibility: string;
  shippingCostType: string;
  allowPartialDelivery: boolean;
  allowEarlyDelivery: boolean;
  shippingInsuranceRequired: boolean;
  packagingRequirements: string | null;
  inspectionRequired: boolean;
  deliveryInstructions: string | null;
  additionalTerms: string | null;
} & TermConfig;

const DEFAULT_CONFIG: TermConfig = {
  isRequired: false,
  isNegotiable: true,
  allowDeviation: true,
};

const DEFAULT_PAYMENT_METHODS: Array<[string, string]> = [
  ['BANK_TRANSFER', 'Bank Transfer'],
  ['TT', 'Telegraphic Transfer (T/T)'],
  ['LC', 'Letter of Credit (L/C)'],
  ['CASH', 'Cash'],
  ['CHEQUE', 'Cheque'],
  ['OTHER', 'Other'],
];

const DEFAULT_SHIPPING_METHODS: Array<[string, string]> = [
  ['ROAD', 'Road Freight'],
  ['SEA', 'Sea Freight'],
  ['AIR', 'Air Freight'],
  ['RAIL', 'Rail Freight'],
  ['EXPRESS', 'Express Delivery'],
  ['SUPPLIER_DELIVERY', 'Supplier Delivery'],
  ['BUYER_PICKUP', 'Buyer Pickup'],
  ['MULTIMODAL', 'Multimodal Transport'],
];

/** Human-readable payment schedule summary, e.g. "30% Advance / 70% Net 30". */
export function paymentTermSummary(
  snapshot: PaymentTermSnapshot | null | undefined,
): string {
  if (!snapshot) return '';
  const parts = (snapshot.schedules ?? []).map(
    (s) =>
      `${asMoney(s.paymentPercentage).replace(/\.00$/, '')}% ${s.milestoneName}`,
  );
  return `${snapshot.code}${parts.length ? ` — ${parts.join(' / ')}` : ''}`;
}

@Injectable()
export class ProcurementTermsService {
  constructor(
    @InjectRepository(PaymentMethod)
    private readonly paymentMethods: Repository<PaymentMethod>,
    @InjectRepository(ShippingMethod)
    private readonly shippingMethods: Repository<ShippingMethod>,
    @InjectRepository(PaymentTerm)
    private readonly paymentTerms: Repository<PaymentTerm>,
    @InjectRepository(PaymentTermSchedule)
    private readonly schedules: Repository<PaymentTermSchedule>,
    @InjectRepository(DeliveryTerm)
    private readonly deliveryTerms: Repository<DeliveryTerm>,
    @InjectRepository(NegotiationTermRevision)
    private readonly termRevisions: Repository<NegotiationTermRevision>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  private tenantId(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  // ---------- defaults seeding ----------

  private async ensureDefaultMethods(
    tenantId: string,
    userId: string,
  ): Promise<void> {
    if ((await this.paymentMethods.count({ where: { tenantId } })) === 0) {
      await this.paymentMethods.save(
        DEFAULT_PAYMENT_METHODS.map(([code, name], i) =>
          this.paymentMethods.create({
            tenantId,
            code,
            name,
            sortOrder: i,
            status: 'active',
            createdBy: userId,
            updatedBy: userId,
          }),
        ),
      );
    }
    if ((await this.shippingMethods.count({ where: { tenantId } })) === 0) {
      await this.shippingMethods.save(
        DEFAULT_SHIPPING_METHODS.map(([code, name], i) =>
          this.shippingMethods.create({
            tenantId,
            code,
            name,
            sortOrder: i,
            status: 'active',
            createdBy: userId,
            updatedBy: userId,
          }),
        ),
      );
    }
  }

  private async methodByCodePayment(tenantId: string, code: string) {
    return this.paymentMethods.findOne({ where: { tenantId, code } });
  }

  private async methodByCodeShipping(tenantId: string, code: string) {
    return this.shippingMethods.findOne({ where: { tenantId, code } });
  }

  private async ensureExampleTerms(
    tenantId: string,
    userId: string,
  ): Promise<void> {
    await this.ensureDefaultMethods(tenantId, userId);
    if ((await this.paymentTerms.count({ where: { tenantId } })) === 0) {
      const bank = await this.methodByCodePayment(tenantId, 'BANK_TRANSFER');
      if (bank) {
        const mk = (
          code: string,
          name: string,
          type: string,
          isDefault: boolean,
          schedules: Array<Partial<PaymentScheduleInputDto>>,
        ) =>
          this.paymentTerms.create({
            tenantId,
            code,
            name,
            paymentType: type as never,
            paymentMethodId: bank.id,
            isDefault,
            status: 'active',
            createdBy: userId,
            updatedBy: userId,
            schedules: schedules.map((s, i) => ({
              tenantId,
              sequence: i + 1,
              milestoneName: s.milestoneName!,
              paymentPercentage: s.paymentPercentage!,
              paymentTrigger: s.paymentTrigger! as never,
              dueDays: s.dueDays ?? 0,
            })),
          });
        await this.paymentTerms.save([
          mk('NET30', 'Net 30 Days', 'single', true, [
            {
              milestoneName: 'Net 30',
              paymentPercentage: '100',
              paymentTrigger: 'invoice_received',
              dueDays: 30,
            },
          ]),
          mk('NET60', 'Net 60 Days', 'single', false, [
            {
              milestoneName: 'Net 60',
              paymentPercentage: '100',
              paymentTrigger: 'invoice_received',
              dueDays: 60,
            },
          ]),
          mk('ADV30-70', 'Advance 30/70', 'installment', false, [
            {
              milestoneName: 'Advance',
              paymentPercentage: '30',
              paymentTrigger: 'po_issued',
              dueDays: 0,
            },
            {
              milestoneName: 'Net 30 after acceptance',
              paymentPercentage: '70',
              paymentTrigger: 'acceptance_completed',
              dueDays: 30,
            },
          ]),
          mk('COD', 'Cash on Delivery', 'single', false, [
            {
              milestoneName: 'Cash on delivery',
              paymentPercentage: '100',
              paymentTrigger: 'goods_received',
              dueDays: 0,
            },
          ]),
        ]);
      }
    }
    if ((await this.deliveryTerms.count({ where: { tenantId } })) === 0) {
      const road = await this.methodByCodeShipping(tenantId, 'ROAD');
      const pickup = await this.methodByCodeShipping(tenantId, 'BUYER_PICKUP');
      const express = await this.methodByCodeShipping(tenantId, 'EXPRESS');
      await this.deliveryTerms.save([
        this.deliveryTerms.create({
          tenantId,
          code: 'STD15',
          name: 'Standard Delivery 15 days',
          leadTimeDays: 15,
          leadTimeUnit: 'day',
          leadTimeBasis: 'calendar_days',
          leadTimeTrigger: 'po_issued',
          shippingMethodId: road?.id ?? null,
          freightResponsibility: 'supplier',
          shippingCostType: 'separate_charge',
          isDefault: true,
          status: 'active',
          createdBy: userId,
          updatedBy: userId,
        }),
        this.deliveryTerms.create({
          tenantId,
          code: 'EXPRESS',
          name: 'Express Delivery',
          leadTimeDays: 2,
          leadTimeUnit: 'day',
          leadTimeBasis: 'calendar_days',
          leadTimeTrigger: 'po_issued',
          shippingMethodId: express?.id ?? null,
          freightResponsibility: 'supplier',
          shippingCostType: 'separate_charge',
          isDefault: false,
          status: 'active',
          createdBy: userId,
          updatedBy: userId,
        }),
        this.deliveryTerms.create({
          tenantId,
          code: 'PICKUP',
          name: 'Buyer Pickup',
          leadTimeDays: null,
          leadTimeUnit: null,
          leadTimeBasis: null,
          leadTimeTrigger: null,
          shippingMethodId: pickup?.id ?? null,
          freightResponsibility: 'buyer',
          shippingCostType: 'buyer_arranged',
          isDefault: false,
          status: 'active',
          createdBy: userId,
          updatedBy: userId,
        }),
      ]);
    }
  }

  // ---------- validation helpers ----------

  validateScheduleSet(
    schedules: Array<Partial<PaymentScheduleInputDto>>,
    paymentType: string,
  ): void {
    if (!schedules?.length) {
      throw new BadRequestException(
        'Payment term needs at least one payment schedule',
      );
    }
    if (paymentType === 'single' && schedules.length !== 1) {
      throw new BadRequestException(
        'Single payment terms must have exactly one payment schedule',
      );
    }
    if (paymentType === 'installment' && schedules.length < 2) {
      throw new BadRequestException(
        'Installment payment terms need at least two payment schedules',
      );
    }
    let total = '0.00';
    for (const s of schedules) {
      if (!s.milestoneName?.trim()) {
        throw new BadRequestException(
          'Every payment schedule needs a milestone name',
        );
      }
      const pct = parseMoney(s.paymentPercentage ?? '0', 'paymentPercentage');
      if (compareMoney(pct, '0.00') <= 0 || compareMoney(pct, '100.00') > 0) {
        throw new BadRequestException(
          'Payment percentage must be greater than 0 and at most 100',
        );
      }
      total = addMoney(total, pct);
      if ((s.dueDays ?? 0) < 0) {
        throw new BadRequestException('Due days cannot be negative');
      }
      if (
        s.paymentTrigger === 'custom' &&
        !s.customTriggerDescription?.trim()
      ) {
        throw new BadRequestException(
          'Custom payment trigger requires a trigger description',
        );
      }
    }
    if (compareMoney(total, '100.00') !== 0) {
      throw new BadRequestException(
        `Payment schedule percentages must total 100% (currently ${asMoney(total)}%)`,
      );
    }
  }

  private validateEarlyPayment(
    discount: string | null | undefined,
    days: number | null | undefined,
  ): void {
    if (discount != null && discount !== '') {
      const value = parseMoney(discount, 'earlyPaymentDiscount');
      if (
        compareMoney(value, '0.00') < 0 ||
        compareMoney(value, '100.00') > 0
      ) {
        throw new BadRequestException(
          'Early payment discount must be between 0 and 100',
        );
      }
      if (compareMoney(value, '0.00') > 0 && !(days && days > 0)) {
        throw new BadRequestException(
          'Early payment days must be greater than 0 when an early payment discount applies',
        );
      }
    }
  }

  private validateFreightConsistency(freight: string, costType: string): void {
    if (costType === 'free_shipping' && freight === 'buyer') {
      throw new BadRequestException(
        'Free shipping cannot be assigned to buyer freight responsibility',
      );
    }
    if (costType === 'buyer_arranged' && freight !== 'buyer') {
      throw new BadRequestException(
        'Buyer-arranged shipping requires buyer freight responsibility',
      );
    }
    if (costType === 'included_in_item_price' && freight !== 'supplier') {
      throw new BadRequestException(
        'Shipping included in item price requires supplier freight responsibility',
      );
    }
  }

  // ---------- payment methods ----------

  async listPaymentMethods(user: RequestUser, activeOnly = false) {
    const tenantId = this.tenantId(user);
    await this.ensureDefaultMethods(tenantId, user.sub);
    return this.paymentMethods.find({
      where: { tenantId, ...(activeOnly ? { status: 'active' as const } : {}) },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  async createPaymentMethod(dto: CreatePaymentMethodDto, user: RequestUser) {
    const tenantId = this.tenantId(user);
    await this.ensureDefaultMethods(tenantId, user.sub);
    if (
      await this.paymentMethods.findOne({ where: { tenantId, code: dto.code } })
    ) {
      throw new ConflictException(
        `Payment method code ${dto.code} already exists`,
      );
    }
    const saved = await this.paymentMethods.save(
      this.paymentMethods.create({
        tenantId,
        code: dto.code,
        name: dto.name,
        description: dto.description ?? null,
        sortOrder: dto.sortOrder ?? 0,
        status: (dto.status as never) ?? 'active',
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'payment_method.created',
      resourceType: 'payment_method',
      resourceId: saved.id,
    });
    return saved;
  }

  async updatePaymentMethod(
    id: string,
    dto: UpdatePaymentMethodDto,
    user: RequestUser,
  ) {
    const tenantId = this.tenantId(user);
    const row = await this.paymentMethods.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Payment method not found');
    if (dto.name != null) row.name = dto.name;
    if (dto.description !== undefined)
      row.description = dto.description ?? null;
    if (dto.sortOrder !== undefined) row.sortOrder = dto.sortOrder;
    if (dto.status) row.status = dto.status as never;
    row.updatedBy = user.sub;
    return this.paymentMethods.save(row);
  }

  // ---------- shipping methods ----------

  async listShippingMethods(user: RequestUser, activeOnly = false) {
    const tenantId = this.tenantId(user);
    await this.ensureDefaultMethods(tenantId, user.sub);
    return this.shippingMethods.find({
      where: { tenantId, ...(activeOnly ? { status: 'active' as const } : {}) },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  async createShippingMethod(dto: CreateShippingMethodDto, user: RequestUser) {
    const tenantId = this.tenantId(user);
    await this.ensureDefaultMethods(tenantId, user.sub);
    if (
      await this.shippingMethods.findOne({
        where: { tenantId, code: dto.code },
      })
    ) {
      throw new ConflictException(
        `Shipping method code ${dto.code} already exists`,
      );
    }
    const saved = await this.shippingMethods.save(
      this.shippingMethods.create({
        tenantId,
        code: dto.code,
        name: dto.name,
        description: dto.description ?? null,
        sortOrder: dto.sortOrder ?? 0,
        status: (dto.status as never) ?? 'active',
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'shipping_method.created',
      resourceType: 'shipping_method',
      resourceId: saved.id,
    });
    return saved;
  }

  async updateShippingMethod(
    id: string,
    dto: UpdateShippingMethodDto,
    user: RequestUser,
  ) {
    const tenantId = this.tenantId(user);
    const row = await this.shippingMethods.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Shipping method not found');
    if (dto.name != null) row.name = dto.name;
    if (dto.description !== undefined)
      row.description = dto.description ?? null;
    if (dto.sortOrder !== undefined) row.sortOrder = dto.sortOrder;
    if (dto.status) row.status = dto.status as never;
    row.updatedBy = user.sub;
    return this.shippingMethods.save(row);
  }

  // ---------- payment terms ----------

  private async loadPaymentTermFull(
    tenantId: string,
    id: string,
  ): Promise<PaymentTerm> {
    const term = await this.paymentTerms.findOne({
      where: { id, tenantId },
      relations: { schedules: true },
    });
    if (!term) throw new NotFoundException('Payment term not found');
    term.schedules = [...(term.schedules ?? [])].sort(
      (a, b) => a.sequence - b.sequence,
    );
    return term;
  }

  private async assertPaymentMethodUsable(tenantId: string, methodId: string) {
    const method = await this.paymentMethods.findOne({
      where: { id: methodId, tenantId },
    });
    if (!method)
      throw new BadRequestException('Payment method not found in tenant');
    if (method.status !== 'active') {
      throw new BadRequestException('Payment method is inactive');
    }
    return method;
  }

  async listPaymentTerms(
    user: RequestUser,
    query: PaginationQueryDto & {
      search?: string;
      status?: string;
      paymentType?: string;
    },
  ): Promise<PaginatedResult<PaymentTerm>> {
    const tenantId = this.tenantId(user);
    await this.ensureExampleTerms(tenantId, user.sub);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.paymentTerms
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.schedules', 's')
      .where('t.tenantId = :tenantId', { tenantId });
    if (query.status)
      qb.andWhere('t.status = :status', { status: query.status });
    if (query.paymentType)
      qb.andWhere('t.paymentType = :type', { type: query.paymentType });
    if (query.search?.trim()) {
      qb.andWhere('(t.code ILIKE :q OR t.name ILIKE :q)', {
        q: `%${query.search.trim()}%`,
      });
    }
    qb.orderBy('t.createdAt', 'DESC').skip(skip).take(take);
    const [rows, total] = await qb.getManyAndCount();
    for (const r of rows) {
      r.schedules = [...(r.schedules ?? [])].sort(
        (a, b) => a.sequence - b.sequence,
      );
    }
    return toPaginatedResult(rows, total, page, limit);
  }

  async listActivePaymentTerms(user: RequestUser) {
    const tenantId = this.tenantId(user);
    await this.ensureExampleTerms(tenantId, user.sub);
    const rows = await this.paymentTerms.find({
      where: { tenantId, status: 'active' },
      relations: { schedules: true },
      order: { name: 'ASC' },
    });
    for (const r of rows) {
      r.schedules = [...(r.schedules ?? [])].sort(
        (a, b) => a.sequence - b.sequence,
      );
    }
    return rows;
  }

  async getPaymentTerm(id: string, user: RequestUser) {
    const tenantId = this.tenantId(user);
    return this.loadPaymentTermFull(tenantId, id);
  }

  async createPaymentTerm(dto: CreatePaymentTermDto, user: RequestUser) {
    const tenantId = this.tenantId(user);
    await this.ensureDefaultMethods(tenantId, user.sub);
    await this.assertPaymentMethodUsable(tenantId, dto.paymentMethodId);
    this.validateScheduleSet(dto.schedules, dto.paymentType);
    this.validateEarlyPayment(dto.earlyPaymentDiscount, dto.earlyPaymentDays);
    if (
      await this.paymentTerms.findOne({ where: { tenantId, code: dto.code } })
    ) {
      throw new ConflictException(
        `Payment term code ${dto.code} already exists`,
      );
    }
    const status = (dto.status as never) ?? 'active';
    if (dto.isDefault && status !== 'active') {
      throw new BadRequestException('Default payment term must be active');
    }
    return this.dataSource.transaction(async (manager) => {
      if (dto.isDefault) {
        await manager.update(
          PaymentTerm,
          { tenantId, isDefault: true },
          { isDefault: false },
        );
      }
      const term = await manager.save(
        manager.create(PaymentTerm, {
          tenantId,
          code: dto.code,
          name: dto.name,
          description: dto.description ?? null,
          paymentType: dto.paymentType as never,
          paymentMethodId: dto.paymentMethodId,
          earlyPaymentDiscount: dto.earlyPaymentDiscount ?? null,
          earlyPaymentDays: dto.earlyPaymentDays ?? null,
          additionalTerms: dto.additionalTerms ?? null,
          isDefault: dto.isDefault ?? false,
          status,
          createdBy: user.sub,
          updatedBy: user.sub,
        }),
      );
      await manager.save(
        dto.schedules.map((s, i) =>
          manager.create(PaymentTermSchedule, {
            tenantId,
            paymentTermId: term.id,
            sequence: s.sequence ?? i + 1,
            milestoneName: s.milestoneName,
            paymentPercentage: parseMoney(
              s.paymentPercentage,
              'paymentPercentage',
            ),
            paymentTrigger: s.paymentTrigger as never,
            customTriggerDescription: s.customTriggerDescription ?? null,
            dueDays: s.dueDays ?? 0,
            remark: s.remark ?? null,
          }),
        ),
      );
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'payment_term.created',
        resourceType: 'payment_term',
        resourceId: term.id,
      });
      return this.loadPaymentTermFull(tenantId, term.id);
    });
  }

  async updatePaymentTerm(
    id: string,
    dto: UpdatePaymentTermDto,
    user: RequestUser,
  ) {
    const tenantId = this.tenantId(user);
    const existing = await this.loadPaymentTermFull(tenantId, id);
    const nextType = dto.paymentType ?? existing.paymentType;
    const nextSchedules = dto.schedules ?? existing.schedules;
    this.validateScheduleSet(
      nextSchedules.map((s) => ({
        milestoneName: s.milestoneName,
        paymentPercentage: s.paymentPercentage,
        paymentTrigger: s.paymentTrigger as never,
        customTriggerDescription: s.customTriggerDescription ?? undefined,
        dueDays: s.dueDays,
      })),
      nextType,
    );
    this.validateEarlyPayment(
      dto.earlyPaymentDiscount ?? existing.earlyPaymentDiscount,
      dto.earlyPaymentDays ?? existing.earlyPaymentDays,
    );
    if (dto.paymentMethodId) {
      await this.assertPaymentMethodUsable(tenantId, dto.paymentMethodId);
    }
    const nextIsDefault = dto.isDefault ?? existing.isDefault;
    const nextStatus = dto.status ?? existing.status;
    if (nextIsDefault && nextStatus !== 'active') {
      throw new BadRequestException('Default payment term must be active');
    }
    return this.dataSource.transaction(async (manager) => {
      if (nextIsDefault) {
        await manager.update(
          PaymentTerm,
          { tenantId, isDefault: true },
          { isDefault: false },
        );
      }
      if (dto.name != null) existing.name = dto.name;
      if (dto.description !== undefined)
        existing.description = dto.description ?? null;
      existing.paymentType = nextType as never;
      if (dto.paymentMethodId) existing.paymentMethodId = dto.paymentMethodId;
      if (dto.earlyPaymentDiscount !== undefined) {
        existing.earlyPaymentDiscount = dto.earlyPaymentDiscount ?? null;
      }
      if (dto.earlyPaymentDays !== undefined) {
        existing.earlyPaymentDays = dto.earlyPaymentDays ?? null;
      }
      if (dto.additionalTerms !== undefined) {
        existing.additionalTerms = dto.additionalTerms ?? null;
      }
      existing.isDefault = nextIsDefault;
      existing.status = nextStatus as never;
      existing.updatedBy = user.sub;
      const saved = await manager.save(existing);
      if (dto.schedules) {
        await manager.delete(PaymentTermSchedule, { paymentTermId: id });
        await manager.save(
          dto.schedules.map((s, i) =>
            manager.create(PaymentTermSchedule, {
              tenantId,
              paymentTermId: id,
              sequence: s.sequence ?? i + 1,
              milestoneName: s.milestoneName,
              paymentPercentage: parseMoney(
                s.paymentPercentage,
                'paymentPercentage',
              ),
              paymentTrigger: s.paymentTrigger as never,
              customTriggerDescription: s.customTriggerDescription ?? null,
              dueDays: s.dueDays ?? 0,
              remark: s.remark ?? null,
            }),
          ),
        );
      }
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'payment_term.updated',
        resourceType: 'payment_term',
        resourceId: id,
      });
      void saved;
      return this.loadPaymentTermFull(tenantId, id);
    });
  }

  async duplicatePaymentTerm(
    id: string,
    dto: DuplicateTermDto,
    user: RequestUser,
  ) {
    const tenantId = this.tenantId(user);
    const source = await this.loadPaymentTermFull(tenantId, id);
    let code = dto.code ?? `${source.code}-COPY`;
    let n = 2;
    while (await this.paymentTerms.findOne({ where: { tenantId, code } })) {
      code = `${source.code}-COPY-${n}`;
      n += 1;
    }
    return this.createPaymentTerm(
      {
        code,
        name: dto.name ?? `${source.name} (copy)`,
        description: source.description ?? undefined,
        paymentType: source.paymentType,
        paymentMethodId: source.paymentMethodId,
        earlyPaymentDiscount: source.earlyPaymentDiscount ?? undefined,
        earlyPaymentDays: source.earlyPaymentDays ?? undefined,
        additionalTerms: source.additionalTerms ?? undefined,
        isDefault: false,
        status: 'inactive',
        schedules: source.schedules.map((s) => ({
          sequence: s.sequence,
          milestoneName: s.milestoneName,
          paymentPercentage: s.paymentPercentage,
          paymentTrigger: s.paymentTrigger as never,
          customTriggerDescription: s.customTriggerDescription ?? undefined,
          dueDays: s.dueDays,
          remark: s.remark ?? undefined,
        })),
      },
      user,
    );
  }

  // ---------- delivery terms ----------

  private async loadDeliveryTerm(
    tenantId: string,
    id: string,
  ): Promise<DeliveryTerm> {
    const term = await this.deliveryTerms.findOne({ where: { id, tenantId } });
    if (!term) throw new NotFoundException('Delivery term not found');
    return term;
  }

  private async assertShippingMethodUsable(
    tenantId: string,
    methodId: string | null | undefined,
  ) {
    if (!methodId) return null;
    const method = await this.shippingMethods.findOne({
      where: { id: methodId, tenantId },
    });
    if (!method)
      throw new BadRequestException('Shipping method not found in tenant');
    if (method.status !== 'active') {
      throw new BadRequestException('Shipping method is inactive');
    }
    return method;
  }

  async listDeliveryTerms(
    user: RequestUser,
    query: PaginationQueryDto & { search?: string; status?: string },
  ): Promise<PaginatedResult<DeliveryTerm>> {
    const tenantId = this.tenantId(user);
    await this.ensureExampleTerms(tenantId, user.sub);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.deliveryTerms
      .createQueryBuilder('t')
      .where('t.tenantId = :tenantId', { tenantId });
    if (query.status)
      qb.andWhere('t.status = :status', { status: query.status });
    if (query.search?.trim()) {
      qb.andWhere('(t.code ILIKE :q OR t.name ILIKE :q)', {
        q: `%${query.search.trim()}%`,
      });
    }
    qb.orderBy('t.createdAt', 'DESC').skip(skip).take(take);
    const [rows, total] = await qb.getManyAndCount();
    return toPaginatedResult(rows, total, page, limit);
  }

  async listActiveDeliveryTerms(user: RequestUser) {
    const tenantId = this.tenantId(user);
    await this.ensureExampleTerms(tenantId, user.sub);
    return this.deliveryTerms.find({
      where: { tenantId, status: 'active' },
      order: { name: 'ASC' },
    });
  }

  async getDeliveryTerm(id: string, user: RequestUser) {
    const tenantId = this.tenantId(user);
    return this.loadDeliveryTerm(tenantId, id);
  }

  async createDeliveryTerm(dto: CreateDeliveryTermDto, user: RequestUser) {
    const tenantId = this.tenantId(user);
    await this.ensureDefaultMethods(tenantId, user.sub);
    await this.assertShippingMethodUsable(tenantId, dto.shippingMethodId);
    this.validateFreightConsistency(
      dto.freightResponsibility,
      dto.shippingCostType,
    );
    if (
      await this.deliveryTerms.findOne({ where: { tenantId, code: dto.code } })
    ) {
      throw new ConflictException(
        `Delivery term code ${dto.code} already exists`,
      );
    }
    const status = (dto.status as never) ?? 'active';
    if (dto.isDefault && status !== 'active') {
      throw new BadRequestException('Default delivery term must be active');
    }
    return this.dataSource.transaction(async (manager) => {
      if (dto.isDefault) {
        await manager.update(
          DeliveryTerm,
          { tenantId, isDefault: true },
          { isDefault: false },
        );
      }
      const saved = await manager.save(
        manager.create(DeliveryTerm, {
          tenantId,
          code: dto.code,
          name: dto.name,
          description: dto.description ?? null,
          leadTimeDays: dto.leadTimeDays ?? null,
          leadTimeUnit: (dto.leadTimeUnit as never) ?? null,
          leadTimeBasis: (dto.leadTimeBasis as never) ?? null,
          leadTimeTrigger: (dto.leadTimeTrigger as never) ?? null,
          shippingMethodId: dto.shippingMethodId ?? null,
          freightResponsibility: dto.freightResponsibility as never,
          shippingCostType: dto.shippingCostType as never,
          allowPartialDelivery: dto.allowPartialDelivery ?? false,
          allowEarlyDelivery: dto.allowEarlyDelivery ?? false,
          shippingInsuranceRequired: dto.shippingInsuranceRequired ?? false,
          packagingRequirements: dto.packagingRequirements ?? null,
          inspectionRequired: dto.inspectionRequired ?? false,
          deliveryInstructions: dto.deliveryInstructions ?? null,
          additionalTerms: dto.additionalTerms ?? null,
          isDefault: dto.isDefault ?? false,
          status,
          createdBy: user.sub,
          updatedBy: user.sub,
        }),
      );
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'delivery_term.created',
        resourceType: 'delivery_term',
        resourceId: saved.id,
      });
      return saved;
    });
  }

  async updateDeliveryTerm(
    id: string,
    dto: UpdateDeliveryTermDto,
    user: RequestUser,
  ) {
    const tenantId = this.tenantId(user);
    const existing = await this.loadDeliveryTerm(tenantId, id);
    if (dto.shippingMethodId !== undefined && dto.shippingMethodId !== null) {
      await this.assertShippingMethodUsable(tenantId, dto.shippingMethodId);
    }
    const nextEth = dto.freightResponsibility ?? existing.freightResponsibility;
    const nextCost = dto.shippingCostType ?? existing.shippingCostType;
    this.validateFreightConsistency(nextEth, nextCost);
    const nextIsDefault = dto.isDefault ?? existing.isDefault;
    const nextStatus = dto.status ?? existing.status;
    if (nextIsDefault && nextStatus !== 'active') {
      throw new BadRequestException('Default delivery term must be active');
    }
    return this.dataSource.transaction(async (manager) => {
      if (nextIsDefault) {
        await manager.update(
          DeliveryTerm,
          { tenantId, isDefault: true },
          { isDefault: false },
        );
      }
      Object.assign(existing, {
        ...(dto.name != null ? { name: dto.name } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description ?? null }
          : {}),
        ...(dto.leadTimeDays !== undefined
          ? { leadTimeDays: dto.leadTimeDays }
          : {}),
        ...(dto.leadTimeUnit !== undefined
          ? { leadTimeUnit: dto.leadTimeUnit }
          : {}),
        ...(dto.leadTimeBasis !== undefined
          ? { leadTimeBasis: dto.leadTimeBasis }
          : {}),
        ...(dto.leadTimeTrigger !== undefined
          ? { leadTimeTrigger: dto.leadTimeTrigger }
          : {}),
        ...(dto.shippingMethodId !== undefined
          ? { shippingMethodId: dto.shippingMethodId ?? null }
          : {}),
        ...(dto.freightResponsibility
          ? { freightResponsibility: dto.freightResponsibility }
          : {}),
        ...(dto.shippingCostType
          ? { shippingCostType: dto.shippingCostType }
          : {}),
        ...(dto.allowPartialDelivery !== undefined
          ? { allowPartialDelivery: dto.allowPartialDelivery }
          : {}),
        ...(dto.allowEarlyDelivery !== undefined
          ? { allowEarlyDelivery: dto.allowEarlyDelivery }
          : {}),
        ...(dto.shippingInsuranceRequired !== undefined
          ? { shippingInsuranceRequired: dto.shippingInsuranceRequired }
          : {}),
        ...(dto.packagingRequirements !== undefined
          ? { packagingRequirements: dto.packagingRequirements ?? null }
          : {}),
        ...(dto.inspectionRequired !== undefined
          ? { inspectionRequired: dto.inspectionRequired }
          : {}),
        ...(dto.deliveryInstructions !== undefined
          ? { deliveryInstructions: dto.deliveryInstructions ?? null }
          : {}),
        ...(dto.additionalTerms !== undefined
          ? { additionalTerms: dto.additionalTerms ?? null }
          : {}),
      });
      existing.isDefault = nextIsDefault;
      existing.status = nextStatus as never;
      existing.updatedBy = user.sub;
      const saved = await manager.save(existing);
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'delivery_term.updated',
        resourceType: 'delivery_term',
        resourceId: id,
      });
      return saved;
    });
  }

  async duplicateDeliveryTerm(
    id: string,
    dto: DuplicateTermDto,
    user: RequestUser,
  ) {
    const tenantId = this.tenantId(user);
    const source = await this.loadDeliveryTerm(tenantId, id);
    let code = dto.code ?? `${source.code}-COPY`;
    let n = 2;
    while (await this.deliveryTerms.findOne({ where: { tenantId, code } })) {
      code = `${source.code}-COPY-${n}`;
      n += 1;
    }
    return this.createDeliveryTerm(
      {
        code,
        name: dto.name ?? `${source.name} (copy)`,
        description: source.description ?? undefined,
        leadTimeDays: source.leadTimeDays ?? undefined,
        leadTimeUnit: source.leadTimeUnit ?? undefined,
        leadTimeBasis: source.leadTimeBasis ?? undefined,
        leadTimeTrigger: source.leadTimeTrigger ?? undefined,
        shippingMethodId: source.shippingMethodId ?? undefined,
        freightResponsibility: source.freightResponsibility,
        shippingCostType: source.shippingCostType,
        allowPartialDelivery: source.allowPartialDelivery,
        allowEarlyDelivery: source.allowEarlyDelivery,
        shippingInsuranceRequired: source.shippingInsuranceRequired,
        packagingRequirements: source.packagingRequirements ?? undefined,
        inspectionRequired: source.inspectionRequired,
        deliveryInstructions: source.deliveryInstructions ?? undefined,
        additionalTerms: source.additionalTerms ?? undefined,
        isDefault: false,
        status: 'inactive',
      },
      user,
    );
  }

  // ---------- deletion guard ----------

  private async countTransactionUsages(
    tenantId: string,
    kind: 'payment' | 'delivery',
    termId: string,
  ): Promise<number> {
    const [eventRows] = await this.dataSource.query(
      kind === 'payment'
        ? `SELECT count(*)::int AS c FROM sourcing_events WHERE tenant_id = $1 AND payment_terms_snapshot->>'termId' = $2`
        : `SELECT count(*)::int AS c FROM sourcing_events WHERE tenant_id = $1 AND delivery_terms_snapshot->>'termId' = $2`,
      [tenantId, termId],
    );
    return Number(eventRows?.c ?? 0);
  }

  async deletePaymentTerm(id: string, user: RequestUser) {
    const tenantId = this.tenantId(user);
    const term = await this.loadPaymentTermFull(tenantId, id);
    if ((await this.countTransactionUsages(tenantId, 'payment', id)) > 0) {
      term.status = 'inactive';
      term.isDefault = false;
      term.updatedBy = user.sub;
      const saved = await this.paymentTerms.save(term);
      return { ...saved, deactivated: true };
    }
    await this.paymentTerms.delete({ id, tenantId });
    return { id, deleted: true };
  }

  async deleteDeliveryTerm(id: string, user: RequestUser) {
    const tenantId = this.tenantId(user);
    const term = await this.loadDeliveryTerm(tenantId, id);
    if ((await this.countTransactionUsages(tenantId, 'delivery', id)) > 0) {
      term.status = 'inactive';
      term.isDefault = false;
      term.updatedBy = user.sub;
      const saved = await this.deliveryTerms.save(term);
      return { ...saved, deactivated: true };
    }
    await this.deliveryTerms.delete({ id, tenantId });
    return { id, deleted: true };
  }

  // ---------- snapshots for transactions ----------

  async resolvePaymentSnapshot(
    tenantId: string,
    termId: string,
    config?: Partial<TermConfig>,
  ): Promise<PaymentTermSnapshot> {
    const term = await this.paymentTerms.findOne({
      where: { id: termId, tenantId },
      relations: { schedules: true },
    });
    if (!term)
      throw new BadRequestException('Payment term not found in tenant');
    if (term.status !== 'active') {
      throw new BadRequestException('Payment term is inactive');
    }
    const method = await this.paymentMethods.findOne({
      where: { id: term.paymentMethodId, tenantId },
    });
    const schedules = [...(term.schedules ?? [])]
      .sort((a, b) => a.sequence - b.sequence)
      .map((s) => ({
        sequence: s.sequence,
        milestoneName: s.milestoneName,
        paymentPercentage: asMoney(s.paymentPercentage),
        paymentTrigger: s.paymentTrigger as never,
        customTriggerDescription: s.customTriggerDescription,
        dueDays: s.dueDays,
        remark: s.remark,
      }));
    return {
      termId: term.id,
      code: term.code,
      name: term.name,
      paymentType: term.paymentType,
      paymentMethodId: term.paymentMethodId,
      paymentMethod: method ? { code: method.code, name: method.name } : null,
      earlyPaymentDiscount: term.earlyPaymentDiscount,
      earlyPaymentDays: term.earlyPaymentDays,
      additionalTerms: term.additionalTerms,
      schedules,
      ...DEFAULT_CONFIG,
      ...config,
    };
  }

  async resolveDeliverySnapshot(
    tenantId: string,
    termId: string,
    config?: Partial<TermConfig>,
  ): Promise<DeliveryTermSnapshot> {
    const term = await this.deliveryTerms.findOne({
      where: { id: termId, tenantId },
    });
    if (!term)
      throw new BadRequestException('Delivery term not found in tenant');
    if (term.status !== 'active') {
      throw new BadRequestException('Delivery term is inactive');
    }
    const method = term.shippingMethodId
      ? await this.shippingMethods.findOne({
          where: { id: term.shippingMethodId, tenantId },
        })
      : null;
    return {
      termId: term.id,
      code: term.code,
      name: term.name,
      leadTimeDays: term.leadTimeDays,
      leadTimeUnit: term.leadTimeUnit,
      leadTimeBasis: term.leadTimeBasis,
      leadTimeTrigger: term.leadTimeTrigger,
      shippingMethodId: term.shippingMethodId,
      shippingMethod: method ? { code: method.code, name: method.name } : null,
      freightResponsibility: term.freightResponsibility,
      shippingCostType: term.shippingCostType,
      allowPartialDelivery: term.allowPartialDelivery,
      allowEarlyDelivery: term.allowEarlyDelivery,
      shippingInsuranceRequired: term.shippingInsuranceRequired,
      packagingRequirements: term.packagingRequirements,
      inspectionRequired: term.inspectionRequired,
      deliveryInstructions: term.deliveryInstructions,
      additionalTerms: term.additionalTerms,
      ...DEFAULT_CONFIG,
      ...config,
    };
  }

  // ---------- supplier term responses ----------

  async buildPaymentTermResponse(
    requested: PaymentTermSnapshot | null,
    input: TermResponseDto | null | undefined,
    buyerTenantId: string,
  ): Promise<Record<string, unknown> | null> {
    if (!input) return null;
    let proposedValue: unknown = null;
    let agreedValue: unknown = null;
    if (input.status === 'deviation_proposed') {
      if (requested && !requested.allowDeviation) {
        throw new BadRequestException(
          'Buyer does not allow deviation from the requested payment terms',
        );
      }
      if (input.customSchedules?.length) {
        const type =
          input.customSchedules.length === 1 ? 'single' : 'installment';
        this.validateScheduleSet(input.customSchedules, type);
        proposedValue = {
          custom: true,
          schedules: input.customSchedules.map((s, i) => ({
            sequence: s.sequence ?? i + 1,
            milestoneName: s.milestoneName,
            paymentPercentage: parseMoney(
              s.paymentPercentage,
              'paymentPercentage',
            ),
            paymentTrigger: s.paymentTrigger as never,
            customTriggerDescription: s.customTriggerDescription ?? null,
            dueDays: s.dueDays ?? 0,
            remark: s.remark ?? null,
          })),
        };
      } else if (input.proposedTermId) {
        proposedValue = await this.resolvePaymentSnapshot(
          buyerTenantId,
          input.proposedTermId,
        );
      } else {
        throw new BadRequestException(
          'Deviating payment terms require a proposed term or a custom schedule',
        );
      }
    } else if (input.status === 'accepted') {
      agreedValue =
        requested ??
        (input.proposedTermId
          ? await this.resolvePaymentSnapshot(
              buyerTenantId,
              input.proposedTermId,
            )
          : null);
      proposedValue = agreedValue;
    }
    return {
      status: input.status,
      requestedValue: requested,
      proposedValue,
      agreedValue,
      remark: input.remark ?? null,
      respondedAt: new Date().toISOString(),
    };
  }

  async buildDeliveryTermResponse(
    requested: DeliveryTermSnapshot | null,
    input: TermResponseDto | null | undefined,
    buyerTenantId: string,
  ): Promise<Record<string, unknown> | null> {
    if (!input) return null;
    let proposedValue: unknown = null;
    let agreedValue: unknown = null;
    if (input.status === 'deviation_proposed') {
      if (requested && !requested.allowDeviation) {
        throw new BadRequestException(
          'Buyer does not allow deviation from the requested delivery terms',
        );
      }
      if (input.proposedTermId) {
        proposedValue = await this.resolveDeliverySnapshot(
          buyerTenantId,
          input.proposedTermId,
        );
      } else if (
        input.proposedLeadTimeDays != null ||
        input.proposedLeadTimeUnit != null ||
        input.proposedPartialDelivery != null
      ) {
        proposedValue = {
          ...(requested ?? {}),
          leadTimeDays:
            input.proposedLeadTimeDays ?? requested?.leadTimeDays ?? null,
          leadTimeUnit:
            input.proposedLeadTimeUnit ?? requested?.leadTimeUnit ?? null,
          allowPartialDelivery:
            input.proposedPartialDelivery ??
            requested?.allowPartialDelivery ??
            false,
        };
        this.validateFreightConsistency(
          (proposedValue as DeliveryTermSnapshot).freightResponsibility ??
            'supplier',
          (proposedValue as DeliveryTermSnapshot).shippingCostType ??
            'separate_charge',
        );
      } else {
        throw new BadRequestException(
          'Deviating delivery terms require a proposed term or proposed values',
        );
      }
    } else if (input.status === 'accepted') {
      agreedValue =
        requested ??
        (input.proposedTermId
          ? await this.resolveDeliverySnapshot(
              buyerTenantId,
              input.proposedTermId,
            )
          : null);
      proposedValue = agreedValue;
    }
    return {
      status: input.status,
      requestedValue: requested,
      proposedValue,
      agreedValue,
      remark: input.remark ?? null,
      respondedAt: new Date().toISOString(),
    };
  }

  assertTermResponses(args: {
    paymentSnapshot: PaymentTermSnapshot | null;
    deliverySnapshot: DeliveryTermSnapshot | null;
    paymentResponse: Record<string, unknown> | null;
    deliveryResponse: Record<string, unknown> | null;
  }): void {
    const check = (
      label: string,
      snapshot: TermConfig | null,
      response: Record<string, unknown> | null,
    ) => {
      if (!snapshot?.isRequired) return;
      const status =
        response && typeof response.status === 'string'
          ? response.status
          : 'pending';
      if (!response || status === 'pending') {
        throw new BadRequestException(
          `${label}_TERMS_RESPONSE_REQUIRED: supplier must respond to the required ${label.toLowerCase()} terms before submitting`,
        );
      }
      if (status === 'deviation_proposed' && !snapshot.allowDeviation) {
        throw new BadRequestException(
          `${label}_TERMS_DEVIATION_NOT_ALLOWED: buyer does not allow deviation from the requested ${label.toLowerCase()} terms`,
        );
      }
    };
    check('PAYMENT', args.paymentSnapshot, args.paymentResponse);
    check('DELIVERY', args.deliverySnapshot, args.deliveryResponse);
  }

  assertShippingCostAllowed(
    deliverySnapshot: DeliveryTermSnapshot | null,
    feesTotal: string,
  ): void {
    if (!deliverySnapshot) return;
    if (
      (deliverySnapshot.shippingCostType === 'free_shipping' ||
        deliverySnapshot.shippingCostType === 'included_in_item_price') &&
      compareMoney(parseMoney(feesTotal), '0.00') > 0
    ) {
      throw new BadRequestException(
        'SHIPPING_COST_NOT_ALLOWED: shipping is already covered by the agreed delivery terms',
      );
    }
  }

  async listTermRevisions(
    quotationId: string,
    tenantId: string,
  ): Promise<NegotiationTermRevision[]> {
    return this.termRevisions.find({
      where: { tenantId, supplierQuotationId: quotationId },
      order: { createdAt: 'ASC' },
    });
  }

  async resolveAgreedTermsForQuotation(quote: {
    id: string;
    buyerTenantId: string;
    paymentTermsResponse: Record<string, unknown> | null;
    deliveryTermsResponse: Record<string, unknown> | null;
  }): Promise<{
    payment: Record<string, unknown> | null;
    delivery: Record<string, unknown> | null;
  }> {
    const revisions = await this.listTermRevisions(
      quote.id,
      quote.buyerTenantId,
    );
    return this.resolveAgreedTerms(
      quote.paymentTermsResponse,
      quote.deliveryTermsResponse,
      revisions,
    );
  }

  /** Agreed terms after negotiation revisions (latest accepted per field wins). */
  resolveAgreedTerms(
    paymentResponse: Record<string, unknown> | null,
    deliveryResponse: Record<string, unknown> | null,
    revisions: NegotiationTermRevision[],
  ): {
    payment: Record<string, unknown> | null;
    delivery: Record<string, unknown> | null;
  } {
    let payment =
      (paymentResponse?.agreedValue as Record<string, unknown> | null) ??
      (paymentResponse?.proposedValue as Record<string, unknown> | null) ??
      (paymentResponse?.requestedValue as Record<string, unknown> | null) ??
      null;
    let delivery =
      (deliveryResponse?.agreedValue as Record<string, unknown> | null) ??
      (deliveryResponse?.proposedValue as Record<string, unknown> | null) ??
      (deliveryResponse?.requestedValue as Record<string, unknown> | null) ??
      null;
    const sorted = [...revisions].sort(
      (a, b) => +new Date(a.createdAt) - +new Date(b.createdAt),
    );
    for (const rev of sorted) {
      if (rev.status !== 'accepted' || rev.agreedValue == null) continue;
      if (rev.termType === 'payment') {
        if (rev.fieldKey === 'paymentTerm') {
          payment = rev.agreedValue as Record<string, unknown>;
        } else if (rev.fieldKey === 'paymentSchedule' && payment) {
          payment = { ...payment, schedules: rev.agreedValue };
        }
      } else {
        if (rev.fieldKey === 'deliveryTerm') {
          delivery = rev.agreedValue as Record<string, unknown>;
        } else if (delivery) {
          delivery = {
            ...delivery,
            [rev.fieldKey]: rev.agreedValue,
          };
        }
      }
    }
    return { payment, delivery };
  }
}
