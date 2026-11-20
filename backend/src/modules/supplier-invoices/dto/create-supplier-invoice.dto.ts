import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class SupplierInvoiceLineDto {
  @ApiProperty()
  @IsUUID()
  purchaseOrderLineId!: string;

  @ApiPropertyOptional({ example: '1.0000' })
  @IsOptional()
  @IsString()
  quantity?: string;

  @ApiProperty({ example: '400.00' })
  @IsString()
  @IsNotEmpty()
  unitPrice!: string;

  @ApiPropertyOptional({ example: '0.00' })
  @IsOptional()
  @IsString()
  taxAmount?: string;

  @ApiProperty({ example: '400.00' })
  @IsString()
  @IsNotEmpty()
  lineTotal!: string;
}

export class CreateSupplierInvoiceDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiProperty({ example: 'INV-SUP-2026-001' })
  @IsString()
  @MaxLength(64)
  supplierInvoiceNumber!: string;

  @ApiProperty({ example: '2026-11-20' })
  @IsDateString()
  invoiceDate!: string;

  @ApiPropertyOptional({ default: 'VND' })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  storedDocumentId?: string;

  @ApiProperty({ type: [SupplierInvoiceLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SupplierInvoiceLineDto)
  lines!: SupplierInvoiceLineDto[];
}

export class SubmitSupplierInvoiceDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;
}
