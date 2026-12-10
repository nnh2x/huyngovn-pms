import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmployeeOrgMembership } from '../../database/entities/employee-org-membership.entity';
import { EmployeeProfile } from '../../database/entities/employee-profile.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { OrganizationController } from './organization.controller';
import { OrganizationService } from './organization.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([OrgUnit, EmployeeOrgMembership, EmployeeProfile]),
    CommonServicesModule,
  ],
  controllers: [OrganizationController],
  providers: [OrganizationService],
})
export class OrganizationModule {}
