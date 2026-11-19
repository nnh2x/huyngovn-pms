import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetAvailabilityController } from './budget-availability.controller';
import { BudgetAvailabilityService } from './budget-availability.service';

@Module({
  imports: [TypeOrmModule.forFeature([BudgetAccount])],
  controllers: [BudgetAvailabilityController],
  providers: [BudgetAvailabilityService],
  exports: [BudgetAvailabilityService],
})
export class BudgetAvailabilityModule {}
