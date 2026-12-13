import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InformationRequest } from '../../../database/entities/information-request.entity';
import { InformationRequestLink } from '../../../database/entities/information-request-link.entity';
import { InformationRequestTarget } from '../../../database/entities/information-request-target.entity';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import type { ConvertDto } from '../dto/information-survey.dto';
import { InformationAccessService } from './information-access.service';

/**
 * Procurement conversion contract. Survey results never create PR/RFQ/PO
 * or budget movements automatically (Finance constraints). This endpoint
 * records a source reference (idempotent per target kind) after owner and
 * lifecycle checks; the follow-on document is then created through its
 * existing workflow, which applies its own budget rules.
 */
@Injectable()
export class InformationIntegrationService {
  constructor(
    @InjectRepository(InformationRequest)
    private readonly requests: Repository<InformationRequest>,
    @InjectRepository(InformationRequestLink)
    private readonly links: Repository<InformationRequestLink>,
    @InjectRepository(InformationRequestTarget)
    private readonly targets: Repository<InformationRequestTarget>,
    private readonly access: InformationAccessService,
  ) {}

  async convert(requestId: string, dto: ConvertDto, user: RequestUser) {
    const request = await this.requests.findOne({ where: { id: requestId } });
    if (!request)
      throw new BadRequestException('Information request not found');
    assertTenantAccess(request.tenantId, user);
    if (!this.access.isPlatform(user) && request.ownerId !== user.sub) {
      throw new ForbiddenException(
        'Only the request owner can convert survey results',
      );
    }
    if (['draft', 'cancelled', 'closed'].includes(request.status)) {
      throw new ConflictException(
        `Results cannot be converted while the request is ${request.status}`,
      );
    }
    const submitted = (
      await this.targets.find({ where: { requestId } })
    ).filter((t) =>
      ['submitted', 'accepted', 'rejected'].includes(t.status),
    ).length;
    if (submitted === 0) {
      throw new ConflictException(
        'At least one submitted response is required before conversion',
      );
    }
    const marker = `conversion:${dto.targetKind}`;
    const existing = await this.links.findOne({
      where: { requestId, linkedEntityType: dto.targetKind, linkedId: marker },
    });
    if (existing) {
      return {
        link: existing,
        alreadyRecorded: true,
        message:
          'Conversion for this target already recorded (duplicate prevented).',
      };
    }
    const link = await this.links.save(
      this.links.create({
        tenantId: request.tenantId,
        requestId,
        linkedEntityType: dto.targetKind,
        linkedId: marker,
        metadata: {
          note: dto.note ?? null,
          submittedResponses: submitted,
          requestStatusAtConversion: request.status,
          budgetImpact: 'none - survey results never reserve or commit budget',
        },
        createdBy: user.sub,
      }),
    );
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_request',
      entityId: requestId,
      action: 'converted',
      actorId: user.sub,
      metadata: {
        targetKind: dto.targetKind,
        linkId: link.id,
        submittedResponses: submitted,
      },
    });
    return {
      link,
      alreadyRecorded: false,
      message: `Source reference recorded for ${dto.targetKind.replaceAll('_', ' ')}. Create the follow-on document through its normal PMS workflow; no budget is reserved by the survey.`,
    };
  }

  async listLinks(requestId: string, user: RequestUser) {
    const request = await this.requests.findOne({ where: { id: requestId } });
    if (!request)
      throw new BadRequestException('Information request not found');
    assertTenantAccess(request.tenantId, user);
    if (this.access.requestRole(request, user) === 'none') {
      throw new ForbiddenException('No access to this request');
    }
    return this.links.find({
      where: { requestId },
      order: { createdAt: 'DESC' },
    });
  }
}
