import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetAccountPolicyRevision } from '../../database/entities/budget-account-policy-revision.entity';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { CostCenter } from '../../database/entities/cost-center.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { FiscalYear } from '../../database/entities/fiscal-year.entity';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { BudgetAccountsController } from './budget-accounts.controller';
import { BudgetAccountsService } from './budget-accounts.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BudgetAccount,
      BudgetAccountPolicyRevision,
      FiscalPeriod,
      FiscalYear,
      CostCenter,
      ItemCategory,
      OrgUnit,
    ]),
    CommonServicesModule,
  ],
  controllers: [BudgetAccountsController],
  providers: [BudgetAccountsService],
  exports: [BudgetAccountsService],
})
export class BudgetAccountsModule {}
