import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNumberString,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class UpdateBudgetAccountPolicyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 255)
  name?: string;

  @ApiProperty({ example: '7500.00' })
  @IsNumberString()
  approvalThresholdAmount!: string;

  @ApiProperty({ enum: ['block', 'warn', 'allow_with_approval'] })
  @IsIn(['block', 'warn', 'allow_with_approval'])
  overspendPolicy!: 'block' | 'warn' | 'allow_with_approval';
}
