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

export class DeliveryShipmentLineDto {
  @ApiProperty()
  @IsUUID()
  purchaseOrderLineId!: string;

  @ApiProperty({ example: '10.0000' })
  @IsString()
  @IsNotEmpty()
  quantity!: string;
}

export class CreateDeliveryShipmentDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  carrier?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  waybillNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  plannedShipDate?: string;

  @ApiProperty({ type: [DeliveryShipmentLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => DeliveryShipmentLineDto)
  lines!: DeliveryShipmentLineDto[];
}
