import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { BudgetConsumptionKind } from '../../../database/entities/budget-consumption.entity';

export class ConsumeBudgetDto {
  @ApiProperty({ enum: ['consume', 'reverse'] })
  @IsIn(['consume', 'reverse'])
  kind!: BudgetConsumptionKind;

  @ApiProperty({ example: '100.00' })
  @IsString()
  @IsNotEmpty()
  amount!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  sourceReference!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;
}
