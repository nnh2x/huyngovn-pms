import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Buyer-supplied cancellation information for an RFQ cancellation. */
export class CancelSourcingEventDto {
  @ApiProperty({
    description:
      'Cancellation reason code (e.g. no_longer_needed, duplicate_request, incorrect_requirement, supplier_market_change, budget_change, other)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  reasonCode!: string;

  @ApiProperty({
    required: false,
    description:
      'Internal remark visible to buyer-side users only; never sent to suppliers.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  internalRemark?: string;

  @ApiProperty({
    required: false,
    description:
      'Supplier-facing cancellation message shown on the Supplier Portal and in supplier notifications.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  supplierMessage?: string;

  @ApiProperty({
    required: false,
    description:
      'Client idempotency key so a retried cancellation request reuses the same approval instance.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;
}
