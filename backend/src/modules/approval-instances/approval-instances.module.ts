import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { ApprovalInstanceTask } from '../../database/entities/approval-instance-task.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ApprovalWorkflowsModule } from '../approval-workflows/approval-workflows.module';
import { ApprovalInstancesController } from './approval-instances.controller';
import { ApprovalInstancesService } from './approval-instances.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ApprovalInstance, ApprovalInstanceTask]),
    ApprovalWorkflowsModule,
    CommonServicesModule,
  ],
  controllers: [ApprovalInstancesController],
  providers: [ApprovalInstancesService],
  exports: [ApprovalInstancesService],
})
export class ApprovalInstancesModule {}
