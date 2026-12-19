import {
  INFORMATION_CONDITION_OPERATORS,
  INFORMATION_FIELD_TYPES,
  type InformationAnswerError,
  type InformationConditionGroup,
  type InformationFormField,
  type InformationFormSchema,
  type InformationFormSection,
} from './information-survey.types';

/**
 * Pure dynamic-form logic shared by template validation, response
 * validation, progress, scoring and analytics. No eval: conditions are
 * evaluated against the fixed operator set below. The frontend mirrors
 * this file (DynamicFormRenderer) for preview/UX, but the backend copy is
 * authoritative — frontend output is never trusted.
 *
 * Hidden-field rule: a field hidden by conditional visibility is treated
 * as not applicable. Its value is dropped from the cleaned answers, it is
 * never required, and it is excluded from progress and scoring. This is
 * applied identically at draft-save and submit so no stale hidden values
 * leak into analytics.
 */

const FIELD_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_]*$/;
const NON_VALUE_TYPES = new Set(['section_header', 'instruction_text']);
const FILE_TYPES = new Set(['file_upload', 'image_upload']);

export function isEmptyValue(v: unknown): boolean {
  if (v === undefined || v === null || v === '') return true;
  if (Array.isArray(v))
    return v.length === 0 || v.every((x) => isEmptyValue(x));
  if (typeof v === 'object') return Object.keys(v).length === 0;
  return false;
}

function toNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))
    return Number(v);
  return null;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const na = toNumber(a);
  const nb = toNumber(b);
  if (na !== null && nb !== null) return na === nb;
  // Selector values normalize to their id for comparison.
  const av = (x: unknown): unknown =>
    x && typeof x === 'object' && 'id' in x ? x.id : x;
  return JSON.stringify(av(a)) === JSON.stringify(av(b));
}

export function evaluateConditionGroup(
  group: InformationConditionGroup | null | undefined,
  values: Record<string, unknown>,
): boolean {
  if (!group?.conditions?.length) return true;
  const results = group.conditions.map((c) => {
    const actual = values[c.fieldKey];
    switch (c.operator) {
      case 'equals':
        return valuesEqual(actual, c.value);
      case 'not_equals':
        return !valuesEqual(actual, c.value);
      case 'contains': {
        if (Array.isArray(actual))
          return actual.some((x) => valuesEqual(x, c.value));
        return (typeof actual === 'string' ? actual : '').includes(
          typeof c.value === 'string' ? c.value : '',
        );
      }
      case 'greater_than': {
        const a = toNumber(actual);
        const b = toNumber(c.value);
        return a !== null && b !== null && a > b;
      }
      case 'greater_than_or_equal': {
        const a = toNumber(actual);
        const b = toNumber(c.value);
        return a !== null && b !== null && a >= b;
      }
      case 'less_than': {
        const a = toNumber(actual);
        const b = toNumber(c.value);
        return a !== null && b !== null && a < b;
      }
      case 'less_than_or_equal': {
        const a = toNumber(actual);
        const b = toNumber(c.value);
        return a !== null && b !== null && a <= b;
      }
      case 'is_empty':
        return isEmptyValue(actual);
      case 'is_not_empty':
        return !isEmptyValue(actual);
      case 'in':
        return (
          Array.isArray(c.value) && c.value.some((x) => valuesEqual(actual, x))
        );
      case 'not_in':
        return !(
          Array.isArray(c.value) && c.value.some((x) => valuesEqual(actual, x))
        );
      default:
        return false;
    }
  });
  return group.logic === 'OR' ? results.some(Boolean) : results.every(Boolean);
}

export function sortSchema(
  schema: InformationFormSchema,
): InformationFormSchema {
  const sections = [...(schema.sections ?? [])]
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((s, i) => ({
      ...s,
      sortOrder: i,
      fields: [...(s.fields ?? [])]
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((f, j) => ({ ...f, sortOrder: j })),
    }));
  return { ...schema, sections };
}

export type FlatField = {
  section: InformationFormSection;
  field: InformationFormField;
};

