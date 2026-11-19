import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

export class PatchProcurementConfigDto {
  @ApiPropertyOptional({ example: 'VND' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  defaultCurrency?: string;

  @ApiPropertyOptional({ example: 30 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  defaultPaymentTermsDays?: number;

  @ApiPropertyOptional({ example: 'DDP' })
  @IsOptional()
  @IsString()
  @Length(2, 16)
  defaultIncoterm?: string;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  defaultTaxRatePercent?: number;
}
