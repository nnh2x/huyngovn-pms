import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';

import { TermResponseDto } from '../../procurement-terms/dto/procurement-terms.dto';

function numericString({ value }: TransformFnParams): unknown {
  return typeof value === 'number' ? String(value) : value;
}

export class SupplierQuotationDeliveryFeeDto {
  @ApiProperty()
  @IsUUID()
  deliveryLocationId!: string;

  @ApiProperty({
    example: '50000.00',
    description:
      'Delivery fee quoted for this allocation (item x delivery point).',
  })
  @Transform(numericString)
  @IsString()
  feeAmount!: string;
}

export class CreateSupplierQuotationLineDto {
  @ApiProperty()
  @IsUUID()
  sourcingEventLineId!: string;

  @ApiProperty({ example: '400.00' })
  @IsString()
  unitPrice!: string;

  @ApiPropertyOptional({ example: '1.0000' })
  @IsOptional()
  @IsString()
  quantity?: string;

  @ApiPropertyOptional({ example: '0.00' })
  @IsOptional()
  @IsString()
  taxAmount?: string;

  @ApiPropertyOptional({ example: '400.00' })
  @IsOptional()
  @IsString()
  lineTotal?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description:
      'Needed-by date declared by the supplier for this line. Optional while drafting; required before submit.',
  })
  @IsOptional()
  @IsDateString()
  neededByDate?: string;

  @ApiPropertyOptional({
    example: '2026-12-20',
    description:
      'Expected delivery date declared by the supplier for this line. Optional.',
  })
  @IsOptional()
  @IsDateString()
  expectedDeliveryDate?: string;

  @ApiPropertyOptional({
    type: [SupplierQuotationDeliveryFeeDto],
    description:
      'Per-delivery-point shipping fees for this line, entered when the PR requires delivery at specified points.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupplierQuotationDeliveryFeeDto)
  deliveryFees?: SupplierQuotationDeliveryFeeDto[];
}

export class CreateSupplierQuotationDto {
  @ApiProperty()
  @IsUUID()
  sourcingEventSupplierInvitationId!: string;

  @ApiPropertyOptional({ default: 'VND' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @ApiProperty()
  @IsDateString()
  validityDate!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  leadTimeDays?: number;

  @ApiProperty({ type: [CreateSupplierQuotationLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateSupplierQuotationLineDto)
  lines!: CreateSupplierQuotationLineDto[];

  @ApiPropertyOptional({
    type: TermResponseDto,
    description:
      'Supplier response to the buyer-required payment terms (accept or propose a deviation). Required before submit when the RFQ marks payment terms as required.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TermResponseDto)
  paymentTermsResponse?: TermResponseDto;

  @ApiPropertyOptional({
    type: TermResponseDto,
    description:
      'Supplier response to the buyer-required delivery terms (accept or propose a deviation).',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TermResponseDto)
  deliveryTermsResponse?: TermResponseDto;
}