export function flattenFields(schema: InformationFormSchema): FlatField[] {
  const out: FlatField[] = [];
  for (const section of schema.sections ?? []) {
    for (const field of section.fields ?? []) out.push({ section, field });
  }
  return out;
}

function conditionRefs(group?: InformationConditionGroup | null): string[] {
  return group?.conditions?.map((c) => c.fieldKey) ?? [];
}

/** Validates a draft/publishable schema. Returns human-readable problems. */
export function validateSchema(schema: InformationFormSchema): string[] {
  const errors: string[] = [];
  if (
    !schema ||
    !Array.isArray(schema.sections) ||
    schema.sections.length === 0
  ) {
    return ['Template schema must contain at least one section'];
  }
  const fieldKeys = new Map<string, string>();
  const sectionKeys = new Set<string>();
  let fieldCount = 0;
  for (const section of schema.sections) {
    if (!section.key || !FIELD_KEY_RE.test(section.key)) {
      errors.push(`Invalid section key "${section.key ?? ''}"`);
    }
    if (sectionKeys.has(section.key))
      errors.push(`Duplicate section key "${section.key}"`);
    sectionKeys.add(section.key);
    for (const c of section.visibility?.conditions ?? []) {
      if (!INFORMATION_CONDITION_OPERATORS.includes(c.operator)) {
        errors.push(`Section ${section.key}: unknown operator "${c.operator}"`);
      }
    }
    for (const field of section.fields ?? []) {
      fieldCount += 1;
      if (!field.key || !FIELD_KEY_RE.test(field.key)) {
        errors.push(
          `Invalid field key "${field.key ?? ''}" in section ${section.key}`,
        );
        continue;
      }
      if (fieldKeys.has(field.key)) {
        errors.push(
          `Duplicate field key "${field.key}" (keys must be unique in a template version)`,
        );
      }
      fieldKeys.set(field.key, section.key);
      if (!field.label?.trim())
        errors.push(`Field "${field.key}" is missing a label`);
      if (!INFORMATION_FIELD_TYPES.includes(field.type)) {
        errors.push(`Field "${field.key}" has unknown type "${field.type}"`);
      }
      for (const group of [field.visibility, field.requiredWhen]) {
        for (const c of group?.conditions ?? []) {
          if (!INFORMATION_CONDITION_OPERATORS.includes(c.operator)) {
            errors.push(
              `Field "${field.key}": unknown operator "${c.operator}"`,
            );
          }
          if (c.fieldKey === field.key) {
            errors.push(`Field "${field.key}" cannot depend on itself`);
          }
        }
      }
      if (field.validation?.pattern) {
        try {
          new RegExp(field.validation.pattern);
        } catch {
          errors.push(`Field "${field.key}" has an invalid validation pattern`);
        }
      }
      if (
        field.guideText !== undefined &&
        typeof field.guideText !== 'string'
      ) {
        errors.push(`Field "${field.key}" guideText must be text`);
      }
      if (
        field.guideText !== undefined &&
        typeof field.guideText === 'string' &&
        field.guideText.length > 2000
      ) {
        errors.push(
          `Field "${field.key}" guideText must be at most 2000 characters`,
        );
      }
      if (field.guideAttachments !== undefined) {
        if (!Array.isArray(field.guideAttachments)) {
          errors.push(`Field "${field.key}" guideAttachments must be a list`);
        } else {
          for (const g of field.guideAttachments) {
            const item = g as Record<string, unknown>;
            if (
              typeof item?.storageKey !== 'string' ||
              !item.storageKey.startsWith('information-requests/') ||
              item.storageKey.includes('..') ||
              typeof item?.originalName !== 'string' ||
              !item.originalName
            ) {
              errors.push(
                `Field "${field.key}" has an invalid guide attachment — upload it through the attachment upload first`,
              );
              break;
            }
          }
        }
      }
      if (field.type === 'dynamic_table') {
        if (!field.columns?.length)
          errors.push(
            `Dynamic table "${field.key}" must define at least one column`,
          );
        else {
          const colKeys = new Set<string>();
          for (const col of field.columns) {
            if (!col.key || !FIELD_KEY_RE.test(col.key))
              errors.push(
                `Dynamic table "${field.key}" has an invalid column key`,
              );
            if (colKeys.has(col.key))
              errors.push(
                `Dynamic table "${field.key}" duplicates column "${col.key}"`,
              );
            colKeys.add(col.key);
          }
        }
      }
      if (
        ['single_choice', 'multiple_choice', 'dropdown'].includes(field.type) &&
        field.options
      ) {
        const seen = new Set<string>();
        for (const o of field.options) {
          if (!o.value)
            errors.push(`Field "${field.key}" has an option without a value`);
          if (seen.has(o.value))
            errors.push(`Field "${field.key}" duplicates option "${o.value}"`);
          seen.add(o.value);
        }
      }
    }
  }
  if (fieldCount === 0)
    errors.push('Template schema must contain at least one field');

  // Circular-dependency check over visibility/requiredWhen references.
  const graph = new Map<string, string[]>();
  for (const { field } of flattenFields(schema)) {
    graph.set(field.key, [
      ...new Set([
        ...conditionRefs(field.visibility),
        ...conditionRefs(field.requiredWhen),
      ]),
    ]);
  }
  for (const section of schema.sections) {
    for (const ref of conditionRefs(section.visibility)) {
      if (!fieldKeys.has(ref))
        errors.push(
          `Section "${section.key}" depends on unknown field "${ref}"`,
        );
    }
  }
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (key: string, path: string[]): void => {
    if (state.get(key) === 'done') return;
    if (state.get(key) === 'visiting') {
      errors.push(
        `Circular conditional dependency: ${[...path, key].join(' -> ')}`,
      );
      return;
    }
    state.set(key, 'visiting');
    for (const ref of graph.get(key) ?? []) {
      if (!fieldKeys.has(ref)) {
        errors.push(`Field "${key}" depends on unknown field "${ref}"`);
        continue;
      }
      visit(ref, [...path, key]);
    }
    state.set(key, 'done');
  };
  for (const key of graph.keys()) visit(key, []);
  return [...new Set(errors)];
}

