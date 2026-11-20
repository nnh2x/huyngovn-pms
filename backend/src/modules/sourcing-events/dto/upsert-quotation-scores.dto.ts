import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { SOURCING_CRITERION_KEYS } from '../../../database/entities/sourcing-evaluation-criterion.entity';

export class QuotationCriterionScoreDto {
  @ApiProperty({ enum: SOURCING_CRITERION_KEYS })
  @IsIn([...SOURCING_CRITERION_KEYS])
  criterionKey!: (typeof SOURCING_CRITERION_KEYS)[number];

  @ApiProperty({ example: '85.00' })
  @IsString()
  score!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isCompliant?: boolean;
}

export class UpsertQuotationScoresDto {
  @ApiProperty({ type: [QuotationCriterionScoreDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => QuotationCriterionScoreDto)
  scores!: QuotationCriterionScoreDto[];
}
