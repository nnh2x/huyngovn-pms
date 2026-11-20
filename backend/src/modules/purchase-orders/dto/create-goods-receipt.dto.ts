import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class GoodsReceiptLineDto {
  @ApiProperty()
  @IsUUID()
  purchaseOrderLineId!: string;

  @ApiProperty({ example: '5.0000' })
  @IsString()
  @IsNotEmpty()
  quantityAccepted!: string;

  @ApiPropertyOptional({ example: '0.0000' })
  @IsOptional()
  @IsString()
  quantityRejected?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  rejectionReason?: string;
}

export class CreateGoodsReceiptDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiProperty()
  @IsUUID()
  deliveryLocationId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  deliveryShipmentId?: string;

  @ApiProperty({ type: [GoodsReceiptLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GoodsReceiptLineDto)
  lines!: GoodsReceiptLineDto[];
}

export class PostGoodsReceiptDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;
}