export function isSectionVisible(
  section: InformationFormSection,
  values: Record<string, unknown>,
): boolean {
  return evaluateConditionGroup(section.visibility, values);
}

export function isFieldVisible(
  f: InformationFormField,
  values: Record<string, unknown>,
): boolean {
  return evaluateConditionGroup(f.visibility, values);
}

export function isFieldRequired(
  f: InformationFormField,
  values: Record<string, unknown>,
): boolean {
  if (f.required) return true;
  if (!f.requiredWhen?.conditions?.length) return false;
  return evaluateConditionGroup(f.requiredWhen, values);
}

/** Flat lookup context: top-level answers plus a repeatable row when given. */
function rowContext(
  answers: Record<string, unknown>,
  row?: Record<string, unknown>,
): Record<string, unknown> {
  return row ? { ...answers, ...row } : answers;
}

/**
 * Returns a copy of answers with hidden values dropped and unknown keys
 * removed. Repeatable sections are cleaned per row; fully-empty rows are
 * dropped (a submitted row count is then the meaningful count).
 */
export function cleanAnswers(
  schema: InformationFormSchema,
  answers: Record<string, unknown>,
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const section of schema.sections ?? []) {
    if (!isSectionVisible(section, answers)) continue;
    if (section.repeatable) {
      const rows = Array.isArray(answers[section.key])
        ? (answers[section.key] as unknown[])
        : [];
      const cleanedRows = rows
        .map((r) =>
          r && typeof r === 'object' ? (r as Record<string, unknown>) : {},
        )
        .map((row) => {
          const ctx = rowContext(answers, row);
          const out: Record<string, unknown> = {};
          for (const f of section.fields) {
            if (NON_VALUE_TYPES.has(f.type) || !isFieldVisible(f, ctx))
              continue;
            if (f.key in row && !isEmptyValue(row[f.key]))
              out[f.key] = row[f.key];
          }
          return out;
        })
        .filter((r) => Object.keys(r).length > 0);
      if (cleanedRows.length) cleaned[section.key] = cleanedRows;
      continue;
    }
    for (const field of section.fields) {
      if (NON_VALUE_TYPES.has(field.type) || !isFieldVisible(field, answers))
        continue;
      if (field.key in answers && !isEmptyValue(answers[field.key])) {
        cleaned[field.key] = answers[field.key];
      }
    }
  }
  return cleaned;
}

