import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsString,
  IsUUID,
  Matches,
  ValidateNested,
} from 'class-validator';

export class BudgetAvailabilityLineDto {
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
}
