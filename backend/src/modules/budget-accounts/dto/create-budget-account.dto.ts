import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNumberString,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

export class CreateBudgetAccountDto {
  @ApiProperty()
  @IsUUID()
  fiscalPeriodId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  costCenterId?: string;

  @ApiPropertyOptional({
    description:
      'Department (org unit) this budget is allocated to. Omit for a shared account usable by every department.',
  })
  @IsOptional()
  @IsUUID()
  orgUnitId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  itemCategoryId?: string;

  @ApiProperty({ example: 'BUD-OPS-001' })
  @IsString()
  @Length(1, 64)
  code!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiProperty({ example: '5000.00' })
  @IsNumberString()
  approvalThresholdAmount!: string;

  @ApiProperty({ enum: ['block', 'warn', 'allow_with_approval'] })
  @IsIn(['block', 'warn', 'allow_with_approval'])
  overspendPolicy!: 'block' | 'warn' | 'allow_with_approval';
}
