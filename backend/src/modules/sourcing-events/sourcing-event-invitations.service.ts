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
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import {
  SourcingEventSupplierInvitation,
  type SourcingSupplierInvitationStatus,
} from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../database/entities/purchase-requisition-line-delivery-allocation.entity';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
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
    const rawLinkIds = dto.buyerSupplierRelationshipIds ?? [];
    const linkIds = [...new Set(rawLinkIds)];
    if (linkIds.length !== rawLinkIds.length) {
      throw new BadRequestException('Duplicate buyer supplier relationship');
    }

    const event = await this.events.findOne({
      where: { id: sourcingEventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    if (event.status !== 'draft' && event.status !== 'sent') {
      throw new BadRequestException(
        'Only draft or sent sourcing events accept invitations',
      );
    }

    const existingBatch = await this.invitations.find({
      where: { tenantId, sourcingEventId, inviteBatchKey: dto.idempotencyKey },
      order: { createdAt: 'ASC' },
    });
    if (existingBatch.length > 0) {
      return existingBatch;
    }

    if (linkIds.length === 0 && !dto.supplierProfileIds?.length) {
      throw new BadRequestException('Select at least one supplier to invite');
    }

    const links = linkIds.length
      ? await this.links.find({
          where: { id: In(linkIds), buyerTenantId: tenantId },
        })
      : [];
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

    // Approved directory suppliers without a link yet: resolve their
    // profiles here; the link is created (active) in the transaction.
    const profileIds = [...new Set(dto.supplierProfileIds ?? [])];
    const profiles = profileIds.length
      ? await this.dataSource.getRepository(SupplierProfile).find({
          where: { id: In(profileIds) },
          relations: { categoryRows: true },
        })
      : [];
    if (profiles.length !== profileIds.length) {
      throw new BadRequestException('Approved supplier profile not found');
    }
    for (const profile of profiles) {
      if (profile.status !== 'approved') {
        throw new BadRequestException(
          'Supplier profile must be approved before inviting',
        );
      }
      if (!profile.tenantId) {
        throw new BadRequestException(
          'Supplier has no account yet; approve its directory entry first',
        );
      }
    }

    // Existing links for the profile tenants must be reused — creating
    // a second link for the same buyer+supplier tenant would violate
    // the unique index (previously surfaced as a raw 500).
    const profileTenantIds = profiles
      .map((profile) => profile.tenantId)
      .filter((v): v is string => Boolean(v));
    const tenantLinks = profileTenantIds.length
      ? await this.links.find({
          where: {
            buyerTenantId: tenantId,
            supplierTenantId: In(profileTenantIds),
          },
        })
      : [];
    const alreadyInvited = await this.invitations.find({
      where: {
        tenantId,
        sourcingEventId,
        supplierTenantId: In([
          ...links.map((l) => l.supplierTenantId),
          ...profileTenantIds,
        ]),
      },
    });
    if (alreadyInvited.length > 0) {
      throw new ConflictException('Supplier already invited to this event');
    }

    const created = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SourcingEventSupplierInvitation);
      const linkRepo = manager.getRepository(BuyerSupplierRelationship);
      const allLinks = [...links];
      for (const tenantLink of tenantLinks) {
        if (!allLinks.some((l) => l.id === tenantLink.id)) {
          allLinks.push(tenantLink);
        }
      }
      for (const profile of profiles) {
        let link = allLinks.find(
          (row) => row.supplierTenantId === profile.tenantId,
        );
        if (!link) {
          if (profile.buyerTenantId !== tenantId) {
            throw new BadRequestException(
              'Approved supplier profile not found for this buyer',
            );
          }
          link = await linkRepo.save(
            linkRepo.create({
              buyerTenantId: tenantId,
              supplierTenantId: profile.tenantId!,
              supplierProfileId: profile.id,
              status: 'active',
              categories: (profile.categoryRows ?? []).map(
                (row) => row.categoryId,
              ),
            }),
          );
          allLinks.push(link);
        } else if (link.status !== 'active') {
          throw new BadRequestException(
            'Supplier relationship must be active to invite',
          );
        }
      }

      const already = await manager
        .getRepository(SourcingEventSupplierInvitation)
        .find({
          where: {
            tenantId,
            sourcingEventId,
            buyerSupplierRelationshipId: In(allLinks.map((l) => l.id)),
          },
        });
      if (already.length > 0) {
        throw new ConflictException('Supplier already invited to this event');
      }

      const rows: SourcingEventSupplierInvitation[] = [];
      for (const link of allLinks) {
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

      // First send flips the event to the sent-to-suppliers state so
      // suppliers can start recording quotations against it.
      if (event.status === 'draft') {
        await manager.update(
          SourcingEvent,
          { id: event.id },
          { status: 'sent' },
        );
      }

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'sourcing_event.suppliers_invited',
        resourceType: 'sourcing_event',
        resourceId: event.id,
        metadata: { count: rows.length, sourcingEventStatus: 'sent' },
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
    // Enrich each line with its source PR line + delivery points so the
    // supplier knows exactly where to deliver (point + address) when
    // pricing goods and delivery.
    const prLineIds = lines
      .map((l) => l.purchaseRequisitionLineId)
      .filter((v): v is string => Boolean(v));
    const prLines = prLineIds.length
      ? await this.dataSource.getRepository(PurchaseRequisitionLine).find({
          where: { id: In(prLineIds), tenantId: invitation.tenantId },
        })
      : [];
    const prLineById = new Map(prLines.map((l) => [l.id, l]));
    const allocations = prLineIds.length
      ? await this.dataSource
          .getRepository(PurchaseRequisitionLineDeliveryAllocation)
          .find({ where: { purchaseRequisitionLineId: In(prLineIds) } })
      : [];
    const locationIds = [
      ...new Set([
        ...(prLines
          .map((l) => l.deliveryLocationId)
          .filter(Boolean) as string[]),
        ...allocations.map((a) => a.deliveryLocationId),
      ]),
    ];
    const locations = locationIds.length
      ? await this.dataSource.getRepository(DeliveryLocation).find({
          where: { id: In(locationIds), tenantId: invitation.tenantId },
        })
      : [];
    const locationById = new Map(
      locations.map((loc) => [
        loc.id,
        {
          id: loc.id,
          code: loc.code,
          name: loc.name,
          address: [
            loc.addressLine1,
            loc.addressLine2,
            loc.city,
            loc.postalCode,
            loc.country,
          ]
            .filter(Boolean)
            .join(', '),
        },
      ]),
    );

    const snapshotLocation = (
      id: string,
      code: string | null | undefined,
      name: string | null | undefined,
      address: string | null | undefined,
    ) =>
      code || name || address
        ? { id, code: code ?? null, name: name ?? null, address: address ?? '' }
        : (locationById.get(id) ?? null);
    return {
      invitationId: invitation.id,
      sourcingEventId: event.id,
      documentNumber: event.documentNumber,
      title: event.title,
      responseDeadline: event.responseDeadline,
      responseStartAt: event.responseStartAt ?? null,
      paymentTerms: event.paymentTermsSnapshot ?? null,
      deliveryTerms: event.deliveryTermsSnapshot ?? null,
      lines: lines.map((line, index) => {
        const prLine = line.purchaseRequisitionLineId
          ? prLineById.get(line.purchaseRequisitionLineId)
          : undefined;
        const lineAllocations = allocations.filter(
          (a) => a.purchaseRequisitionLineId === prLine?.id,
        );
        return {
          id: line.id,
          lineNumber: index + 1,
          amount: line.amount,
          description: prLine?.description ?? null,
          neededByDate: prLine?.neededByDate ?? null,
          deliveryTerms:
            line.deliveryTermsSnapshot ?? event.deliveryTermsSnapshot ?? null,
          lineType: prLine?.lineType ?? null,
          deliveryLocation: prLine?.deliveryLocationId
            ? snapshotLocation(
                prLine.deliveryLocationId,
                prLine.deliveryLocationCode,
                prLine.deliveryLocationName,
                prLine.deliveryAddress,
              )
            : null,
          deliveryLocations: lineAllocations.map((a) => ({
            ...(snapshotLocation(
              a.deliveryLocationId,
              a.deliveryLocationCode,
              a.deliveryLocationName,
              a.deliveryAddress,
            ) ?? {
              id: a.deliveryLocationId,
              code: null,
              name: null,
              address: '',
            }),
            quantity: String(a.quantity),
            deliveryFeeAmount: String(a.deliveryFeeAmount ?? '0.00'),
          })),
        };
      }),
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