function validateValue(
  field: InformationFormField,
  value: unknown,
  errors: InformationAnswerError[],
  attachmentCount: number,
): void {
  const key = field.key;
  const v = field.validation;
  const type = field.type;
  if (FILE_TYPES.has(type)) {
    const count = Array.isArray(value) ? value.length : attachmentCount;
    if (v?.maxFiles !== undefined && count > v.maxFiles) {
      errors.push({
        fieldKey: key,
        message: `"${field.label}" allows at most ${v.maxFiles} file(s)`,
      });
    }
    return;
  }
  if (type === 'dynamic_table') {
    if (!Array.isArray(value)) {
      errors.push({
        fieldKey: key,
        message: `"${field.label}" must be a table of rows`,
      });
      return;
    }
    if (field.minRows !== undefined && value.length < field.minRows)
      errors.push({
        fieldKey: key,
        message: `"${field.label}" needs at least ${field.minRows} row(s)`,
      });
    if (field.maxRows !== undefined && value.length > field.maxRows)
      errors.push({
        fieldKey: key,
        message: `"${field.label}" allows at most ${field.maxRows} row(s)`,
      });
    value.forEach((row, i) => {
      if (!row || typeof row !== 'object') {
        errors.push({
          fieldKey: key,
          message: `"${field.label}" row ${i + 1} is invalid`,
        });
        return;
      }
      for (const col of field.columns ?? []) {
        const cell = (row as Record<string, unknown>)[col.key];
        if (col.required && isEmptyValue(cell)) {
          errors.push({
            fieldKey: key,
            message: `"${field.label}" row ${i + 1}: "${col.label}" is required`,
          });
        }
      }
    });
    return;
  }
  if (
    [
      'item_selector',
      'supplier_selector',
      'user_selector',
      'department_selector',
      'organization_unit_selector',
      'cost_center_selector',
    ].includes(type)
  ) {
    const ok = (x: unknown) =>
      typeof x === 'string' ||
      (x !== null &&
        typeof x === 'object' &&
        typeof (x as { id?: unknown }).id === 'string');
    if (field.multiple) {
      if (!Array.isArray(value) || !value.every(ok))
        errors.push({
          fieldKey: key,
          message: `"${field.label}" must be a list of selections`,
        });
    } else if (!ok(value)) {
      errors.push({
        fieldKey: key,
        message: `"${field.label}" must reference a ${field.masterDataRef ?? 'master-data'} record`,
      });
    }
    return;
  }
  if (['number', 'currency', 'percentage', 'rating'].includes(type)) {
    const n = toNumber(value);
    if (n === null) {
      errors.push({
        fieldKey: key,
        message: `"${field.label}" must be a number`,
      });
      return;
    }
    if (v?.min !== undefined && n < v.min)
      errors.push({
        fieldKey: key,
        message: `"${field.label}" must be >= ${v.min}`,
      });
    if (v?.max !== undefined && n > v.max)
      errors.push({
        fieldKey: key,
        message: `"${field.label}" must be <= ${v.max}`,
      });
    return;
  }
  if (type === 'date_range') {
    const r = value as { from?: unknown; to?: unknown } | undefined;
    if (
      !r ||
      typeof r !== 'object' ||
      isEmptyValue(r.from) ||
      isEmptyValue(r.to)
    ) {
      errors.push({
        fieldKey: key,
        message: `"${field.label}" must include a start and end date`,
      });
    } else if (String(r.from) > String(r.to)) {
      errors.push({
        fieldKey: key,
        message: `"${field.label}" start date must be on or before end date`,
      });
    }
    return;
  }
  if (type === 'yes_no' || type === 'checkbox') {
    if (typeof value !== 'boolean')
      errors.push({
        fieldKey: key,
        message: `"${field.label}" must be yes/no`,
      });
    return;
  }
  if (type === 'multiple_choice' || (type === 'dropdown' && field.multiple)) {
    if (!Array.isArray(value)) {
      errors.push({
        fieldKey: key,
        message: `"${field.label}" must be a list of choices`,
      });
      return;
    }
    const allowed = new Set((field.options ?? []).map((o) => o.value));
    if (allowed.size && value.some((x) => !allowed.has(String(x)))) {
      errors.push({
        fieldKey: key,
        message: `"${field.label}" contains an invalid choice`,
      });
    }
    return;
  }
  if (type === 'single_choice' || type === 'dropdown') {
    const allowed = new Set((field.options ?? []).map((o) => o.value));
    if (allowed.size && !allowed.has(String(value))) {
      errors.push({
        fieldKey: key,
        message: `"${field.label}" contains an invalid choice`,
      });
    }
    return;
  }
  // Text-like fallthrough (short/long/rich text, date).
  const text = String(value);
  if (v?.minLength !== undefined && text.length < v.minLength)
    errors.push({
      fieldKey: key,
      message: `"${field.label}" must be at least ${v.minLength} characters`,
    });
  if (v?.maxLength !== undefined && text.length > v.maxLength)
    errors.push({
      fieldKey: key,
      message: `"${field.label}" must be at most ${v.maxLength} characters`,
    });
  if (v?.pattern) {
    try {
      if (!new RegExp(v.pattern).test(text))
        errors.push({
          fieldKey: key,
          message: `"${field.label}" has an invalid format`,
        });
    } catch {
      /* schema validated earlier */
    }
  }
}

