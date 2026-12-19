import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { parseMoney } from '../../common/money';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { ApprovalInstanceTask } from '../../database/entities/approval-instance-task.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { ApprovalWorkflowsService } from '../approval-workflows/approval-workflows.service';
import type { CreateApprovalInstanceDto } from './dto/create-approval-instance.dto';
import { buildTaskSnapshot } from './instantiate-tasks';

export type ApprovalInstanceDetail = ApprovalInstance & {
  tasks: ApprovalInstanceTask[];
};

@Injectable()
export class ApprovalInstancesService {
  constructor(
    @InjectRepository(ApprovalInstance)
    private readonly instances: Repository<ApprovalInstance>,
    @InjectRepository(ApprovalInstanceTask)
    private readonly tasks: Repository<ApprovalInstanceTask>,
    private readonly workflows: ApprovalWorkflowsService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async create(
    dto: CreateApprovalInstanceDto,
    user: RequestUser,
  ): Promise<ApprovalInstanceDetail> {
    const tenantId = this.requireTenant(user);
    const prior = await this.instances.findOne({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
    });
    if (prior) return this.getById(prior.id, user);

    const workflow = await this.workflows.match(
      {
        documentType: dto.documentType,
        amount: dto.amount,
        orgUnitId: dto.orgUnitId,
        costCenterId: dto.costCenterId,
      },
      user,
    );
    if (!workflow) {
      throw new BadRequestException(
        'No active approval workflow matches this document',
      );
    }
    if (workflow.status !== 'active') {
      throw new ConflictException('Matched workflow is not active');
    }

    const open = await this.instances.findOne({
      where: {
        tenantId,
        documentType: dto.documentType,
        documentId: dto.documentId,
        status: 'in_progress',
      },
    });
    if (open) {
      throw new ConflictException(
        'Document already has an in-progress approval instance',
      );
    }

    const { currentStepIndex, tasks: taskRows } = buildTaskSnapshot(
      workflow.steps.map((s) => ({
        stepIndex: s.stepIndex,
        approverRole: s.approverRole,
        approverUserId: s.approverUserId,
      })),
    );

    const saved = await this.dataSource.transaction(async (manager) => {
      const instRepo = manager.getRepository(ApprovalInstance);
      const taskRepo = manager.getRepository(ApprovalInstanceTask);

      const instance = await instRepo.save(
        instRepo.create({
          tenantId,
          documentType: dto.documentType,
          documentId: dto.documentId,
          workflowDefinitionId: workflow.id,
          workflowDefinitionVersion: workflow.version,
          workflowName: workflow.name,
          status: 'in_progress',
          currentStepIndex,
          amount: parseMoney(dto.amount),
          orgUnitId: dto.orgUnitId ?? null,
          costCenterId: dto.costCenterId ?? null,
          idempotencyKey: dto.idempotencyKey,
          requestedByUserId: user.sub,
        }),
      );

      const createdTasks = await taskRepo.save(
        taskRows.map((row) =>
          taskRepo.create({
            tenantId,
            instanceId: instance.id,
            stepIndex: row.stepIndex,
            approverRole: row.approverRole,
            approverUserId: row.approverUserId ?? null,
            status: row.status,
          }),
        ),
      );
      return { ...instance, tasks: createdTasks };
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'approval_instance.created',
      resourceType: 'approval_instance',
      resourceId: saved.id,
      metadata: {
        documentType: dto.documentType,
        documentId: dto.documentId,
        workflowDefinitionVersion: workflow.version,
      },
    });
    return saved;
  }

  async getById(
    id: string,
    user: RequestUser,
  ): Promise<ApprovalInstanceDetail> {
    const tenantId = this.requireTenant(user);
    const instance = await this.instances.findOne({ where: { id, tenantId } });
    if (!instance) throw new NotFoundException('Approval instance not found');
    const taskRows = await this.tasks.find({
      where: { instanceId: instance.id },
      order: { stepIndex: 'ASC', approverRole: 'ASC' },
    });
    return { ...instance, tasks: taskRows };
  }

  async listByDocument(
    documentType: ApprovalInstance['documentType'],
    documentId: string,
    user: RequestUser,
  ): Promise<ApprovalInstance[]> {
    const tenantId = this.requireTenant(user);
    return this.instances.find({
      where: { tenantId, documentType, documentId },
      order: { createdAt: 'DESC' },
    });
  }

  async inbox(user: RequestUser): Promise<ApprovalInstanceTask[]> {
    return this.tasksForUser(user, true);
  }

  /** Completed tasks (approved/rejected/returned/…) assigned to the user. */
  async history(user: RequestUser): Promise<ApprovalInstanceTask[]> {
    return this.tasksForUser(user, false);
  }

  private async tasksForUser(
    user: RequestUser,
    pendingOnly: boolean,
  ): Promise<ApprovalInstanceTask[]> {
    const tenantId = this.requireTenant(user);
    const qb = this.tasks
      .createQueryBuilder('task')
      .where('task.tenantId = :tenantId', { tenantId })
      .andWhere(
        '(task.approverUserId = :userId OR (task.approverUserId IS NULL AND task.approverRole = :role) OR task.delegatedToRole = :role)',
        {
          userId: user.sub,
          role: user.role,
        },
      );
    if (pendingOnly) {
      qb.andWhere('task.status = :status', { status: 'pending' }).orderBy(
        'task.createdAt',
        'ASC',
      );
    } else {
      qb.andWhere('task.status != :status', { status: 'pending' }).orderBy(
        'task.createdAt',
        'DESC',
      );
    }
    return qb.getMany();
  }
}
