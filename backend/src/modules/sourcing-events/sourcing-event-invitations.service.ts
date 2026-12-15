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
import { assertRfqMutable } from './rfq-cancellation';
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
    assertRfqMutable(event);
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

  /**
   * Supplier-management workspace data for one event: enriched invitation
   * rows (supplier identity/contact from master data) with a derived
   * response status, plus summary counts. Derived statuses:
   * pending_response (awaiting reply), accepted, quotation_submitted
   * (accepted + a submitted quotation exists), declined, expired
   * (still pending past the response deadline), revoked.
   */
  async getSupplierManagement(sourcingEventId: string, user: RequestUser) {
    const tenantId = this.requireBuyerTenant(user);
    const event = await this.events.findOne({
      where: { id: sourcingEventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    const invites = await this.invitations.find({
      where: { tenantId, sourcingEventId },
      order: { createdAt: 'ASC' },
    });
    const linkIds = invites.map((i) => i.buyerSupplierRelationshipId);
    const links = linkIds.length
      ? await this.links.find({ where: { id: In(linkIds) } })
      : [];
    const linkById = new Map(links.map((l) => [l.id, l]));
    const profileIds = [
      ...new Set(
        links
          .map((l) => l.supplierProfileId)
          .filter((v): v is string => Boolean(v)),
      ),
    ];
    const profiles = profileIds.length
      ? await this.dataSource
          .getRepository(SupplierProfile)
          .find({ where: { id: In(profileIds) } })
      : [];
    const profileById = new Map(profiles.map((pr) => [pr.id, pr]));
    const tenantIds = [...new Set(invites.map((i) => i.supplierTenantId))];
    const tenants = tenantIds.length
      ? await this.dataSource.getRepository('tenants').find({
          where: { id: In(tenantIds) },
        })
      : [];
    const tenantById = new Map(
      (tenants as Array<{ id: string; slug: string }>).map((t) => [t.id, t]),
    );
    const submittedQuotes = await this.dataSource
      .getRepository('supplier_quotations')
      .find({
        where: { sourcingEventId, status: 'submitted' },
        select: ['supplierTenantId'],
      });
    const submittedTenants = new Set(
      (submittedQuotes as Array<{ supplierTenantId: string }>).map(
        (q) => q.supplierTenantId,
      ),
    );
    const draftQuotes = await this.dataSource
      .getRepository('supplier_quotations')
      .find({
        where: { sourcingEventId, status: 'draft' },
        select: ['id', 'supplierTenantId'],
        order: { createdAt: 'DESC' },
      });
    const draftByTenant = new Map<string, string>();
    for (const dq of draftQuotes as Array<{
      id: string;
      supplierTenantId: string;
    }>) {
      if (!draftByTenant.has(dq.supplierTenantId)) {
        draftByTenant.set(dq.supplierTenantId, dq.id);
      }
    }
    const now = new Date();
    const expiredWindow = new Date(event.responseDeadline) < now;
    const rows = invites.map((inv) => {
      const link = linkById.get(inv.buyerSupplierRelationshipId);
      const profile = link?.supplierProfileId
        ? profileById.get(link.supplierProfileId)
        : undefined;
      const hasQuotation = submittedTenants.has(inv.supplierTenantId);
      const responseStatus =
        inv.status === 'declined'
          ? 'declined'
          : inv.status === 'revoked'
            ? 'revoked'
            : hasQuotation
              ? 'quotation_submitted'
              : inv.status === 'accepted'
                ? 'accepted'
                : expiredWindow
                  ? 'expired'
                  : 'pending_response';
      return {
        id: inv.id,
        supplierTenantId: inv.supplierTenantId,
        supplierCode:
          tenantById.get(inv.supplierTenantId)?.slug ??
          inv.supplierTenantId.slice(0, 8),
        supplierName:
          profile?.legalName ??
          link?.supplierTenantId ??
          tenantById.get(inv.supplierTenantId)?.slug ??
          inv.supplierTenantId.slice(0, 8),
        taxCode: profile?.taxId ?? null,
        contactPerson: profile?.contactName ?? null,
        contactEmail: profile?.contactEmail ?? null,
        contactPhone: profile?.contactPhone ?? null,
        status: inv.status,
        responseStatus,
        hasQuotation,
        draftQuotationId: draftByTenant.get(inv.supplierTenantId) ?? null,
        invitedAt: inv.createdAt,
        respondedAt: inv.respondedAt,
      };
    });
    const count = (st: string) =>
      rows.filter((r) => r.responseStatus === st).length;
    return {
      sourcingEventId,
      summary: {
        totalInvited: rows.length,
        pendingResponse: count('pending_response'),
        quotationSubmitted: count('quotation_submitted'),
        declined: count('declined'),
        accepted: count('accepted'),
        expired: count('expired'),
        revoked: count('revoked'),
      },
      invitations: rows,
    };
  }

  async resendInvitation(invitationId: string, user: RequestUser) {
    const tenantId = this.requireBuyerTenant(user);
    const invitation = await this.invitations.findOne({
      where: { id: invitationId, tenantId },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    const event = await this.events.findOne({
      where: { id: invitation.sourcingEventId, tenantId },
    });
    if (event) assertRfqMutable(event);
    if (invitation.status !== 'pending') {
      throw new BadRequestException('Only pending invitations can be resent');
    }
    const saved = await this.invitations.save(invitation);
    await this.outbox.enqueue({
      idempotencyKey: `sourcing-invite-resend:${invitation.id}:${Date.now()}`,
      eventType: 'sourcing_event.supplier_invited',
      payload: {
        sourcingEventId: invitation.sourcingEventId,
        invitationId: invitation.id,
        supplierTenantId: invitation.supplierTenantId,
        buyerTenantId: tenantId,
        resent: true,
      },
    });
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'sourcing_event.invitation_resent',
      resourceType: 'sourcing_event_supplier_invitation',
      resourceId: invitation.id,
      metadata: { sourcingEventId: invitation.sourcingEventId },
    });
    return saved;
  }

  async revokeInvitation(invitationId: string, user: RequestUser) {
    const tenantId = this.requireBuyerTenant(user);
    const invitation = await this.invitations.findOne({
      where: { id: invitationId, tenantId },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.status !== 'pending') {
      throw new BadRequestException('Only pending invitations can be revoked');
    }
    invitation.status = 'revoked';
    const saved = await this.invitations.save(invitation);
    await this.outbox.enqueue({
      idempotencyKey: `sourcing-invite-revoked:${invitation.id}`,
      eventType: 'sourcing_event.supplier_invitation_revoked',
      payload: {
        sourcingEventId: invitation.sourcingEventId,
        invitationId: invitation.id,
        supplierTenantId: invitation.supplierTenantId,
        buyerTenantId: tenantId,
      },
    });
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'sourcing_event.invitation_revoked',
      resourceType: 'sourcing_event_supplier_invitation',
      resourceId: invitation.id,
      metadata: { sourcingEventId: invitation.sourcingEventId },
    });
    return saved;
  }

  async quoteFormContext(invitationId: string, user: RequestUser) {
    // Buyers may load the same context to enter a quotation on behalf of
    // the supplier (including while the invitation is still pending).
    const isBuyer = user.role !== 'supplier';
    const invitation = isBuyer
      ? await this.invitations.findOne({
          where: { id: invitationId, tenantId: this.requireBuyerTenant(user) },
        })
      : await this.invitations.findOne({
          where: {
            id: invitationId,
            supplierTenantId: this.requireSupplierTenant(user),
          },
        });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (!isBuyer && invitation.status !== 'accepted') {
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

    const lineReqRows = lines.length
      ? await this.dataSource.getRepository('rfq_line_requirements').find({
          where: { rfqLineId: In(lines.map((l) => l.id)) },
          order: { createdAt: 'ASC' },
        })
      : [];
    const reqTemplateIds = [
      ...new Set(
        (lineReqRows as Array<{ templateId: string }>).map((r) => r.templateId),
      ),
    ];
    const reqTemplates = reqTemplateIds.length
      ? await this.dataSource.getRepository('information_templates').find({
          where: { id: In(reqTemplateIds) },
          select: ['id', 'name'],
        })
      : [];
    const reqTemplateNameById = new Map(
      (reqTemplates as Array<{ id: string; name: string }>).map((t) => [
        t.id,
        t.name,
      ]),
    );
    const reqsByLine = new Map<string, Array<Record<string, unknown>>>();
    for (const r of lineReqRows as Array<{
      id: string;
      rfqLineId: string;
      templateId: string;
      requirementLevel: string;
      buyerInstructions: string | null;
    }>) {
      const group = reqsByLine.get(r.rfqLineId) ?? [];
      group.push({
        rfqLineRequirementId: r.id,
        templateName: reqTemplateNameById.get(r.templateId) ?? null,
        requirementLevel: r.requirementLevel,
        buyerInstructions: r.buyerInstructions,
      });
      reqsByLine.set(r.rfqLineId, group);
    }

    const snapshotLocation = (
      id: string,
      code: string | null | undefined,
      name: string | null | undefined,
      address: string | null | undefined,
    ) =>
      code || name || address
        ? { id, code: code ?? null, name: name ?? null, address: address ?? '' }
        : (locationById.get(id) ?? null);
    const firstPrLineId = lines[0]?.purchaseRequisitionLineId;
    const firstPrLine = firstPrLineId
      ? prLineById.get(firstPrLineId)
      : undefined;
    const firstPr = firstPrLine
      ? await this.dataSource.getRepository('purchase_requisitions').findOne({
          where: { id: firstPrLine.purchaseRequisitionId },
          select: ['currency'],
        })
      : null;
    return {
      currency: (firstPr as { currency?: string } | null)?.currency ?? 'VND',
      invitationId: invitation.id,
      sourcingEventId: event.id,
      documentNumber: event.documentNumber,
      title: event.title,
      eventStatus: event.status,
      cancelledAt: event.cancelledAt ?? null,
      cancellationSupplierMessage: event.cancellationSupplierMessage ?? null,
      cancellationPendingApproval:
        event.cancellationApprovalStatus === 'pending',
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
          quantity: prLine?.quantity ?? null,
          deliveryTerms:
            line.deliveryTermsSnapshot ?? event.deliveryTermsSnapshot ?? null,
          requirements: reqsByLine.get(line.id) ?? [],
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
    if (status === 'accepted') {
      const event = await this.events.findOne({
        where: { id: row.sourcingEventId, tenantId: row.tenantId },
      });
      if (event) assertRfqMutable(event);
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
