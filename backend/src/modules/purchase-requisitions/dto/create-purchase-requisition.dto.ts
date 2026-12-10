import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class PurchaseRequisitionLineInputDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  lineNumber!: number;

  @ApiProperty()
  @IsUUID()
  budgetAccountId!: string;

  @ApiProperty({ example: '1200.50' })
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  amount!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  itemMasterId?: string;

  @ApiPropertyOptional({ example: '10.0000' })
  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,4})?$/)
  quantity?: string;

  @ApiPropertyOptional({ example: '25.00' })
  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  unitPrice?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  neededByDate?: string;

}

export class CreatePurchaseRequisitionDto {
  @ApiProperty({ enum: ['goods', 'service', 'mixed'] })
  @IsString()
  @Matches(/^(goods|service|mixed)$/)
  requisitionType!: 'goods' | 'service' | 'mixed';
  @ApiPropertyOptional({ example: 'VND' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiProperty()
  @IsUUID()
  fiscalPeriodId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiProperty()
  @IsUUID()
  orgUnitId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  neededByDate?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  expiresAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string;

  @ApiProperty({ type: [PurchaseRequisitionLineInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PurchaseRequisitionLineInputDto)
  lines!: PurchaseRequisitionLineInputDto[];
}
