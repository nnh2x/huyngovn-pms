import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsBoolean,
  IsEnum,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import type { SourcingEventType } from '../../../database/entities/sourcing-event.entity';

const EVENT_TYPES: SourcingEventType[] = ['rfq', 'rfp'];

export class RfqLineRequirementInputDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  templateId?: string;

  @ApiProperty()
  @IsUUID()
  templateVersionId!: string;

  @ApiProperty({ enum: ['required', 'optional'] })
  @IsIn(['required', 'optional'])
  requirementLevel!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  buyerInstructions?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  fieldOverrides?: Record<string, { required?: boolean }>;
}

export class CreateSourcingEventLineDto {
  @ApiProperty()
  @IsUUID()
  purchaseRequisitionLineId!: string;

  @ApiProperty({ example: '500.00' })
  @IsString()
  @MaxLength(32)
  amount!: string;

  @ApiPropertyOptional({
    description:
      'Per-line delivery term override selected at RFQ creation; omit to inherit the RFQ header delivery terms.',
  })
  @IsOptional()
  @IsUUID()
  deliveryTermId?: string;

  @ApiPropertyOptional({
    type: [RfqLineRequirementInputDto],
    description:
      'Information/document requirement templates the supplier must answer for this line, selected at RFQ creation (in addition to PR-inherited ones).',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RfqLineRequirementInputDto)
  rfqRequirements?: RfqLineRequirementInputDto[];
}

export class CreateSourcingEventAttachmentDto {
  @ApiProperty()
  @IsUUID()
  storedDocumentId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  label?: string;
}

export class CreateSourcingEventDto {
  @ApiProperty({ enum: EVENT_TYPES })
  @IsEnum(EVENT_TYPES)
  eventType!: SourcingEventType;

  @ApiProperty()
  @IsString()
  @MaxLength(255)
  title!: string;

  @ApiProperty({ description: 'ISO-8601 deadline for supplier responses' })
  @IsDateString()
  responseDeadline!: string;

  @ApiPropertyOptional({
    description:
      'ISO-8601 start of the quotation window. Suppliers can only quote from this time until the deadline; before/after they can only view. Omit for no start restriction.',
  })
  @IsOptional()
  @IsDateString()
  responseStartAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  sourcingCriteria?: string;

  @ApiPropertyOptional({ description: 'Required when eventType is rfp' })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  evaluationCriteria?: string;

  @ApiPropertyOptional({
    description:
      'Payment term (master data) required for this RFQ (legacy single form). Prefer paymentTermIds.',
  })
  @IsOptional()
  @IsUUID()
  paymentTermId?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Payment terms offered on this RFQ; the supplier must select exactly one when quoting.',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  paymentTermIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  paymentTermRequired?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  paymentTermNegotiable?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  paymentTermAllowDeviation?: boolean;

  @ApiPropertyOptional({
    description:
      'Delivery term (master data) required for this RFQ (legacy single form). Prefer deliveryTermIds.',
  })
  @IsOptional()
  @IsUUID()
  deliveryTermId?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Delivery terms offered on this RFQ; the supplier must select exactly one when quoting.',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  deliveryTermIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  deliveryTermRequired?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  deliveryTermNegotiable?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  deliveryTermAllowDeviation?: boolean;

  @ApiProperty({ type: [CreateSourcingEventLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateSourcingEventLineDto)
  lines!: CreateSourcingEventLineDto[];

  @ApiPropertyOptional({ type: [CreateSourcingEventAttachmentDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateSourcingEventAttachmentDto)
  attachments?: CreateSourcingEventAttachmentDto[];

  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;
}