export type ValidateAnswersOptions = {
  partial?: boolean;
  /** file fieldKey -> uploaded attachment count for the working response */
  attachmentCounts?: Map<string, number>;
};

export function validateAnswers(
  schema: InformationFormSchema,
  answers: Record<string, unknown>,
  opts: ValidateAnswersOptions = {},
): InformationAnswerError[] {
  const errors: InformationAnswerError[] = [];
  const cleanedPresent = (
    f: InformationFormField,
    ctx: Record<string, unknown>,
    value: unknown,
  ) =>
    !isEmptyValue(value) ||
    (FILE_TYPES.has(f.type) && (opts.attachmentCounts?.get(f.key) ?? 0) > 0);
  for (const section of schema.sections ?? []) {
    if (!isSectionVisible(section, answers)) continue;
    if (section.repeatable) {
      const rows = Array.isArray(answers[section.key])
        ? (answers[section.key] as Array<Record<string, unknown>>)
        : [];
      const meaningful = rows.filter(
        (r) =>
          r &&
          typeof r === 'object' &&
          Object.values(r).some((x) => !isEmptyValue(x)),
      );
      if (!opts.partial) {
        const min = section.minRows ?? 0;
        if (meaningful.length < min) {
          errors.push({
            fieldKey: section.key,
            message: `Section "${section.title}" needs at least ${min} entr${min === 1 ? 'y' : 'ies'}`,
          });
        }
        if (
          section.maxRows !== undefined &&
          meaningful.length > section.maxRows
        ) {
          errors.push({
            fieldKey: section.key,
            message: `Section "${section.title}" allows at most ${section.maxRows} entries`,
          });
        }
      }
      meaningful.forEach((row, idx) => {
        const ctx = rowContext(answers, row);
        for (const f of section.fields) {
          if (NON_VALUE_TYPES.has(f.type) || !isFieldVisible(f, ctx)) continue;
          const value = row[f.key];
          if (
            !opts.partial &&
            isFieldRequired(f, ctx) &&
            !cleanedPresent(f, ctx, value)
          ) {
            errors.push({
              fieldKey: f.key,
              message: `"${f.label}" is required (section entry ${idx + 1})`,
            });
            continue;
          }
          if (!isEmptyValue(value)) validateValue(f, value, errors, 0);
        }
      });
      continue;
    }
    for (const field of section.fields) {
      if (NON_VALUE_TYPES.has(field.type) || !isFieldVisible(field, answers))
        continue;
      const value = answers[field.key];
      const present = cleanedPresent(field, answers, value);
      if (!opts.partial && isFieldRequired(field, answers) && !present) {
        errors.push({
          fieldKey: field.key,
          message: `"${field.label}" is required`,
        });
        continue;
      }
      if (present || (FILE_TYPES.has(field.type) && !isEmptyValue(value))) {
        validateValue(
          field,
          value,
          errors,
          opts.attachmentCounts?.get(field.key) ?? 0,
        );
      }
    }
  }
  return errors;
}

