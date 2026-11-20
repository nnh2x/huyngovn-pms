import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { CostCenterOrgUnit } from '../../database/entities/cost-center-org-unit.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { PrBudgetReservation } from '../../database/entities/pr-budget-reservation.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { BudgetLedgerEntry } from '../../database/entities/budget-ledger-entry.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { PurchaseRequisitionsController } from './purchase-requisitions.controller';
import { PurchaseRequisitionsService } from './purchase-requisitions.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PurchaseRequisition,
      PurchaseRequisitionLine,
      PrBudgetReservation,
      BudgetAccount,
      CostCenterOrgUnit,
      FiscalPeriod,
      BudgetLedgerEntry,
    ]),
    CommonServicesModule,
  ],
  controllers: [PurchaseRequisitionsController],
  providers: [PurchaseRequisitionsService],
  exports: [PurchaseRequisitionsService],
})
export class PurchaseRequisitionsModule {}
