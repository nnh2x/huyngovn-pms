import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { asMoney } from '../../common/money';
import { PoDeliveryShipment } from '../../database/entities/po-delivery-shipment.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { ProcurementDashboardQueryDto } from './dto/procurement-dashboard-query.dto';

type StatusCounts = Record<string, number>;

function toCounts(rows: { status: string; count: string }[]): StatusCounts {
  const out: StatusCounts = {};
  for (const row of rows) {
    out[row.status] = Number(row.count);
  }
  return out;
}

@Injectable()
export class ProcurementDashboardService {
  constructor(
    @InjectRepository(PurchaseRequisition)
    private readonly requisitions: Repository<PurchaseRequisition>,
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(SourcingEvent)
    private readonly sourcingEvents: Repository<SourcingEvent>,
    @InjectRepository(PoDeliveryShipment)
    private readonly shipments: Repository<PoDeliveryShipment>,
    @InjectRepository(PurchaseRequisitionLine)
    private readonly prLines: Repository<PurchaseRequisitionLine>,
  ) {}

  private requireBuyer(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async getSummary(user: RequestUser, query: ProcurementDashboardQueryDto) {
    const tenantId = this.requireBuyer(user);
    const lateDays = query.lateShipmentDays ?? 14;
    const now = new Date();
    const lateCutoff = new Date(now);
    lateCutoff.setDate(lateCutoff.getDate() - lateDays);

    const prQb = this.requisitions
      .createQueryBuilder('pr')
      .select('pr.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('pr.tenant_id = :tenantId', { tenantId })
      .groupBy('pr.status');
    if (query.orgUnitId) {
      prQb.andWhere('pr.org_unit_id = :orgUnitId', {
        orgUnitId: query.orgUnitId,
      });
    }
    if (query.from) {
      prQb.andWhere('pr.created_at >= :from', { from: query.from });
    }
    if (query.to) {
      prQb.andWhere('pr.created_at <= :to', { to: query.to });
    }

    const poQb = this.orders
      .createQueryBuilder('po')
      .select('po.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('po.tenant_id = :tenantId', { tenantId })
      .groupBy('po.status');
    if (query.from) {
      poQb.andWhere('po.created_at >= :from', { from: query.from });
    }
    if (query.to) {
      poQb.andWhere('po.created_at <= :to', { to: query.to });
    }

    const rfqQb = this.sourcingEvents
      .createQueryBuilder('se')
      .select('se.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('se.tenant_id = :tenantId', { tenantId })
      .groupBy('se.status');

    const rfqTypeQb = this.sourcingEvents
      .createQueryBuilder('se')
      .select('se.event_type', 'eventType')
      .addSelect('COUNT(*)', 'count')
      .where('se.tenant_id = :tenantId', { tenantId })
      .groupBy('se.event_type');

    const supplierSpend = await this.orders
      .createQueryBuilder('po')
      .select('po.supplier_tenant_id', 'supplierTenantId')
      .addSelect('COUNT(*)', 'orderCount')
      .addSelect('SUM(po.total_amount)', 'totalAmount')
      .where('po.tenant_id = :tenantId', { tenantId })
      .andWhere("po.status NOT IN ('draft', 'cancelled')")
      .groupBy('po.supplier_tenant_id')
      .orderBy('SUM(po.total_amount)', 'DESC')
      .getRawMany<{
        supplierTenantId: string;
        orderCount: string;
        totalAmount: string;
      }>();

    let orgSpendQb = this.prLines
      .createQueryBuilder('line')
      .innerJoin(
        PurchaseRequisition,
        'pr',
        'pr.id = line.purchase_requisition_id',
      )
      .select('pr.org_unit_id', 'orgUnitId')
      .addSelect('SUM(line.amount)', 'totalAmount')
      .addSelect('COUNT(DISTINCT pr.id)', 'requisitionCount')
      .where('line.tenant_id = :tenantId', { tenantId })
      .andWhere("pr.status IN ('approved', 'closed')")
      .andWhere('pr.org_unit_id IS NOT NULL')
      .groupBy('pr.org_unit_id');
    if (query.orgUnitId) {
      orgSpendQb = orgSpendQb.andWhere('pr.org_unit_id = :orgUnitId', {
        orgUnitId: query.orgUnitId,
      });
    }

    const issuedPoTotal = await this.orders
      .createQueryBuilder('po')
      .select('SUM(po.total_amount)', 'total')
      .where('po.tenant_id = :tenantId', { tenantId })
      .andWhere("po.status = 'issued'")
      .getRawOne<{ total: string | null }>();

    const openShipments = await this.shipments
      .createQueryBuilder('s')
      .where('s.tenant_id = :tenantId', { tenantId })
      .andWhere("s.status IN ('planned', 'in_transit')")
      .getCount();

    const lateByPlanned = await this.shipments
      .createQueryBuilder('s')
      .where('s.tenant_id = :tenantId', { tenantId })
      .andWhere("s.status IN ('planned', 'in_transit')")
      .andWhere('s.planned_ship_date IS NOT NULL')
      .andWhere('s.planned_ship_date < :today', {
        today: now.toISOString().slice(0, 10),
      })
      .getCount();

    const staleShipments = await this.shipments
      .createQueryBuilder('s')
      .innerJoin(PurchaseOrder, 'po', 'po.id = s.purchase_order_id')
      .where('s.tenant_id = :tenantId', { tenantId })
      .andWhere("s.status IN ('planned', 'in_transit')")
      .andWhere('po.issued_at IS NOT NULL')
      .andWhere('po.issued_at < :lateCutoff', { lateCutoff })
      .getCount();

    const overdueRfqDeadlines = await this.sourcingEvents
      .createQueryBuilder('se')
      .where('se.tenant_id = :tenantId', { tenantId })
      .andWhere("se.status = 'draft'")
      .andWhere('se.response_deadline < :now', { now })
      .andWhere('se.quotations_opened_at IS NOT NULL')
      .getCount();

    const [prCounts, poCounts, sourcingCounts, sourcingByType, orgSpend] =
      await Promise.all([
        prQb.getRawMany(),
        poQb.getRawMany(),
        rfqQb.getRawMany(),
        rfqTypeQb.getRawMany(),
        orgSpendQb.getRawMany(),
      ]);

    let purchaseOrdersIssuedTotal = '0.00';
    if (issuedPoTotal?.total) {
      purchaseOrdersIssuedTotal = asMoney(issuedPoTotal.total);
    }

    return {
      generatedAt: now.toISOString(),
      filters: {
        orgUnitId: query.orgUnitId ?? null,
        from: query.from ?? null,
        to: query.to ?? null,
        lateShipmentDays: lateDays,
      },
      purchaseRequisitions: {
        countsByStatus: toCounts(prCounts),
        total: Object.values(toCounts(prCounts)).reduce((a, b) => a + b, 0),
      },
      purchaseOrders: {
        countsByStatus: toCounts(poCounts),
        total: Object.values(toCounts(poCounts)).reduce((a, b) => a + b, 0),
        issuedTotalAmount: purchaseOrdersIssuedTotal,
      },
      sourcingEvents: {
        countsByStatus: toCounts(sourcingCounts),
        countsByType: sourcingByType.reduce<Record<string, number>>(
          (acc, row) => {
            acc[row.eventType] = Number(row.count);
            return acc;
          },
          {},
        ),
      },
      spend: {
        bySupplier: supplierSpend.map((row) => ({
          supplierTenantId: row.supplierTenantId,
          orderCount: Number(row.orderCount),
          totalAmount: asMoney(row.totalAmount ?? '0'),
        })),
        byOrgUnit: orgSpend.map((row) => ({
          orgUnitId: row.orgUnitId,
          requisitionCount: Number(row.requisitionCount),
          totalAmount: asMoney(row.totalAmount ?? '0'),
        })),
        issuedPurchaseOrdersTotal: purchaseOrdersIssuedTotal,
      },
      delivery: {
        openShipments,
        lateByPlannedShipDate: lateByPlanned,
        staleOpenShipments: staleShipments,
        overdueSourcingDeadlines: overdueRfqDeadlines,
      },
    };
  }
}
