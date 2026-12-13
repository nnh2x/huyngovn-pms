import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  Allow,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

function numericString({ value }: TransformFnParams): unknown {
  return typeof value === 'number' ? String(value) : value;
}

const PERCENT_RE = /^\d+(\.\d{1,2})?$/;
const PAYMENT_TRIGGERS = [
  'po_issued',
  'po_confirmed',
  'contract_signed',
  'goods_shipped',
  'goods_received',
  'invoice_received',
  'invoice_approved',
  'acceptance_completed',
  'warranty_completed',
  'custom',
] as const;

// ---------- payment methods ----------

export class CreatePaymentMethodDto {
  @ApiProperty() @IsString() @MaxLength(64) code!: string;
  @ApiProperty() @IsString() @MaxLength(255) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class UpdatePaymentMethodDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

// ---------- shipping methods ----------

export class CreateShippingMethodDto {
  @ApiProperty() @IsString() @MaxLength(64) code!: string;
  @ApiProperty() @IsString() @MaxLength(255) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class UpdateShippingMethodDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

// ---------- payment term schedules ----------

export class PaymentScheduleInputDto {
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) sequence?: number;

  @ApiProperty() @IsString() @MaxLength(255) milestoneName!: string;

  @ApiProperty({ example: '30.00' })
  @Transform(numericString)
  @IsString()
  @Matches(PERCENT_RE)
  paymentPercentage!: string;

  @ApiProperty({ enum: PAYMENT_TRIGGERS })
  @IsIn(PAYMENT_TRIGGERS)
  paymentTrigger!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customTriggerDescription?: string;

  @ApiPropertyOptional({ example: 30 })
  @IsOptional()
  @IsInt()
  @Min(0)
  dueDays?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() remark?: string;
}

// ---------- payment terms ----------

export class CreatePaymentTermDto {
  @ApiProperty() @IsString() @MaxLength(64) code!: string;
  @ApiProperty() @IsString() @MaxLength(255) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;

  @ApiProperty({ enum: ['single', 'installment'] })
  @IsIn(['single', 'installment'])
  paymentType!: string;

  @ApiProperty() @IsUUID() paymentMethodId!: string;

  @ApiPropertyOptional({ example: '2.00' })
  @IsOptional()
  @Transform(numericString)
  @IsString()
  @Matches(PERCENT_RE)
  earlyPaymentDiscount?: string;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  @Min(0)
  earlyPaymentDays?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() additionalTerms?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDefault?: boolean;

  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;

  @ApiProperty({ type: [PaymentScheduleInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PaymentScheduleInputDto)
  schedules!: PaymentScheduleInputDto[];
}

export class UpdatePaymentTermDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['single', 'installment'])
  paymentType?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() paymentMethodId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(numericString)
  @IsString()
  @Matches(PERCENT_RE)
  earlyPaymentDiscount?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  earlyPaymentDays?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() additionalTerms?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDefault?: boolean;
  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
  @ApiPropertyOptional({ type: [PaymentScheduleInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PaymentScheduleInputDto)
  schedules?: PaymentScheduleInputDto[];
}

// ---------- delivery terms ----------

const LEAD_TIME_UNITS = ['day', 'week', 'month'] as const;
const LEAD_TIME_BASES = ['calendar_days', 'working_days'] as const;
const LEAD_TIME_TRIGGERS = [
  'po_issued',
  'po_confirmed',
  'contract_signed',
  'advance_payment_received',
  'specification_approved',
  'custom',
] as const;

export class CreateDeliveryTermDto {
  @ApiProperty() @IsString() @MaxLength(64) code!: string;
  @ApiProperty() @IsString() @MaxLength(255) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;

  @ApiPropertyOptional({ example: 15 })
  @IsOptional()
  @IsInt()
  @Min(0)
  leadTimeDays?: number;

  @ApiPropertyOptional({ enum: LEAD_TIME_UNITS })
  @IsOptional()
  @IsIn(LEAD_TIME_UNITS)
  leadTimeUnit?: string;

  @ApiPropertyOptional({ enum: LEAD_TIME_BASES })
  @IsOptional()
  @IsIn(LEAD_TIME_BASES)
  leadTimeBasis?: string;

  @ApiPropertyOptional({ enum: LEAD_TIME_TRIGGERS })
  @IsOptional()
  @IsIn(LEAD_TIME_TRIGGERS)
  leadTimeTrigger?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDefault?: boolean;
  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class UpdateDeliveryTermDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) leadTimeDays?: number;
  @ApiPropertyOptional({ enum: LEAD_TIME_UNITS })
  @IsOptional()
  @IsIn(LEAD_TIME_UNITS)
  leadTimeUnit?: string;
  @ApiPropertyOptional({ enum: LEAD_TIME_BASES })
  @IsOptional()
  @IsIn(LEAD_TIME_BASES)
  leadTimeBasis?: string;
  @ApiPropertyOptional({ enum: LEAD_TIME_TRIGGERS })
  @IsOptional()
  @IsIn(LEAD_TIME_TRIGGERS)
  leadTimeTrigger?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDefault?: boolean;
  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}

export class DuplicateTermDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(64) code?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;
}

// ---------- supplier term responses (quotation) ----------

export const TERM_RESPONSE_STATUSES = [
  'pending',
  'accepted',
  'deviation_proposed',
  'rejected',
] as const;

export class TermResponseDto {
  @ApiProperty({ enum: TERM_RESPONSE_STATUSES })
  @IsIn(TERM_RESPONSE_STATUSES)
  status!: string;

  @ApiPropertyOptional({
    description:
      'Master-data term proposed by the supplier when deviating from the buyer requirement.',
  })
  @IsOptional()
  @IsUUID()
  proposedTermId?: string;

  @ApiPropertyOptional({
    type: [PaymentScheduleInputDto],
    description:
      'Custom payment schedule proposed by the supplier (payment terms deviation). Must total 100%.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentScheduleInputDto)
  customSchedules?: PaymentScheduleInputDto[];

  @ApiPropertyOptional({
    description: 'Proposed lead time in days (delivery terms deviation).',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  proposedLeadTimeDays?: number;

  @ApiPropertyOptional({ enum: LEAD_TIME_UNITS })
  @IsOptional()
  @IsIn(LEAD_TIME_UNITS)
  proposedLeadTimeUnit?: string;

  @ApiPropertyOptional({
    description:
      'Proposed partial-delivery allowance (delivery terms deviation).',
  })
  @IsOptional()
  @IsBoolean()
  proposedPartialDelivery?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  remark?: string;
}

// ---------- negotiation term revisions ----------

export class NegotiationTermInputDto {
  @ApiProperty({ enum: ['payment', 'delivery'] })
  @IsIn(['payment', 'delivery'])
  termType!: string;

  @ApiProperty({
    description:
      'Term field being negotiated, e.g. paymentTerm, paymentSchedule, leadTimeDays.',
  })
  @IsString()
  @MaxLength(64)
  fieldKey!: string;

  @ApiProperty({
    description:
      'Buyer proposed value JSON (snapshot object, schedule array, number or boolean depending on fieldKey).',
  })
  @Allow()
  proposedValue!: unknown;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  remark?: string;
}

export class NegotiationTermDecisionDto {
  @ApiProperty() @IsUUID() revisionId!: string;

  @ApiProperty({
    description:
      'True accepts the buyer target; false rejects, or counters when counterValue is provided.',
  })
  @IsBoolean()
  accepted!: boolean;

  @ApiPropertyOptional({
    description:
      'Supplier counter value JSON when rejecting with a counter-proposal.',
  })
  @Allow()
  counterValue?: unknown;
}
