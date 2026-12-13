import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * Clients may send numeric fields as real JSON numbers; normalize them
 * to the decimal-string form the validators and money helpers expect.
 */
function numericString({ value }: TransformFnParams): unknown {
  return typeof value === 'number' ? String(value) : value;
}

export class DeliveryAllocationInputDto {
  @ApiProperty()
  @IsUUID()
  deliveryLocationId!: string;

  @ApiProperty({ example: 10 })
  @Transform(numericString)
  @IsString()
  @Matches(/^\d+$/)
  quantity!: string;

  @ApiPropertyOptional({
    example: 50000,
    description:
      'Delivery fee for this allocation (item x delivery point). Each allocation generates its own delivery-charge line.',
  })
  @IsOptional()
  @Transform(numericString)
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  deliveryFeeAmount?: string;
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

  @ApiPropertyOptional({
    description:
      'Delivery point (warehouse) this line is tied to. Required on delivery-charge lines so suppliers know where to deliver and can price the delivery.',
  })
  @IsOptional()
  @IsUUID()
  deliveryLocationId?: string;

  @ApiProperty({ example: 1200.5 })
  @Transform(numericString)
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

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @Transform(numericString)
  @IsString()
  @Matches(/^\d+(\.\d{1,4})?$/)
  quantity?: string;

  @ApiPropertyOptional({ example: 25.5 })
  @IsOptional()
  @Transform(numericString)
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  unitPrice?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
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
      'Flag: this PR requires delivery at specified points. Allocations on the lines carry the per-point quantities; delivery fees are recorded later at quotation time, not as separate PR lines.',
  })
  @IsOptional()
  @IsBoolean()
  requireDelivery?: boolean;

  @ApiPropertyOptional({
    description: 'Legacy single delivery warehouse/location at header level.',
  })
  @IsOptional()
  @IsUUID()
  deliveryLocationId?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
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
