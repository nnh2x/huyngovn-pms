import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsObject,
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateItemDto {
  @ApiProperty({ example: 'SKU-1001' })
  @IsString()
  @Length(1, 64)
  itemCode!: string;

  @ApiProperty({ example: 'Office Chair' })
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiPropertyOptional({ enum: ['goods', 'service'], default: 'goods' })
  @IsOptional()
  @IsIn(['goods', 'service'])
  itemType?: 'goods' | 'service';

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(32)
  @IsUUID('4', { each: true })
  categoryIds?: string[];

  @ApiPropertyOptional({ example: 'EA' })
  @IsOptional()
  @IsString()
  @Length(1, 32)
  defaultUomCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  technicalSpecs?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  defaultTaxRate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  nonCatalogRequest?: boolean;
}
