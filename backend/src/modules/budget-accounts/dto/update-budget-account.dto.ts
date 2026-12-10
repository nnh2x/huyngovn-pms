import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNumberString,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class UpdateBudgetAccountDto {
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

  @ApiPropertyOptional({ example: '7500.00' })
  @IsOptional()
  @IsNumberString()
  approvalThresholdAmount?: string;

  @ApiPropertyOptional({ enum: ['block', 'warn', 'allow_with_approval'] })
  @IsOptional()
  @IsIn(['block', 'warn', 'allow_with_approval'])
  overspendPolicy?: 'block' | 'warn' | 'allow_with_approval';
}
