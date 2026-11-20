import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const SUPPLIER_ACTIONS = [
  'acknowledge',
  'reject',
  'request_date_change',
] as const;

export type SupplierPoConfirmationAction = (typeof SUPPLIER_ACTIONS)[number];

export class SupplierPoConfirmationDto {
  @ApiProperty({ enum: SUPPLIER_ACTIONS })
  @IsIn(SUPPLIER_ACTIONS)
  action!: SupplierPoConfirmationAction;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;

  @ApiPropertyOptional({ description: 'ISO date for request_date_change' })
  @IsOptional()
  @IsString()
  proposedDeliveryDate?: string;
}

export class BuyerPoConfirmationRespondDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  message!: string;
}
