import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import type { OverspendPolicy } from '../../../database/entities/budget-account.entity';

const OVERSPEND_POLICIES: OverspendPolicy[] = ['block', 'warn', 'allow_with_approval'];

export class CreateBudgetAccountDto {
  @ApiProperty()
  @IsUUID()
  fiscalPeriodId!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  code!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  costCenterId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  itemCategoryId?: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  approvalThresholdAmount?: number;

  @ApiPropertyOptional({ enum: OVERSPEND_POLICIES, default: 'block' })
  @IsOptional()
  @IsIn(OVERSPEND_POLICIES)
  overspendPolicy?: OverspendPolicy;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isPeriodDefault?: boolean;
}