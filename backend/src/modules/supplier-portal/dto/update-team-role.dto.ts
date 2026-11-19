import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  SUPPLIER_PORTAL_ROLES,
  type SupplierPortalRole,
} from '../../auth/supplier-portal.types';

export class UpdateTeamRoleDto {
  @ApiProperty({ enum: SUPPLIER_PORTAL_ROLES })
  @IsIn(SUPPLIER_PORTAL_ROLES)
  portalRole!: SupplierPortalRole;
}
