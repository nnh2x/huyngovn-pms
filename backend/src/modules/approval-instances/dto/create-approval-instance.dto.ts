import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import type { ApprovalDocumentType } from '../../../database/entities/approval-workflow-definition.entity';

const DOCUMENT_TYPES: ApprovalDocumentType[] = [
  'purchase_requisition',
  'purchase_order',
  'budget_adjustment',
  'cancellation',
];

export class CreateApprovalInstanceDto {
  @ApiProperty({ enum: DOCUMENT_TYPES })
  @IsIn(DOCUMENT_TYPES)
  documentType!: ApprovalDocumentType;

  @ApiProperty()
  @IsUUID()
  documentId!: string;

  @ApiProperty({ example: '1500.00' })
  @IsString()
  @IsNotEmpty()
  amount!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  orgUnitId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  costCenterId?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;
}
