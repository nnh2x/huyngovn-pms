import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import {
  SourcingEventSupplierInvitation,
  type SourcingSupplierInvitationStatus,
} from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { InviteSourcingSuppliersDto } from './dto/invite-sourcing-suppliers.dto';

@Injectable()
export class SourcingEventInvitationsService {
  constructor(
    @InjectRepository(SourcingEventSupplierInvitation)
    private readonly invitations: Repository<SourcingEventSupplierInvitation>,
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEventLine)
    private readonly eventLines: Repository<SourcingEventLine>,
    @InjectRepository(BuyerSupplierRelationship)
    private readonly links: Repository<BuyerSupplierRelationship>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  private requireBuyerTenant(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private requireSupplierTenant(user: RequestUser): string {
    if (user.role !== 'supplier') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    return user.tenantId;
  }

  async invite(
    sourcingEventId: string,
    dto: InviteSourcingSuppliersDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyerTenant(user);
    const linkIds = [...new Set(dto.buyerSupplierRelationshipIds)];
    if (linkIds.length !== dto.buyerSupplierRelationshipIds.length) {
      throw new BadRequestException('Duplicate buyer supplier relationship');
    }

    const event = await this.events.findOne({
      where: { id: sourcingEventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    if (event.status !== 'draft') {
      throw new BadRequestException(
        'Only draft sourcing events accept invitations',
      );
    }

    const existingBatch = await this.invitations.find({
      where: { tenantId, sourcingEventId, inviteBatchKey: dto.idempotencyKey },
      order: { createdAt: 'ASC' },
    });
    if (existingBatch.length > 0) {
      return existingBatch;
    }

    const links = await this.links.find({
      where: { id: In(linkIds), buyerTenantId: tenantId },
    });
    if (links.length !== linkIds.length) {
      throw new BadRequestException('Buyer supplier relationship not found');
    }
    for (const link of links) {
      if (link.status !== 'active') {
        throw new BadRequestException(
          'Supplier relationship must be active to invite',
        );
      }
    }

    const already = await this.invitations.find({
      where: {
        tenantId,
        sourcingEventId,
        buyerSupplierRelationshipId: In(linkIds),
      },
    });
    if (already.length > 0) {
      throw new ConflictException('Supplier already invited to this event');
    }

    const created = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SourcingEventSupplierInvitation);
      const rows: SourcingEventSupplierInvitation[] = [];
      for (const link of links) {
        const row = await repo.save(
          repo.create({
            tenantId,
            sourcingEventId: event.id,
            buyerSupplierRelationshipId: link.id,
            supplierTenantId: link.supplierTenantId,
            status: 'pending',
            invitedByUserId: user.sub,
            respondedAt: null,
            respondedByUserId: null,
            inviteBatchKey: dto.idempotencyKey,
          }),
        );
        rows.push(row);
        await this.outbox.enqueue({
          idempotencyKey: `sourcing-invite:${row.id}`,
          eventType: 'sourcing_event.supplier_invited',
          payload: {
            sourcingEventId: event.id,
            invitationId: row.id,
            supplierTenantId: link.supplierTenantId,
            buyerTenantId: tenantId,
          },
        });
      }

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'sourcing_event.suppliers_invited',
        resourceType: 'sourcing_event',
        resourceId: event.id,
        metadata: { count: rows.length },
      });

      return rows;
    });

    return created;
  }

  async listForEvent(sourcingEventId: string, user: RequestUser) {
    const tenantId = this.requireBuyerTenant(user);
    const event = await this.events.findOne({
      where: { id: sourcingEventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    return this.invitations.find({
      where: { tenantId, sourcingEventId },
      order: { createdAt: 'ASC' },
    });
  }

  async quoteFormContext(invitationId: string, user: RequestUser) {
    const supplierTenantId = this.requireSupplierTenant(user);
    const invitation = await this.invitations.findOne({
      where: { id: invitationId, supplierTenantId },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.status !== 'accepted') {
      throw new BadRequestException('Invitation must be accepted');
    }
    const event = await this.events.findOne({
      where: { id: invitation.sourcingEventId, tenantId: invitation.tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    const lines = await this.eventLines.find({
      where: { sourcingEventId: event.id, tenantId: invitation.tenantId },
      order: { createdAt: 'ASC' },
    });
    return {
      invitationId: invitation.id,
      sourcingEventId: event.id,
      documentNumber: event.documentNumber,
      title: event.title,
      responseDeadline: event.responseDeadline,
      lines: lines.map((line, index) => ({
        id: line.id,
        lineNumber: index + 1,
        amount: line.amount,
      })),
    };
  }

  async supplierInbox(user: RequestUser) {
    const supplierTenantId = this.requireSupplierTenant(user);
    return this.invitations.find({
      where: { supplierTenantId },
      order: { createdAt: 'DESC' },
    });
  }

  async respond(
    invitationId: string,
    status: Extract<SourcingSupplierInvitationStatus, 'accepted' | 'declined'>,
    user: RequestUser,
  ) {
    const supplierTenantId = this.requireSupplierTenant(user);
    const row = await this.invitations.findOne({
      where: { id: invitationId, supplierTenantId },
    });
    if (!row) throw new NotFoundException('Invitation not found');
    if (row.status !== 'pending') {
      return row;
    }

    row.status = status;
    row.respondedAt = new Date();
    row.respondedByUserId = user.sub;
    const saved = await this.invitations.save(row);

    await this.audit.log({
      tenantId: row.tenantId,
      actorUserId: user.sub,
      action: `sourcing_event.invitation_${status}`,
      resourceType: 'sourcing_event_supplier_invitation',
      resourceId: row.id,
    });

    return saved;
  }
}
