import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApprovalWorkflowDefinition } from '../../database/entities/approval-workflow-definition.entity';
import { ApprovalWorkflowStep } from '../../database/entities/approval-workflow-step.entity';
import { CostCenter } from '../../database/entities/cost-center.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { User } from '../../database/entities/user.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ApprovalWorkflowsController } from './approval-workflows.controller';
import { ApprovalWorkflowsService } from './approval-workflows.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ApprovalWorkflowDefinition,
      ApprovalWorkflowStep,
      OrgUnit,
      CostCenter,
      User,
    ]),
    CommonServicesModule,
  ],
  controllers: [ApprovalWorkflowsController],
  providers: [ApprovalWorkflowsService],
  exports: [ApprovalWorkflowsService],
})
export class ApprovalWorkflowsModule {}