/** Completion over currently-required visible fields (0..100). */
export function computeProgress(
  schema: InformationFormSchema,
  answers: Record<string, unknown>,
  attachmentCounts?: Map<string, number>,
): number {
  let total = 0;
  let done = 0;
  const present = (f: InformationFormField, value: unknown) =>
    !isEmptyValue(value) ||
    (FILE_TYPES.has(f.type) && (attachmentCounts?.get(f.key) ?? 0) > 0);
  for (const section of schema.sections ?? []) {
    if (!isSectionVisible(section, answers)) continue;
    if (section.repeatable) {
      const rows = (
        Array.isArray(answers[section.key])
          ? (answers[section.key] as Array<Record<string, unknown>>)
          : []
      ).filter((r) => r && Object.values(r).some((x) => !isEmptyValue(x)));
      const min = Math.max(section.minRows ?? 0, 0);
      if (min > 0) {
        total += 1;
        if (rows.length >= min) done += 1;
      }
      for (const f of section.fields) {
        if (NON_VALUE_TYPES.has(f.type)) continue;
        // Required-ness per row is evaluated in the first meaningful row context.
        const ctx = rows[0] ? rowContext(answers, rows[0]) : answers;
        if (!isFieldVisible(f, ctx) || !isFieldRequired(f, ctx)) continue;
        total += 1;
        if (rows.length > 0 && rows.every((r) => present(f, r[f.key])))
          done += 1;
      }
      continue;
    }
    for (const field of section.fields) {
      if (
        NON_VALUE_TYPES.has(field.type) ||
        !isFieldVisible(field, answers) ||
        !isFieldRequired(field, answers)
      )
        continue;
      total += 1;
      if (present(field, answers[field.key])) done += 1;
    }
  }
  return total === 0 ? 100 : Math.round((done / total) * 100);
}

export type AutoScoreResult = {
  fieldScores: Record<string, { score: number; maxScore: number }>;
  totalScore: number;
  maxScore: number;
};

/**
 * Automatic scoring. Hidden fields are excluded from maxScore (not
 * applicable). A visible scored field left unanswered earns 0 but stays
 * in maxScore so totals stay comparable across responses when the same
 * template version is used. Manual scoring is recorded separately by
 * reviewers and merged in the review step.
 */
