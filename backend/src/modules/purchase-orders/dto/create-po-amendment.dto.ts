import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class PoAmendmentLineDto {
  @IsUUID()
  purchaseOrderLineId!: string;

  @IsString()
  @IsNotEmpty()
  quantity!: string;

  @IsString()
  @IsNotEmpty()
  unitPrice!: string;
}

export class CreatePoAmendmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  paymentTerms?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PoAmendmentLineDto)
  lines!: PoAmendmentLineDto[];
}

export class SubmitPoAmendmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;
}

export class SupplierPoAmendmentResponseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;

  @IsString()
  @IsNotEmpty()
  action!: 'accept' | 'reject';

  @IsOptional()
  @IsString()
  @MaxLength(512)
  note?: string;
}

export class ApplyPoAmendmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;
}

export class CancelPurchaseOrderDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  reason!: string;
}
