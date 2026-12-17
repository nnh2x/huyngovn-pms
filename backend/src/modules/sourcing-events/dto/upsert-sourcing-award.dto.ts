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

export const SOURCING_AWARD_STRATEGIES = [
  'single_supplier',
  'item_level',
] as const;
export const SOURCING_AWARD_RECOMMENDATION_METHODS = [
  'lowest_evaluated_cost',
  'weighted_score',
  'price_fallback',
  'manual',
] as const;

export class SourcingAwardAllocationDto {
  @ApiProperty()
  @IsUUID()
  sourcingEventLineId!: string;

  @ApiProperty()
  @IsUUID()
  supplierQuotationId!: string;

  @ApiProperty()
  @IsUUID()
  supplierQuotationLineId!: string;

  @ApiProperty({ example: '400.00' })
  @IsString()
  @IsNotEmpty()
  awardedAmount!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  selectionReason?: string;
}

export class UpsertSourcingAwardDto {
  @ApiProperty({ type: [SourcingAwardAllocationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SourcingAwardAllocationDto)
  allocations!: SourcingAwardAllocationDto[];

  @ApiPropertyOptional({ enum: SOURCING_AWARD_STRATEGIES })
  @IsOptional()
  @IsIn([...SOURCING_AWARD_STRATEGIES])
  strategy?: string;

  @ApiPropertyOptional({ enum: SOURCING_AWARD_RECOMMENDATION_METHODS })
  @IsOptional()
  @IsIn([...SOURCING_AWARD_RECOMMENDATION_METHODS])
  recommendationMethod?: string;
}

export class ValidateSourcingAwardDto {
  @ApiPropertyOptional({ type: [SourcingAwardAllocationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SourcingAwardAllocationDto)
  allocations?: SourcingAwardAllocationDto[];

  @ApiPropertyOptional({ enum: SOURCING_AWARD_STRATEGIES })
  @IsOptional()
  @IsIn([...SOURCING_AWARD_STRATEGIES])
  strategy?: string;
}

export class ApproveSourcingAwardDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  idempotencyKey!: string;
}
