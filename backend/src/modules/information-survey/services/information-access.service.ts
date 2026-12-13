import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InAppNotification } from '../../../database/entities/in-app-notification.entity';
import { InformationActivityLog } from '../../../database/entities/information-activity-log.entity';
import { InformationRequest } from '../../../database/entities/information-request.entity';
import { EmployeeOrgMembership } from '../../../database/entities/employee-org-membership.entity';
import { InformationRequestTarget } from '../../../database/entities/information-request-target.entity';
import { User } from '../../../database/entities/user.entity';
import type { RequestUser } from '../../auth/jwt.strategy';
import { AuditService } from '../../common-services/audit.service';
import { assertTenantAccess } from '../../tenants/tenant-access';

/**
 * Business-level data access for Information & Survey.
 * Deliberately NOT a new RBAC system: ownership, reviewer assignment,
 * respondent assignment and supplier identity (from the existing user
 * record) decide visibility. Tenant always comes from the authenticated
 * JWT context, never from the request body.
 */
@Injectable()
export class InformationAccessService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(InformationRequestTarget)
    private readonly targets: Repository<InformationRequestTarget>,
    @InjectRepository(EmployeeOrgMembership)
    private readonly memberships: Repository<EmployeeOrgMembership>,
    @InjectRepository(InAppNotification)
    private readonly notifications: Repository<InAppNotification>,
    @InjectRepository(InformationActivityLog)
    private readonly activity: Repository<InformationActivityLog>,
    private readonly audit: AuditService,
  ) {}

  /**
   * Supplier portal users may belong to their own tenant while the
   * business document lives in the buyer's tenant (same pattern as
   * SupplierQuotations supplierTenantId vs buyerTenantId). Access is then
   * granted by assignment party (supplier profile match), never by
   * trusting a client-supplied tenant id.
   */
  async assertTenantOrSupplierParty(
    tenantId: string,
    user: RequestUser,
    supplierId?: string | null,
  ): Promise<void> {
    if (this.isPlatform(user)) return;
    if (user.tenantId === tenantId) return;
    const supplierProfileId = await this.supplierProfileIdForUser(user);
    if (supplierProfileId && supplierId && supplierProfileId === supplierId) {
      return;
    }
    throw new ForbiddenException('Cross-tenant access denied');
  }

  tenantId(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  isPlatform(user: RequestUser): boolean {
    return user.role === 'platform_admin';
  }

  isBuyer(user: RequestUser): boolean {
    return user.role === 'buyer' || this.isPlatform(user);
  }

  /** Supplier identity is resolved server-side from the existing user record. */
  async supplierProfileIdForUser(user: RequestUser): Promise<string | null> {
    if (user.role !== 'supplier') return null;
    const row = await this.users.findOne({ where: { id: user.sub } });
    return row?.supplierProfileId ?? null;
  }

  assertTemplateManageable(opts: {
    tenantId: string;
    ownerId: string | null;
    user: RequestUser;
  }): void {
    assertTenantAccess(opts.tenantId, opts.user);
    if (this.isPlatform(opts.user)) return;
    if (opts.ownerId && opts.ownerId !== opts.user.sub) {
      throw new ForbiddenException(
        'Only the template owner can manage this template',
      );
    }
  }

  requestRole(
    request: Pick<InformationRequest, 'ownerId' | 'reviewerIds'>,
    user: RequestUser,
  ): 'owner' | 'reviewer' | 'none' {
    if (this.isPlatform(user) || request.ownerId === user.sub) return 'owner';
    if ((request.reviewerIds ?? []).includes(user.sub)) return 'reviewer';
    return 'none';
  }

  /**
   * A shared department/team assignment (respondentUserId null) is
   * actionable by any current member of that org unit; membership is
   * resolved from existing EmployeeOrgMembership data, read-only.
   */
  async isRespondent(
    target: InformationRequestTarget,
    user: RequestUser,
    supplierProfileId: string | null,
  ): Promise<boolean> {
    if (target.respondentUserId && target.respondentUserId === user.sub)
      return true;
    if (supplierProfileId && target.supplierId === supplierProfileId)
      return true;
    if (target.orgUnitId && !target.respondentUserId && user.tenantId) {
      const membership = await this.memberships.findOne({
        where: {
          tenantId: target.tenantId,
          orgUnitId: target.orgUnitId,
          userId: user.sub,
        },
      });
      if (membership) return true;
    }
    return false;
  }

  async orgMemberUserIds(
    tenantId: string,
    orgUnitId: string,
  ): Promise<string[]> {
    const rows = await this.memberships.find({
      where: { tenantId, orgUnitId },
      select: { userId: true },
    });
    return rows.map((r) => r.userId);
  }

  /** All assignments of a request visible to this user as respondent. */
  async respondentTargets(
    requestId: string,
    user: RequestUser,
  ): Promise<InformationRequestTarget[]> {
    const supplierProfileId = await this.supplierProfileIdForUser(user);
    const rows = await this.targets.find({ where: { requestId } });
    const out: InformationRequestTarget[] = [];
    for (const t of rows) {
      if (await this.isRespondent(t, user, supplierProfileId)) out.push(t);
    }
    return out;
  }

  async logActivity(input: {
    tenantId: string;
    entityType: string;
    entityId: string;
    action: string;
    actorId?: string | null;
    metadata?: Record<string, unknown> | null;
  }): Promise<void> {
    await this.activity.save(
      this.activity.create({
        tenantId: input.tenantId,
        entityType: input.entityType,
        entityId: input.entityId,
        action: input.action,
        actorId: input.actorId ?? null,
        metadata: input.metadata ?? null,
      }),
    );
    await this.audit.log({
      tenantId: input.tenantId,
      actorUserId: input.actorId ?? null,
      action: `information_survey.${input.action}`,
      resourceType: input.entityType,
      resourceId: input.entityId,
      metadata: input.metadata ?? undefined,
    });
  }

  async notifyUsers(input: {
    tenantId: string;
    userIds: string[];
    eventType: string;
    title: string;
    body: string;
    payload?: Record<string, unknown>;
  }): Promise<void> {
    const unique = [...new Set(input.userIds.filter(Boolean))];
    for (const recipientUserId of unique) {
      await this.notifications.save(
        this.notifications.create({
          tenantId: input.tenantId,
          recipientUserId,
          eventType: input.eventType,
          title: input.title,
          body: input.body,
          payload: input.payload ?? null,
          sourceOutboxId: null,
          readAt: null,
        }),
      );
    }
  }

  /** User ids of supplier-portal users representing a supplier profile. */
  async supplierUserIds(supplierId: string): Promise<string[]> {
    const rows = await this.users.find({
      where: { supplierProfileId: supplierId },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }
}
