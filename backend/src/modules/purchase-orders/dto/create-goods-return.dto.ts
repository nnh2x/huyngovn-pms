import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class GoodsReturnLineDto {
  @ApiProperty()
  @IsUUID()
  goodsReceiptLineId!: string;

  @ApiProperty({ example: '0.5000' })
  @IsString()
  @IsNotEmpty()
  quantityReturned!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  lineReason?: string;
}

export class CreateGoodsReturnDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;

  @ApiProperty({ type: [GoodsReturnLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GoodsReturnLineDto)
  lines!: GoodsReturnLineDto[];
}

export class SubmitGoodsReturnDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;
}

export class SupplierGoodsReturnResponseDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiProperty({ enum: ['accept', 'reject'] })
  @IsIn(['accept', 'reject'])
  action!: 'accept' | 'reject';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  message?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  creditNoteReference?: string;
}
