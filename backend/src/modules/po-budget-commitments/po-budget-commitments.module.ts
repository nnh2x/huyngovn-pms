import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetConsumption } from '../../database/entities/budget-consumption.entity';
import { BudgetRelease } from '../../database/entities/budget-release.entity';
import { PoBudgetCommitment } from '../../database/entities/po-budget-commitment.entity';
import { PrBudgetReservation } from '../../database/entities/pr-budget-reservation.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { BudgetLedgerEntry } from '../../database/entities/budget-ledger-entry.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { PurchaseRequisitionsModule } from '../purchase-requisitions/purchase-requisitions.module';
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
      BudgetConsumption,
      BudgetRelease,
      BudgetLedgerEntry,
      PurchaseOrder,
      PurchaseOrderLine,
    ]),
    CommonServicesModule,
    PurchaseRequisitionsModule,
  ],
  controllers: [PoBudgetCommitmentsController],
  providers: [PoBudgetCommitmentsService],
  exports: [PoBudgetCommitmentsService],
})
export class PoBudgetCommitmentsModule {}
