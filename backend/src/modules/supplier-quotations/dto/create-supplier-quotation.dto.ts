import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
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
}
