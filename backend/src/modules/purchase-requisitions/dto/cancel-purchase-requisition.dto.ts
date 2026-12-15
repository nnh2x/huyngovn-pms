import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class CancelPurchaseRequisitionItemDto {
  @ApiProperty({ description: 'PR line to cancel (partial scope)' })
  @IsUUID()
  lineId!: string;

  @ApiPropertyOptional({
    description:
      'Quantity to cancel on this line; omitted = the full remaining cancellable quantity.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  quantity?: string;
}

/** Buyer-supplied cancellation information for a PR cancellation. */
export class CancelPurchaseRequisitionDto {
  @ApiProperty({
    description:
      'Cancellation reason code (demand_cancelled, purchasing_plan_changed, duplicate_request, incorrect_information, budget_adjustment, scope_changed, other)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  reasonCode!: string;

  @ApiPropertyOptional({
    description:
      'Internal remark visible to buyer-side users only; never sent to suppliers.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  remark?: string;

  @ApiPropertyOptional({
    description:
      'Supplier-facing message used when a related RFQ is affected by this cancellation.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  supplierMessage?: string;

  @ApiPropertyOptional({
    enum: ['full', 'partial'],
    description:
      'full = cancel all remaining eligible demand; partial = only the listed items/quantities.',
  })
  @IsOptional()
  @IsIn(['full', 'partial'])
  scope?: 'full' | 'partial';

  @ApiPropertyOptional({
    type: [CancelPurchaseRequisitionItemDto],
    description: 'Selected lines for partial cancellation.',
  })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CancelPurchaseRequisitionItemDto)
  items?: CancelPurchaseRequisitionItemDto[];

  @ApiPropertyOptional({
    description:
      'Client idempotency key so a retried cancellation request reuses the same approval instance.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;
}
