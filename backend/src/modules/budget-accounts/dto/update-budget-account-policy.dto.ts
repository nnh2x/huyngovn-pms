import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, Min } from 'class-validator';
import type { OverspendPolicy } from '../../../database/entities/budget-account.entity';

const OVERSPEND_POLICIES: OverspendPolicy[] = ['block', 'warn', 'allow_with_approval'];

export class UpdateBudgetAccountPolicyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  approvalThresholdAmount?: number;

  @ApiPropertyOptional({ enum: OVERSPEND_POLICIES })
  @IsOptional()
  @IsIn(OVERSPEND_POLICIES)
  overspendPolicy?: OverspendPolicy;
}