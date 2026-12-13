export const INFORMATION_FIELD_TYPES = [
  'short_text',
  'long_text',
  'rich_text',
  'number',
  'currency',
  'percentage',
  'single_choice',
  'multiple_choice',
  'dropdown',
  'checkbox',
  'yes_no',
  'date',
  'date_range',
  'file_upload',
  'image_upload',
  'rating',
  'item_selector',
  'supplier_selector',
  'user_selector',
  'department_selector',
  'organization_unit_selector',
  'cost_center_selector',
  'dynamic_table',
  'section_header',
  'instruction_text',
] as const;
export type InformationFieldType = (typeof INFORMATION_FIELD_TYPES)[number];

export const INFORMATION_CONDITION_OPERATORS = [
  'equals',
  'not_equals',
  'contains',
  'greater_than',
  'greater_than_or_equal',
  'less_than',
  'less_than_or_equal',
  'is_empty',
  'is_not_empty',
  'in',
  'not_in',
] as const;
export type InformationConditionOperator =
  (typeof INFORMATION_CONDITION_OPERATORS)[number];

export type InformationCondition = {
  fieldKey: string;
  operator: InformationConditionOperator;
  value?: unknown;
};
export type InformationConditionGroup = {
  logic?: 'AND' | 'OR';
  conditions: InformationCondition[];
};

export type InformationFieldOption = {
  value: string;
  label: string;
  score?: number;
};

export type InformationTableColumn = {
  key: string;
  label: string;
  type?:
    | 'short_text'
    | 'number'
    | 'currency'
    | 'date'
    | 'single_choice'
    | 'dropdown';
  required?: boolean;
  options?: InformationFieldOption[];
  placeholder?: string;
};

export type InformationFieldValidation = {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  allowedExtensions?: string[];
  maxFileSizeMb?: number;
  maxFiles?: number;
};

export type InformationFieldScoring = {
  mode?: 'auto' | 'manual' | 'none';
  maxPoints?: number;
  points?: number;
  correctValues?: unknown[];
};

export type InformationFormField = {
  key: string;
  label: string;
  type: InformationFieldType;
  description?: string;
  placeholder?: string;
  defaultValue?: unknown;
  required?: boolean;
  readonly?: boolean;
  sortOrder?: number;
  multiple?: boolean;
  options?: InformationFieldOption[];
  validation?: InformationFieldValidation;
  visibility?: InformationConditionGroup | null;
  requiredWhen?: InformationConditionGroup | null;
  scoring?: InformationFieldScoring;
  weight?: number;
  masterDataRef?:
    | 'item'
    | 'supplier'
    | 'user'
    | 'department'
    | 'org_unit'
    | 'cost_center'
    | null;
  semanticRole?: string | null;
  guideText?: string;
  guideAttachments?: Array<{
    storageKey: string;
    originalName: string;
    mimeType?: string;
    sizeBytes?: number;
  }>;
  columns?: InformationTableColumn[];
  minRows?: number;
  maxRows?: number;
};

export type InformationFormSection = {
  key: string;
  title: string;
  description?: string;
  sortOrder?: number;
  repeatable?: boolean;
  minRows?: number;
  maxRows?: number;
  visibility?: InformationConditionGroup | null;
  fields: InformationFormField[];
};

export type InformationFormSchema = {
  sections: InformationFormSection[];
  // fieldKey -> semantic role (itemId, quantity, expectedDate, ...)
  semanticMapping?: Record<string, string>;
  scoring?: { enabled?: boolean };
};

export type InformationAnswerError = { fieldKey: string; message: string };

export const INFORMATION_SEMANTIC_ROLES = [
  'itemId',
  'itemRef',
  'itemName',
  'itemCategory',
  'quantity',
  'uom',
  'currency',
  'expectedDate',
  'estimatedUnitPrice',
  'priority',
  'departmentId',
  'costCenterId',
  'supplierId',
  'supplierName',
] as const;
