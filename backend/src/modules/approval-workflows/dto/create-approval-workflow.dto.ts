import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsIn,
  IsNotEmpty,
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

export class CreateApprovalWorkflowDto {
  @ApiProperty({ enum: DOCUMENT_TYPES })
  @IsIn(DOCUMENT_TYPES)
  documentType!: ApprovalDocumentType;

  @ApiProperty({ example: 'PR standard approval' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  orgUnitId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  costCenterId?: string;

  @ApiPropertyOptional({ example: '1000.00' })
  @IsOptional()
  @IsString()
  minAmount?: string;

  @ApiPropertyOptional({ example: '50000.00' })
  @IsOptional()
  @IsString()
  maxAmount?: string;

  @ApiProperty({ type: [ApprovalWorkflowStepDto] })
  @ValidateNested({ each: true })
  @Type(() => ApprovalWorkflowStepDto)
  @ArrayMinSize(1)
  steps!: ApprovalWorkflowStepDto[];
}
