import { NegotiationTermDecisionDto } from '../../procurement-terms/dto/procurement-terms.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

function numericString({ value }: TransformFnParams): unknown {
  return typeof value === 'number' ? String(value) : value;
}

export class NegotiationResponseDeliveryFeeDto {
  @ApiProperty()
  @IsUUID()
  deliveryLocationId!: string;

  @ApiPropertyOptional({
    example: '4000.00',
    description:
      'Supplier counter delivery fee for this point. Omit when accepting the buyer target fee for the point.',
  })
  @IsOptional()
  @Transform(numericString)
  @IsString()
  counterFeeAmount?: string;
}

export class RespondNegotiationLineDto {
  @ApiProperty({
    description:
      'Sourcing event line (quoted item) this response answers. Only ticked/responded items are sent.',
  })
  @IsUUID()
  sourcingEventLineId!: string;

  @ApiProperty({
    description:
      'True when the supplier accepts the buyer target prices (unit price and delivery fees) for this item as-is.',
  })
  @IsBoolean()
  acceptedTarget!: boolean;

  @ApiPropertyOptional({
    example: '155000.00',
    description:
      'Supplier counter unit price for this item. Omit when accepting the target or countering only delivery fees.',
  })
  @IsOptional()
  @Transform(numericString)
  @IsString()
  counterUnitPrice?: string;

  @ApiPropertyOptional({
    type: [NegotiationResponseDeliveryFeeDto],
    description:
      'Per-delivery-point counter fees for this item. Points without a counter fee keep the current (or accepted target) fee.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NegotiationResponseDeliveryFeeDto)
  deliveryFeeTargets?: NegotiationResponseDeliveryFeeDto[];
}

export class RespondNegotiationDto {
  @ApiProperty({
    type: [RespondNegotiationLineDto],
    description:
      'Items the supplier responds to: accept the buyer target or counter with their own prices, per item.',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RespondNegotiationLineDto)
  lines!: RespondNegotiationLineDto[];

  @ApiPropertyOptional({
    type: [NegotiationTermDecisionDto],
    description:
      'Supplier decisions on pending term revisions: accept the buyer target or counter with a value.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NegotiationTermDecisionDto)
  termDecisions?: NegotiationTermDecisionDto[];

  @ApiPropertyOptional({
    description: 'Optional response note sent to the buyer.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
