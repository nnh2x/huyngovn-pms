import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetCommitment } from '../../database/entities/budget-commitment.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { BudgetAvailabilityController } from './budget-availability.controller';
import { BudgetAvailabilityService } from './budget-availability.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([BudgetAccount, BudgetCommitment]),
    CommonServicesModule,
  ],
  controllers: [BudgetAvailabilityController],
  providers: [BudgetAvailabilityService],
  exports: [BudgetAvailabilityService],
})
export class BudgetAvailabilityModule {}