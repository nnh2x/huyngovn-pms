import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import {
  ApprovalInstanceEvent,
  type ApprovalActionType,
} from '../../database/entities/approval-instance-event.entity';
import { ApprovalInstanceTask } from '../../database/entities/approval-instance-task.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  isStepComplete,
  isWorkflowComplete,
  nextStepIndex,
} from './advance-step';
import type { ApprovalInstanceDetail } from './approval-instances.service';
import type { ApprovalTaskActionDto } from './dto/task-action.dto';
import type { DelegateApprovalTaskDto } from './dto/delegate-task.dto';

const DELEGATE_ROLES = ['buyer', 'platform_admin', 'supplier'] as const;

@Injectable()
export class ApprovalInstanceActionsService {
  constructor(
    @InjectRepository(ApprovalInstance)
    private readonly instances: Repository<ApprovalInstance>,
    @InjectRepository(ApprovalInstanceTask)
    private readonly tasks: Repository<ApprovalInstanceTask>,
    @InjectRepository(ApprovalInstanceEvent)
    private readonly events: Repository<ApprovalInstanceEvent>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  private async loadDetail(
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

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private writeLockOption():
    { lock: { mode: 'pessimistic_write' } } | Record<string, never> {
    return this.dataSource.options.type === 'postgres'
      ? { lock: { mode: 'pessimistic_write' } }
      : {};
  }

  private canActOnTask(task: ApprovalInstanceTask, user: RequestUser): boolean {
    return (
      task.approverRole === user.role || task.delegatedToRole === user.role
    );
  }

  async listEvents(
    instanceId: string,
    user: RequestUser,
  ): Promise<ApprovalInstanceEvent[]> {
    const tenantId = this.requireTenant(user);
    const instance = await this.instances.findOne({
      where: { id: instanceId, tenantId },
    });
    if (!instance) throw new NotFoundException('Approval instance not found');
    return this.events.find({
      where: { tenantId, instanceId },
      order: { createdAt: 'ASC' },
    });
  }

  async approveTask(
    taskId: string,
    dto: ApprovalTaskActionDto,
    user: RequestUser,
  ): Promise<ApprovalInstanceDetail> {
    return this.runTaskAction(taskId, dto, user, 'approve', (ctx) => {
      ctx.task.status = 'approved';
      ctx.task.decidedByUserId = user.sub;
      ctx.task.decidedAt = new Date();
      ctx.task.comment = dto.comment ?? null;
      this.afterStepProgress(ctx);
    });
  }

  async rejectTask(
    taskId: string,
    dto: ApprovalTaskActionDto,
    user: RequestUser,
  ): Promise<ApprovalInstanceDetail> {
    return this.runTaskAction(taskId, dto, user, 'reject', (ctx) => {
      ctx.task.status = 'rejected';
      ctx.task.decidedByUserId = user.sub;
      ctx.task.decidedAt = new Date();
      ctx.task.comment = dto.comment ?? null;
      for (const peer of ctx.allTasks) {
        if (
          peer.id !== ctx.task.id &&
          (peer.status === 'pending' || peer.status === 'waiting')
        ) {
          peer.status = 'skipped';
        }
      }
      ctx.instance.status = 'rejected';
      ctx.instance.completedAt = new Date();
    });
  }

  async returnTask(
    taskId: string,
    dto: ApprovalTaskActionDto,
    user: RequestUser,
  ): Promise<ApprovalInstanceDetail> {
    return this.runTaskAction(taskId, dto, user, 'return', (ctx) => {
      ctx.task.decidedByUserId = user.sub;
      ctx.task.decidedAt = new Date();
      ctx.task.comment = dto.comment ?? null;
      ctx.task.status = 'skipped';
      for (const peer of ctx.allTasks) {
        if (peer.status === 'pending' || peer.status === 'waiting') {
          peer.status = 'skipped';
        }
      }
      ctx.instance.status = 'returned';
      ctx.instance.completedAt = new Date();
    });
  }

  async delegateTask(
    taskId: string,
    dto: DelegateApprovalTaskDto,
    user: RequestUser,
  ): Promise<ApprovalInstanceDetail> {
    if (
      !DELEGATE_ROLES.includes(
        dto.delegateToRole as (typeof DELEGATE_ROLES)[number],
      )
    ) {
      throw new BadRequestException('Invalid delegateToRole');
    }
    return this.runTaskAction(
      taskId,
      { idempotencyKey: dto.idempotencyKey, comment: dto.comment },
      user,
      'delegate',
      (ctx) => {
        if (ctx.task.approverRole !== user.role) {
          throw new ForbiddenException(
            'Only the assigned approver may delegate',
          );
        }
        ctx.task.delegatedToRole = dto.delegateToRole;
        ctx.task.comment = dto.comment ?? ctx.task.comment;
      },
      {
        delegateToRole: dto.delegateToRole,
      },
    );
  }

  async recallInstance(
    instanceId: string,
    idempotencyKey: string,
    user: RequestUser,
  ): Promise<ApprovalInstanceDetail> {
    const tenantId = this.requireTenant(user);
    const existing = await this.events.findOne({
      where: { tenantId, idempotencyKey },
    });
    if (existing) {
      return this.loadDetail(existing.instanceId, user);
    }

    await this.dataSource.transaction(async (manager) => {
      const instRepo = manager.getRepository(ApprovalInstance);
      const taskRepo = manager.getRepository(ApprovalInstanceTask);
      const eventRepo = manager.getRepository(ApprovalInstanceEvent);

      const instance = await instRepo.findOne({
        where: { id: instanceId, tenantId },
        ...this.writeLockOption(),
      });
      if (!instance) throw new NotFoundException('Approval instance not found');
      if (instance.status !== 'in_progress') {
        throw new BadRequestException('Instance is not in progress');
      }
      if (instance.requestedByUserId !== user.sub) {
        throw new ForbiddenException('Only the requester may recall');
      }

      const allTasks = await taskRepo.find({
        where: { instanceId: instance.id },
      });
      for (const task of allTasks) {
        if (task.status === 'pending' || task.status === 'waiting') {
          task.status = 'skipped';
        }
      }
      instance.status = 'cancelled';
      instance.completedAt = new Date();
      await taskRepo.save(allTasks);
      await instRepo.save(instance);
      await eventRepo.save(
        eventRepo.create({
          tenantId,
          instanceId: instance.id,
          taskId: null,
          actionType: 'recall',
          actorUserId: user.sub,
          comment: null,
          idempotencyKey,
          metadata: null,
        }),
      );
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'approval_instance.recalled',
      resourceType: 'approval_instance',
      resourceId: instanceId,
      metadata: { idempotencyKey },
    });
    await this.outbox.enqueue({
      idempotencyKey: `approval:recall:${idempotencyKey}`,
      eventType: 'approval.instance.recalled',
      payload: { instanceId, tenantId },
    });

    return this.loadDetail(instanceId, user);
  }

  private afterStepProgress(ctx: {
    instance: ApprovalInstance;
    allTasks: ApprovalInstanceTask[];
  }): void {
    const snapshots = ctx.allTasks.map((t) => ({
      stepIndex: t.stepIndex,
      status: t.status,
    }));
    if (!isStepComplete(snapshots, ctx.instance.currentStepIndex)) {
      return;
    }
    if (isWorkflowComplete(snapshots)) {
      ctx.instance.status = 'approved';
      ctx.instance.completedAt = new Date();
      return;
    }
    const next = nextStepIndex(snapshots, ctx.instance.currentStepIndex);
    if (next === null) {
      ctx.instance.status = 'approved';
      ctx.instance.completedAt = new Date();
      return;
    }
    ctx.instance.currentStepIndex = next;
    for (const task of ctx.allTasks) {
      if (task.stepIndex === next && task.status === 'waiting') {
        task.status = 'pending';
      }
    }
  }

  private async runTaskAction(
    taskId: string,
    dto: ApprovalTaskActionDto,
    user: RequestUser,
    actionType: ApprovalActionType,
    mutate: (ctx: {
      instance: ApprovalInstance;
      task: ApprovalInstanceTask;
      allTasks: ApprovalInstanceTask[];
    }) => void,
    metadata?: Record<string, unknown>,
  ): Promise<ApprovalInstanceDetail> {
    const tenantId = this.requireTenant(user);
    const existing = await this.events.findOne({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
    });
    if (existing) {
      return this.loadDetail(existing.instanceId, user);
    }

    let instanceId = '';

    await this.dataSource.transaction(async (manager) => {
      const taskRepo = manager.getRepository(ApprovalInstanceTask);
      const instRepo = manager.getRepository(ApprovalInstance);
      const eventRepo = manager.getRepository(ApprovalInstanceEvent);

      const task = await taskRepo.findOne({
        where: { id: taskId, tenantId },
      });
      if (!task) throw new NotFoundException('Approval task not found');

      const instance = await instRepo.findOne({
        where: { id: task.instanceId, tenantId },
        ...this.writeLockOption(),
      });
      if (!instance) throw new NotFoundException('Approval instance not found');
      if (instance.status !== 'in_progress') {
        throw new BadRequestException('Approval instance is not in progress');
      }
      if (task.status !== 'pending') {
        throw new BadRequestException('Task is not pending');
      }
      if (!this.canActOnTask(task, user)) {
        throw new ForbiddenException('Not an approver for this task');
      }

      const allTasks = await taskRepo.find({
        where: { instanceId: instance.id },
      });
      const taskInList = allTasks.find((row) => row.id === task.id) ?? task;
      mutate({ instance, task: taskInList, allTasks });
      await taskRepo.save(allTasks);
      await instRepo.save(instance);
      await eventRepo.save(
        eventRepo.create({
          tenantId,
          instanceId: instance.id,
          taskId: task.id,
          actionType,
          actorUserId: user.sub,
          comment: dto.comment ?? null,
          idempotencyKey: dto.idempotencyKey,
          metadata: metadata ?? null,
        }),
      );
      instanceId = instance.id;
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: `approval_task.${actionType}`,
      resourceType: 'approval_instance_task',
      resourceId: taskId,
      metadata: {
        instanceId,
        idempotencyKey: dto.idempotencyKey,
        ...metadata,
      },
    });

    await this.outbox.enqueue({
      idempotencyKey: `approval:task:${actionType}:${dto.idempotencyKey}`,
      eventType: 'approval.task.action',
      payload: {
        tenantId,
        taskId,
        instanceId,
        actionType,
      },
    });

    const detail = await this.loadDetail(instanceId, user);
    if (detail.status === 'approved' || detail.status === 'rejected') {
      await this.outbox.enqueue({
        idempotencyKey: `approval:instance:${detail.status}:${dto.idempotencyKey}`,
        eventType: 'approval.instance.completed',
        payload: {
          tenantId,
          instanceId,
          status: detail.status,
        },
      });
    }

    return detail;
  }
}
