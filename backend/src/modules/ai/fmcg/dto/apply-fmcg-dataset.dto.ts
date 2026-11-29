import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsObject, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { GenerateFmcgDatasetDto } from './generate-fmcg-dataset.dto';

export class ApplyFmcgDatasetDto {
  @ApiPropertyOptional({
    description: 'Required for platform_admin when applying to another tenant',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({
    description: 'When set, generate via AI then apply (requires AI_API_KEY)',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => GenerateFmcgDatasetDto)
  generate?: GenerateFmcgDatasetDto;
}

export class ApplyFmcgDatasetBodyDto extends ApplyFmcgDatasetDto {
  @ApiProperty({
    description: 'Validated dataset from POST /ai/fmcg/dataset/generate',
  })
  @IsOptional()
  @IsObject()
  dataset?: Record<string, unknown>;
}
