import { NegotiationTermInputDto } from '../../procurement-terms/dto/procurement-terms.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

function numericString({ value }: TransformFnParams): unknown {
  return typeof value === 'number' ? String(value) : value;
}

export class NegotiationDeliveryFeeTargetDto {
  @ApiProperty()
  @IsUUID()
  deliveryLocationId!: string;

  @ApiProperty({
    example: '3000.00',
    description:
      'Target delivery (shipping) fee proposed by the buyer for this delivery point.',
  })
  @Transform(numericString)
  @IsString()
  targetFeeAmount!: string;
}

export class NegotiateQuotationLineDto {
  @ApiProperty({
    description:
      'Sourcing event line (quoted item) to negotiate. Only lines the buyer ticked in the negotiation dialog are sent.',
  })
  @IsUUID()
  sourcingEventLineId!: string;

  @ApiPropertyOptional({
    example: '150000.00',
    description:
      'Target unit price proposed by the buyer for this item; omit to negotiate only its delivery fees.',
  })
  @IsOptional()
  @Transform(numericString)
  @IsString()
  targetUnitPrice?: string;

  @ApiPropertyOptional({
    type: [NegotiationDeliveryFeeTargetDto],
    description:
      'Target delivery fees per delivery point for this item; omit to negotiate only the unit price.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NegotiationDeliveryFeeTargetDto)
  deliveryFeeTargets?: NegotiationDeliveryFeeTargetDto[];
}

export class NegotiateSupplierQuotationDto {
  @ApiProperty({
    type: [NegotiateQuotationLineDto],
    description:
      'Checked items to negotiate, each with its target unit price and/or target delivery fees. Unchecked items are not sent to the supplier.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => NegotiateQuotationLineDto)
  lines!: NegotiateQuotationLineDto[];

  @ApiPropertyOptional({
    type: [NegotiationTermInputDto],
    description:
      'Optional commercial-term proposals for this round (payment schedule / term, lead time, shipping cost type, partial delivery...). Each becomes a negotiation term revision.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NegotiationTermInputDto)
  terms?: NegotiationTermInputDto[];

  @ApiPropertyOptional({
    description: 'Optional negotiation note sent to the supplier.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
