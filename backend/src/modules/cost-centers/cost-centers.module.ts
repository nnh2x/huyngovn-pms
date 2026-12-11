import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CostCenterBudgetManager } from '../../database/entities/cost-center-budget-manager.entity';
import { CostCenterOrgUnit } from '../../database/entities/cost-center-org-unit.entity';
import { CostCenter } from '../../database/entities/cost-center.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { User } from '../../database/entities/user.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { CostCentersController } from './cost-centers.controller';
import { CostCentersService } from './cost-centers.service';
import { CostCenterImportWriterService } from './cost-center-import-writer.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CostCenter,
      CostCenterOrgUnit,
      CostCenterBudgetManager,
      OrgUnit,
      User,
    ]),
    CommonServicesModule,
  ],
  controllers: [CostCentersController],
  providers: [CostCentersService, CostCenterImportWriterService],
  exports: [CostCentersService, CostCenterImportWriterService],
})
export class CostCentersModule {}
