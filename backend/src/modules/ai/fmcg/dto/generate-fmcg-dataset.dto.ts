import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class GenerateFmcgDatasetDto {
  @ApiPropertyOptional({ default: 12, minimum: 6, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(6)
  @Max(100)
  itemCount?: number;

  @ApiPropertyOptional({ example: 'ưu tiên đồ uống và bánh kẹo' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  hint?: string;
}
