import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import type { BudgetAdjustmentKind } from '../../../database/entities/budget-adjustment-request.entity';

export class CreateBudgetAdjustmentDto {
  @ApiProperty({ enum: ['increase', 'decrease', 'transfer'] })
  @IsEnum(['increase', 'decrease', 'transfer'])
  kind!: BudgetAdjustmentKind;

  @ApiProperty({ example: '2500.00' })
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, { message: 'amount must be a valid decimal' })
  amount!: string;

  @ApiPropertyOptional()
  @ValidateIf(
    (o: CreateBudgetAdjustmentDto) =>
      o.kind === 'decrease' || o.kind === 'transfer',
  )
  @IsUUID()
  sourceBudgetAccountId?: string;

  @ApiPropertyOptional()
  @ValidateIf(
    (o: CreateBudgetAdjustmentDto) =>
      o.kind === 'increase' || o.kind === 'transfer',
  )
  @IsUUID()
  targetBudgetAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;
}
