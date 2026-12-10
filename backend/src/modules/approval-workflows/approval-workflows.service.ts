import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { compareMoney, parseMoney } from '../../common/money';
import { ApprovalWorkflowDefinition } from '../../database/entities/approval-workflow-definition.entity';
import { ApprovalWorkflowStep } from '../../database/entities/approval-workflow-step.entity';
import { CostCenter } from '../../database/entities/cost-center.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { User } from '../../database/entities/user.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateApprovalWorkflowDto } from './dto/create-approval-workflow.dto';
import type { MatchApprovalWorkflowDto } from './dto/match-approval-workflow.dto';
import { pickBestWorkflowDefinition } from './match-workflow';

export type ApprovalWorkflowDetail = ApprovalWorkflowDefinition & {
  steps: ApprovalWorkflowStep[];
};

@Injectable()
export class ApprovalWorkflowsService {
  constructor(
    @InjectRepository(ApprovalWorkflowDefinition)
    private readonly definitions: Repository<ApprovalWorkflowDefinition>,
    @InjectRepository(ApprovalWorkflowStep)
    private readonly steps: Repository<ApprovalWorkflowStep>,
    @InjectRepository(OrgUnit)
    private readonly orgUnits: Repository<OrgUnit>,
    @InjectRepository(CostCenter)
    private readonly costCenters: Repository<CostCenter>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) { }

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async create(
    dto: CreateApprovalWorkflowDto,
    user: RequestUser,
  ): Promise<ApprovalWorkflowDetail> {
    const tenantId = this.requireTenant(user);
    await this.assertReferences(tenantId, dto.orgUnitId, dto.costCenterId);
    this.validateAmountRange(dto.minAmount, dto.maxAmount);
    const assignments = dto.steps.filter((step) => step.approverUserId);
    const assignmentKeys = assignments.map(
      (step) => `${step.stepIndex}:${step.approverUserId}`,
    );
    if (new Set(assignmentKeys).size !== assignmentKeys.length) {
      throw new BadRequestException(
        'An approver cannot appear twice in the same level',
      );
    }
    const approverIds = [
      ...new Set(assignments.map((step) => step.approverUserId!)),
    ];
    if (approverIds.length) {
      const approvers = await this.users.find({
        where: { id: In(approverIds), tenantId, accountStatus: 'active' },
      });
      if (
        approvers.length !== approverIds.length ||
        approvers.some((approver) => approver.role !== 'buyer')
      ) {
        throw new BadRequestException(
          'Approvers must be active buyer users in this tenant',
        );
      }
    }
    const stepIndices = [
      ...new Set(dto.steps.map((step) => step.stepIndex)),
    ].sort((a, b) => a - b);
    if (stepIndices.some((stepIndex, index) => stepIndex !== index + 1)) {
      throw new BadRequestException(
        'Workflow steps must be numbered from 1 to N',
      );
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      const defRepo = manager.getRepository(ApprovalWorkflowDefinition);
      const stepRepo = manager.getRepository(ApprovalWorkflowStep);

      const latest = await defRepo.findOne({
        where: {
          tenantId,
          documentType: dto.documentType,
          name: dto.name.trim(),
        },
        order: { version: 'DESC' },
      });
      if (latest && latest.status === 'draft') {
        throw new BadRequestException(
          'A draft version already exists; publish or create new-version instead',
        );
      }
      const version = (latest?.version ?? 0) + 1;

      const def = await defRepo.save(
        defRepo.create({
          tenantId,
          documentType: dto.documentType,
          name: dto.name.trim(),
          version,
          status: 'draft',
          orgUnitId: dto.orgUnitId ?? null,
          costCenterId: dto.costCenterId ?? null,
          minAmount: dto.minAmount ? parseMoney(dto.minAmount) : null,
          maxAmount: dto.maxAmount ? parseMoney(dto.maxAmount) : null,
          predecessorDefinitionId: latest?.id ?? null,
        }),
      );

      const stepRows = dto.steps.map((step) =>
        stepRepo.create({
          tenantId,
          definitionId: def.id,
          stepIndex: step.stepIndex,
          approverRole: step.approverRole.trim(),
          approverUserId: step.approverUserId ?? null,
        }),
      );
      const createdSteps = await stepRepo.save(stepRows);
      return { ...def, steps: createdSteps };
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'approval_workflow.created',
      resourceType: 'approval_workflow_definition',
      resourceId: saved.id,
      metadata: {
        name: saved.name,
        version: saved.version,
        documentType: saved.documentType,
      },
    });
    return saved;
  }

  async list(user: RequestUser): Promise<ApprovalWorkflowDefinition[]> {
    const tenantId = this.requireTenant(user);
    return this.definitions.find({
      where: { tenantId },
      order: { documentType: 'ASC', name: 'ASC', version: 'DESC' },
    });
  }

  async getById(
    id: string,
    user: RequestUser,
  ): Promise<ApprovalWorkflowDetail> {
    const tenantId = this.requireTenant(user);
    const def = await this.definitions.findOne({ where: { id, tenantId } });
    if (!def) throw new NotFoundException('Approval workflow not found');
    const stepRows = await this.steps.find({
      where: { definitionId: def.id },
      order: { stepIndex: 'ASC', approverRole: 'ASC' },
    });
    return { ...def, steps: stepRows };
  }

  async activate(
    id: string,
    user: RequestUser,
  ): Promise<ApprovalWorkflowDetail> {
    const tenantId = this.requireTenant(user);
    const detail = await this.getById(id, user);
    if (detail.status !== 'draft') {
      throw new BadRequestException('Only draft workflows can be activated');
    }

    await this.dataSource.transaction(async (manager) => {
      const defRepo = manager.getRepository(ApprovalWorkflowDefinition);
      const active = await defRepo.find({
        where: {
          tenantId,
          documentType: detail.documentType,
          name: detail.name,
          status: 'active',
        },
      });
      for (const row of active) {
        row.status = 'retired';
        await defRepo.save(row);
      }
      detail.status = 'active';
      await defRepo.save(detail);
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'approval_workflow.activated',
      resourceType: 'approval_workflow_definition',
      resourceId: detail.id,
      metadata: { version: detail.version },
    });
    return this.getById(id, user);
  }

  async newVersion(
    id: string,
    user: RequestUser,
  ): Promise<ApprovalWorkflowDetail> {
    const source = await this.getById(id, user);
    if (source.status === 'draft') {
      throw new BadRequestException('Publish the draft or edit it in place');
    }

    const dto: CreateApprovalWorkflowDto = {
      documentType: source.documentType,
      name: source.name,
      orgUnitId: source.orgUnitId ?? undefined,
      costCenterId: source.costCenterId ?? undefined,
      minAmount: source.minAmount ?? undefined,
      maxAmount: source.maxAmount ?? undefined,
      steps: source.steps.map((s) => ({
        stepIndex: s.stepIndex,
        approverRole: s.approverRole,
        approverUserId: s.approverUserId ?? undefined,
      })),
    };
    return this.create(dto, user);
  }

  async match(
    dto: MatchApprovalWorkflowDto,
    user: RequestUser,
  ): Promise<ApprovalWorkflowDetail | null> {
    const tenantId = this.requireTenant(user);
    const rows = await this.definitions.find({ where: { tenantId, status: 'active', documentType: dto.documentType } });
    const pick = pickBestWorkflowDefinition(rows, {
      documentType: dto.documentType,
      amount: parseMoney(dto.amount),
      orgUnitId: dto.orgUnitId ?? null,
      costCenterId: dto.costCenterId ?? null,
    });
    if (!pick) return null;
    return this.getById(pick.id, user);
  }

  private validateAmountRange(minAmount?: string, maxAmount?: string): void {
    if (minAmount && maxAmount) {
      if (compareMoney(parseMoney(minAmount), parseMoney(maxAmount)) > 0) {
        throw new BadRequestException('minAmount must be <= maxAmount');
      }
    }
  }

  private async assertReferences(
    tenantId: string,
    orgUnitId?: string,
    costCenterId?: string,
  ): Promise<void> {
    if (orgUnitId) {
      const ou = await this.orgUnits.findOne({
        where: { id: orgUnitId, tenantId },
      });
      if (!ou) throw new BadRequestException('Org unit not found');
    }
    if (costCenterId) {
      const cc = await this.costCenters.findOne({
        where: { id: costCenterId, tenantId },
      });
      if (!cc) throw new BadRequestException('Cost center not found');
    }
  }
}
