import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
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
