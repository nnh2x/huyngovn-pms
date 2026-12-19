import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

const TEMPLATE_TYPES = [
  'information_request',
  'demand_survey',
  'market_survey',
  'supplier_assessment',
  'general_survey',
  'rfq_pr_item_requirement',
] as const;

export class CreateTemplateDto {
  @IsString() @Length(1, 64) code!: string;
  @IsString() @Length(1, 255) name!: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsIn(TEMPLATE_TYPES) templateType!: (typeof TEMPLATE_TYPES)[number];
  @IsOptional() @IsString() @MaxLength(128) category?: string;
  @IsOptional()
  @IsIn(['user', 'supplier', 'department', 'team', 'org_unit', 'multiple'])
  targetType?: string;
  @IsOptional() @IsUUID() ownerId?: string;
  @IsObject() schema!: Record<string, unknown>;
}

export class UpdateTemplateVersionDto {
  @IsObject() schema!: Record<string, unknown>;
}

export class CloneTemplateDto {
  @IsOptional() @IsString() @Length(1, 64) code?: string;
  @IsOptional() @IsString() @Length(1, 255) name?: string;
  @IsOptional() @IsUUID() fromVersionId?: string;
}

export class CreateNewVersionDto {
  @IsOptional() @IsUUID() fromVersionId?: string;
}

export class ListTemplatesQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() templateType?: string;
  @IsOptional() @IsString() ownerId?: string;
}

export class CreateRequestDto {
  @IsOptional() @IsString() @Length(1, 64) code?: string;
  @IsString() @Length(1, 255) title!: string;
  @IsIn(TEMPLATE_TYPES) requestType!: (typeof TEMPLATE_TYPES)[number];
  @IsUUID() templateVersionId!: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsString() @MaxLength(5000) purpose?: string;
  @IsOptional() @IsIn(['low', 'normal', 'high', 'urgent']) priority?: string;
  @IsOptional() @IsUUID() ownerId?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional()
  @IsIn([
    'per_user',
    'per_department',
    'per_team',
    'per_supplier',
    'per_supplier_item',
    'multiple',
  ])
  responseScope?: string;
  // Audience entries: [{kind, id, respondentUserId?, itemId?}]
  @IsOptional() @IsArray() audience?: Array<Record<string, unknown>>;
  @IsOptional() @IsArray() users?: unknown[];
  @IsOptional() @IsArray() suppliers?: unknown[];
  @IsOptional() @IsArray() departments?: unknown[];
  @IsOptional() @IsArray() teams?: unknown[];
  @IsOptional() @IsArray() orgUnits?: unknown[];
  @IsOptional() @IsArray() reviewers?: string[];
  @IsOptional() @IsArray() relatedItems?: Array<Record<string, unknown>>;
  @IsOptional() @IsArray() relatedSuppliers?: string[];
  @IsOptional() @IsArray() relatedDepartments?: string[];
  @IsOptional() @IsArray() relatedCostCenters?: string[];
  @IsOptional() @IsArray() supportingAttachments?: Array<
    Record<string, unknown>
  >;
  @IsOptional() @IsObject() reminderConfig?: Record<string, unknown>;
  @IsOptional() @IsObject() semanticMapping?: Record<string, string>;
}

export class UpdateRequestDto {
  @IsOptional() @IsArray() audience?: Array<Record<string, unknown>>;
  @IsOptional() @IsArray() users?: unknown[];
  @IsOptional() @IsArray() suppliers?: unknown[];
  @IsOptional() @IsArray() departments?: unknown[];
  @IsOptional() @IsArray() teams?: unknown[];
  @IsOptional() @IsArray() orgUnits?: unknown[];
  @IsOptional() @IsArray() relatedItems?: Array<Record<string, unknown>>;
  @IsOptional() @IsString() @Length(1, 255) title?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsString() @MaxLength(5000) purpose?: string;
  @IsOptional() @IsIn(['low', 'normal', 'high', 'urgent']) priority?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsArray() reviewers?: string[];
  @IsOptional() @IsObject() reminderConfig?: Record<string, unknown>;
  @IsOptional() @IsObject() semanticMapping?: Record<string, string>;
}

export class ListRequestsQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() requestType?: string;
  @IsOptional() @IsString() priority?: string;
  @IsOptional() @IsString() ownerId?: string;
  @IsOptional() @IsString() mine?: string;
}

export class ExtendDeadlineDto {
  @IsDateString() dueDate!: string;
}

