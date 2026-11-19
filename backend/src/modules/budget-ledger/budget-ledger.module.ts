import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetLedgerEntry } from '../../database/entities/budget-ledger-entry.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { BudgetLedgerController } from './budget-ledger.controller';
import { BudgetLedgerService } from './budget-ledger.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([BudgetAccount, BudgetLedgerEntry]),
    CommonServicesModule,
  ],
  controllers: [BudgetLedgerController],
  providers: [BudgetLedgerService],
})
export class BudgetLedgerModule {}
