import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import {
  SUPPLIER_PORTAL_ROLES,
  type SupplierPortalRole,
} from '../../auth/supplier-portal.types';

export class CreateTeamMemberDto {
  @ApiProperty({ example: 'sales.rep@supplier.test' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Str0ng-Passw0rd!' })
  @IsString()
  @Length(10, 128)
  @Matches(/[A-Za-z]/, { message: 'password must contain a letter' })
  @Matches(/[0-9]/, { message: 'password must contain a number' })
  password!: string;

  @ApiProperty({ enum: SUPPLIER_PORTAL_ROLES, example: 'sales' })
  @IsIn(SUPPLIER_PORTAL_ROLES)
  portalRole!: SupplierPortalRole;
}