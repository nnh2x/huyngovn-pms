import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetLedgerEntry } from '../../database/entities/budget-ledger-entry.entity';
import { BudgetReportsController } from './budget-reports.controller';
import { BudgetReportsService } from './budget-reports.service';

@Module({
  imports: [TypeOrmModule.forFeature([BudgetAccount, BudgetLedgerEntry])],
  controllers: [BudgetReportsController],
  providers: [BudgetReportsService],
})
export class BudgetReportsModule {}
