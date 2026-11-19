import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetAdjustmentLedgerEntry } from '../../database/entities/budget-adjustment-ledger-entry.entity';
import { BudgetAdjustmentRequest } from '../../database/entities/budget-adjustment-request.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { BudgetAllocationController } from './budget-allocation.controller';
import { BudgetAllocationService } from './budget-allocation.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BudgetAccount,
      BudgetAdjustmentRequest,
      BudgetAdjustmentLedgerEntry,
      FiscalPeriod,
    ]),
    CommonServicesModule,
  ],
  controllers: [BudgetAllocationController],
  providers: [BudgetAllocationService],
  exports: [BudgetAllocationService],
})
export class BudgetAllocationModule {}