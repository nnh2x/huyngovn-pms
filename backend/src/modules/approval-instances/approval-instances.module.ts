import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { ApprovalInstanceEvent } from '../../database/entities/approval-instance-event.entity';
import { ApprovalInstanceTask } from '../../database/entities/approval-instance-task.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ApprovalWorkflowsModule } from '../approval-workflows/approval-workflows.module';
import { ApprovalInstanceActionsService } from './approval-instance-actions.service';
import { ApprovalInstancesController } from './approval-instances.controller';
import { ApprovalInstancesService } from './approval-instances.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ApprovalInstance,
      ApprovalInstanceTask,
      ApprovalInstanceEvent,
    ]),
    ApprovalWorkflowsModule,
    CommonServicesModule,
  ],
  controllers: [ApprovalInstancesController],
  providers: [ApprovalInstancesService, ApprovalInstanceActionsService],
  exports: [ApprovalInstancesService, ApprovalInstanceActionsService],
})
export class ApprovalInstancesModule {}
