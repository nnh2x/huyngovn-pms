import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import type { OrgUnitType } from '../../../database/entities/org-unit.entity';

export class CreateOrgUnitDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiProperty({ enum: ['branch', 'department'] })
  @IsIn(['branch', 'department'])
  type!: OrgUnitType;

  @ApiProperty()
  @IsString()
  @Length(1, 64)
  code!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  managerUserId?: string;
}