export class AddRecipientsDto {
  @IsOptional() @IsArray() audience?: Array<Record<string, unknown>>;
  @IsOptional() @IsArray() users?: unknown[];
  @IsOptional() @IsArray() suppliers?: unknown[];
  @IsOptional() @IsArray() departments?: unknown[];
  @IsOptional() @IsArray() teams?: unknown[];
  @IsOptional() @IsArray() orgUnits?: unknown[];
}

export class RemindDto {
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  assignmentIds?: string[];
}

export class ConvertDto {
  @IsIn([
    'purchase_requisition',
    'rfq',
    'supplier_qualification',
    'demand_planning',
    'supplier_profile_update',
  ])
  targetKind!: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

export class ListAssignmentsQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() group?: string;
  @IsOptional() @IsString() requestType?: string;
}

export class SaveDraftDto {
  @IsObject() answers!: Record<string, unknown>;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expectedRowVersion?: number;
}

export class SubmitResponseDto {
  @IsObject() answers!: Record<string, unknown>;
  @IsOptional() @IsString() @MaxLength(255) changeReason?: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expectedRowVersion?: number;
}

export class ReviewDto {
  @IsIn(['accept', 'reject', 'request_revision', 'score']) action!: string;
  @IsOptional() @IsString() @MaxLength(5000) overallComment?: string;
  @IsOptional() @IsArray() fieldComments?: Array<Record<string, unknown>>;
  @IsOptional() @IsObject() scores?: Record<string, unknown>;
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  revisionFieldKeys?: string[];
  @IsOptional() @IsString() @MaxLength(5000) reason?: string;
}

export class CreateCommentDto {
  @IsOptional() @IsString() fieldKey?: string;
  @IsString() @Length(1, 5000) body!: string;
  @IsOptional() @IsIn(['internal', 'respondent']) visibility?: string;
}

export class CreateExportJobDto {
  @IsIn([
    'response',
    'all_responses',
    'comparison',
    'demand',
    'summary',
    'attachments',
  ])
  kind!: string;
  @IsOptional() @IsUUID() responseId?: string;
  @IsOptional() @IsObject() params?: Record<string, unknown>;
}

export class AnalyticsQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
  @IsOptional() @IsString() requestType?: string;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() departmentId?: string;
  @IsOptional() @IsString() supplierId?: string;
  @IsOptional() @IsString() itemId?: string;
  @IsOptional() @IsString() requestId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() groupBy?: string;
  // Directory lookups for supplier respondents may name the buyer tenant
  // of their assignment; the server validates this (never trusted blindly).
  @ApiPropertyOptional() @IsOptional() @IsUUID() tenantId?: string;
}

export class ListExportJobsQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsUUID() requestId?: string;
}

export class AiTemplateSuggestionDto {
  @IsString() @Length(1, 2000) prompt!: string;
  @IsOptional() @IsIn(TEMPLATE_TYPES) templateType?: string;
}

export class UpsertPrLineRequirementDto {
  @IsOptional() @IsUUID() templateId?: string;
  @IsUUID() templateVersionId!: string;
  @IsIn(['required', 'optional']) requirementLevel!: string;
  @IsOptional() @IsString() @MaxLength(5000) buyerInstructions?: string;
  @IsOptional() @IsObject() fieldOverrides?: Record<
    string,
    { required?: boolean }
  >;
  @IsOptional() @Type(() => Number) @IsInt() displayOrder?: number;
}

export class ApplyPrLineRequirementsDto {
  @IsArray()
  @IsUUID('all', { each: true })
  purchaseRequisitionLineIds!: string[];
  @IsUUID() templateVersionId!: string;
  @IsIn(['required', 'optional']) requirementLevel!: string;
  @IsOptional() @IsString() @MaxLength(5000) buyerInstructions?: string;
  @IsOptional() @IsObject() fieldOverrides?: Record<
    string,
    { required?: boolean }
  >;
}

export class CopyPrLineRequirementsDto {
  @IsUUID() fromPurchaseRequisitionLineId!: string;
  @IsArray()
  @IsUUID('all', { each: true })
  toPurchaseRequisitionLineIds!: string[];
}

export class SaveQuotationRequirementDraftDto {
  @IsObject() answers!: Record<string, unknown>;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expectedRowVersion?: number;
}

export class DocumentReviewDto {
  @IsIn(['not_reviewed', 'accepted', 'rejected', 'clarification_required'])
  status!: string;
}
