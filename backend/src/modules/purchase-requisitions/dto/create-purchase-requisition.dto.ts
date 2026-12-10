import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class DeliveryAllocationInputDto {
  @ApiProperty()
  @IsUUID()
  deliveryLocationId!: string;

  @ApiProperty({ example: '10' })
  @IsString()
  @Matches(/^\d+$/)
  quantity!: string;
}

export class PurchaseRequisitionLineInputDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  lineNumber!: number;

  @ApiPropertyOptional({
    enum: ['goods', 'service', 'delivery'],
    description:
      'Line type. delivery = delivery charge line (quantity must be 1, excluded from sourcing/RFQ).',
  })
  @IsOptional()
  @IsIn(['goods', 'service', 'delivery'])
  lineType?: 'goods' | 'service' | 'delivery';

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

  @ApiPropertyOptional({ type: [DeliveryAllocationInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => DeliveryAllocationInputDto)
  deliveryAllocations?: DeliveryAllocationInputDto[];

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

  @ApiPropertyOptional({
    type: [String],
    example: ['VND', 'USD'],
    description:
      'Currencies suppliers may quote in. First entry is the primary currency; defaults to [currency].',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @Matches(/^[A-Z]{3}$/, { each: true })
  quotationCurrencies?: string[];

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

  @ApiPropertyOptional({
    description:
      'Employee who requests this PR (must belong to orgUnitId when a membership exists). Defaults to the signed-in user.',
  })
  @IsOptional()
  @IsUUID()
  requestedByUserId?: string;

  @ApiPropertyOptional({
    description:
      'Specified delivery warehouse/location (required when a delivery point is specified).',
  })
  @IsOptional()
  @IsUUID()
  deliveryLocationId?: string;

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
