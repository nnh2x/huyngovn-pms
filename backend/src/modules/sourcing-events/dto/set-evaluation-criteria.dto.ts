import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { SOURCING_CRITERION_KEYS } from '../../../database/entities/sourcing-evaluation-criterion.entity';

export class EvaluationCriterionInputDto {
  @ApiProperty({ enum: SOURCING_CRITERION_KEYS })
  @IsIn([...SOURCING_CRITERION_KEYS])
  criterionKey!: (typeof SOURCING_CRITERION_KEYS)[number];

  @ApiProperty()
  @IsString()
  @MaxLength(128)
  label!: string;

  @ApiProperty({ example: '40.00' })
  @IsString()
  weightPercent!: string;
}

export class SetEvaluationCriteriaDto {
  @ApiProperty({ type: [EvaluationCriterionInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => EvaluationCriterionInputDto)
  criteria!: EvaluationCriterionInputDto[];
}
