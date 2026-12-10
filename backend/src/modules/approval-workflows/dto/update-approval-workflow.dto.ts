import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import type { ApprovalDocumentType } from '../../../database/entities/approval-workflow-definition.entity';
import { ApprovalWorkflowStepDto } from './approval-workflow-step.dto';

const DOCUMENT_TYPES: ApprovalDocumentType[] = [
  'purchase_requisition',
  'purchase_order',
  'budget_adjustment',
  'cancellation',
];

/**
 * Edit-in-place payload for DRAFT workflows only. Active/retired
 * versions are immutable history — changes go through new-version.
 * Null org/cost-center/amount values clear the previous scope/range.
 */
export class UpdateApprovalWorkflowDto {
  @ApiPropertyOptional({ enum: DOCUMENT_TYPES })
  @IsOptional()
  @IsIn(DOCUMENT_TYPES)
  documentType?: ApprovalDocumentType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  name?: string;

  @ApiPropertyOptional({
    description: 'Department scope; null clears to global.',
  })
  @IsOptional()
  @IsUUID()
  orgUnitId?: string | null;

  @ApiPropertyOptional({
    description: 'Cost-center scope; null clears to global.',
  })
  @IsOptional()
  @IsUUID()
  costCenterId?: string | null;

  @ApiPropertyOptional({ description: 'Null clears the lower bound.' })
  @IsOptional()
  @IsString()
  minAmount?: string | null;

  @ApiPropertyOptional({ description: 'Null clears the upper bound.' })
  @IsOptional()
  @IsString()
  maxAmount?: string | null;

  @ApiPropertyOptional({ type: [ApprovalWorkflowStepDto] })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => ApprovalWorkflowStepDto)
  @ArrayMinSize(1)
  steps?: ApprovalWorkflowStepDto[];
}
