import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsDecimal,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class CreatePurchaseOrderFromPrLineDto {
  @IsUUID() prLineId!: string;
  @IsDecimal({ decimal_digits: '0,4' }) quantity!: string;
  @IsDecimal({ decimal_digits: '0,2' }) unitPrice!: string;
  @IsOptional() @IsDecimal({ decimal_digits: '0,2' }) taxAmount?: string;
  @IsOptional() @IsDecimal({ decimal_digits: '0,2' }) shippingAmount?: string;
}

export class CreatePurchaseOrderFromPrDto {
  @IsUUID() supplierId!: string;
  @IsString() @IsNotEmpty() @MaxLength(128) idempotencyKey!: string;
  @IsOptional() @IsString() @MaxLength(255) paymentTerms?: string;
  @IsOptional() @IsUUID() deliveryLocationId?: string;
  @IsOptional() @IsDateString() poDate?: string;
  @IsOptional() @IsString() @MaxLength(16) poType?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseOrderFromPrLineDto)
  lines!: CreatePurchaseOrderFromPrLineDto[];
}
