import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { PoBudgetCommitment } from '../../database/entities/po-budget-commitment.entity';
import { PrBudgetReservation } from '../../database/entities/pr-budget-reservation.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { PoBudgetCommitmentsController } from './po-budget-commitments.controller';
import { PoBudgetCommitmentsService } from './po-budget-commitments.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PoBudgetCommitment,
      PurchaseRequisition,
      PurchaseRequisitionLine,
      PrBudgetReservation,
      BudgetAccount,
    ]),
    CommonServicesModule,
  ],
  controllers: [PoBudgetCommitmentsController],
  providers: [PoBudgetCommitmentsService],
})
export class PoBudgetCommitmentsModule {}
