import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Optional overrides for POST /purchase-requisitions/:id/copy.
 * Everything else (lines, budget accounts, delivery allocations,
 * fiscal period, department, currencies) is copied from the source PR.
 */
export class CopyPurchaseRequisitionDto {
  @ApiPropertyOptional({
    description:
      'Title for the new draft. Defaults to "<source title> (copy)".',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;
}
