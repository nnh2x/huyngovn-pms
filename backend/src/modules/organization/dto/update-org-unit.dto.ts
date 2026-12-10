import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class UpdateOrgUnitDto {
  @ApiPropertyOptional({ enum: ['branch', 'department'] })
  @IsOptional()
  @IsIn(['branch', 'department'])
  type?: 'branch' | 'department';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 64)
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 255)
  name?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;
}
