import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class BudgetAvailabilityLineDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  lineKey?: string;

  @ApiProperty()
  @IsUUID()
  budgetAccountId!: string;

  @ApiProperty({ example: '150.00' })
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  amount!: string;
}

export class CheckBudgetAvailabilityDto {
  @ApiProperty({ type: [BudgetAvailabilityLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => BudgetAvailabilityLineDto)
  lines!: BudgetAvailabilityLineDto[];

  @ApiPropertyOptional({ enum: ['dry_run', 'reserve'], default: 'dry_run' })
  @IsOptional()
  @IsEnum(['dry_run', 'reserve'])
  mode?: 'dry_run' | 'reserve';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  referenceType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  referenceId?: string;
}