export function computeAutoScores(
  schema: InformationFormSchema,
  answers: Record<string, unknown>,
): AutoScoreResult {
  const fieldScores: Record<string, { score: number; maxScore: number }> = {};
  let total = 0;
  let maxTotal = 0;
  const scoreField = (
    f: InformationFormField,
    value: unknown,
    ctx: Record<string, unknown>,
  ) => {
    const scoring = f.scoring;
    if (!scoring || scoring.mode !== 'auto' || NON_VALUE_TYPES.has(f.type))
      return;
    if (!isFieldVisible(f, ctx)) return;
    let earned = 0;
    let maxScore = scoring.maxPoints ?? scoring.points ?? f.weight ?? 0;
    const correct = scoring.correctValues;
    if (Array.isArray(correct) && correct.length) {
      maxScore = scoring.points ?? scoring.maxPoints ?? f.weight ?? 1;
      const hit = Array.isArray(value)
        ? correct.some((c) => value.some((x) => valuesEqual(x, c)))
        : correct.some((c) => valuesEqual(value, c));
      if (hit && !isEmptyValue(value)) earned = maxScore;
    } else if ((f.options ?? []).some((o) => typeof o.score === 'number')) {
      const byValue = new Map(
        (f.options ?? []).map((o) => [o.value, o.score ?? 0]),
      );
      const values = Array.isArray(value) ? value : [value];
      earned = values.reduce(
        (sum, x) => sum + (byValue.get(String(x)) ?? 0),
        0,
      );
      maxScore =
        Math.max(...(f.options ?? []).map((o) => o.score ?? 0), 0) *
        (Array.isArray(value) && f.type === 'multiple_choice' ? 1 : 1);
      if (f.type === 'multiple_choice') {
        maxScore = (f.options ?? []).reduce(
          (s, o) => s + Math.max(o.score ?? 0, 0),
          0,
        );
      }
    } else if (f.type === 'rating' && maxScore > 0) {
      const ratingMax = f.validation?.max ?? 5;
      const n = toNumber(value);
      earned =
        n !== null && ratingMax > 0
          ? Math.min(maxScore, (n / ratingMax) * maxScore)
          : 0;
    }
    if (maxScore <= 0) return;
    const prev = fieldScores[f.key];
    fieldScores[f.key] = prev
      ? { score: prev.score + earned, maxScore: prev.maxScore + maxScore }
      : { score: earned, maxScore };
    total += earned;
    maxTotal += maxScore;
  };
  for (const section of schema.sections ?? []) {
    if (!isSectionVisible(section, answers)) continue;
    if (section.repeatable) {
      const rows = Array.isArray(answers[section.key])
        ? (answers[section.key] as Array<Record<string, unknown>>)
        : [];
      for (const row of rows) scoreFieldRow(section, row, answers, scoreField);
      continue;
    }
    for (const f of section.fields) scoreField(f, answers[f.key], answers);
  }
  return {
    fieldScores,
    totalScore: Math.round(total * 10000) / 10000,
    maxScore: maxTotal,
  };
}

function scoreFieldRow(
  section: InformationFormSection,
  row: Record<string, unknown>,
  answers: Record<string, unknown>,
  scoreField: (
    f: InformationFormField,
    v: unknown,
    ctx: Record<string, unknown>,
  ) => void,
): void {
  const ctx = rowContext(answers, row);
  for (const f of section.fields) scoreField(f, row[f.key], ctx);
}

/** Resolve demand-semantic value: mapping (fieldKey->role) wins over field.semanticRole. */
export function semanticFieldKey(
  schema: InformationFormSchema,
  role: string,
): string | null {
  const mapping = schema.semanticMapping ?? {};
  const fromMapping = Object.entries(mapping).find(([, r]) => r === role)?.[0];
  if (fromMapping) return fromMapping;
  const fromField = flattenFields(schema).find(
    ({ field }) => field.semanticRole === role,
  );
  return fromField?.field.key ?? null;
}

export function semanticValue(
  schema: InformationFormSchema,
  answers: Record<string, unknown>,
  role: string,
): unknown {
  const key = semanticFieldKey(schema, role);
  if (!key) return undefined;
  const flat = flattenFields(schema).find(({ field }) => field.key === key);
  if (flat?.section.repeatable) {
    const rows = answers[flat.section.key];
    return Array.isArray(rows)
      ? rows.map((r) => (r as Record<string, unknown>)?.[key])
      : undefined;
  }
  return answers[key];
}

export function defaultAnswers(
  schema: InformationFormSchema,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const { section, field } of flattenFields(schema)) {
    if (NON_VALUE_TYPES.has(field.type) || field.defaultValue === undefined)
      continue;
    if (section.repeatable) {
      const rows = Array.isArray(out[section.key])
        ? (out[section.key] as Array<Record<string, unknown>>)
        : [];
      if (!rows[0]) rows[0] = {};
      rows[0][field.key] = field.defaultValue;
      out[section.key] = rows;
    } else {
      out[field.key] = field.defaultValue;
    }
  }
  return out;
}
