import type {
  InformationConditionGroup,
  InformationFormField,
  InformationFormSchema,
  InformationFormSection,
} from "../types/information-survey";

/**
 * Client mirror of the backend Dynamic Form Engine
 * (backend/src/modules/information-survey/dynamic-form.engine.ts).
 * Used only for preview/UX ergonomics — the backend re-validates every
 * submission and is authoritative. Keep operators/semantics in sync.
 */

export function isEmptyValue(v: unknown): boolean {
  if (v === undefined || v === null || v === "") return true;
  if (Array.isArray(v))
    return v.length === 0 || v.every((x) => isEmptyValue(x));
  if (typeof v === "object") return Object.keys(v as object).length === 0;
  return false;
}

function toNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)))
    return Number(v);
  return null;
}

function selectorRaw(x: unknown): unknown {
  return x && typeof x === "object" && "id" in (x as object)
    ? (x as { id: unknown }).id
    : x;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const na = toNumber(a);
  const nb = toNumber(b);
  if (na !== null && nb !== null) return na === nb;
  return JSON.stringify(selectorRaw(a)) === JSON.stringify(selectorRaw(b));
}

export function evaluateConditionGroup(
  group: InformationConditionGroup | null | undefined,
  values: Record<string, unknown>,
): boolean {
  if (!group?.conditions?.length) return true;
  const results = group.conditions.map((c) => {
    const actual = values[c.fieldKey];
    switch (c.operator) {
      case "equals":
        return valuesEqual(actual, c.value);
      case "not_equals":
        return !valuesEqual(actual, c.value);
      case "contains": {
        if (Array.isArray(actual))
          return actual.some((x) => valuesEqual(x, c.value));
        return String(typeof actual === "string" ? actual : "").includes(
          typeof c.value === "string" ? c.value : "",
        );
      }
      case "greater_than": {
        const a = toNumber(actual);
        const b = toNumber(c.value);
        return a !== null && b !== null && a > b;
      }
      case "greater_than_or_equal": {
        const a = toNumber(actual);
        const b = toNumber(c.value);
        return a !== null && b !== null && a >= b;
      }
      case "less_than": {
        const a = toNumber(actual);
        const b = toNumber(c.value);
        return a !== null && b !== null && a < b;
      }
      case "less_than_or_equal": {
        const a = toNumber(actual);
        const b = toNumber(c.value);
        return a !== null && b !== null && a <= b;
      }
      case "is_empty":
        return isEmptyValue(actual);
      case "is_not_empty":
        return !isEmptyValue(actual);
      case "in":
        return (
          Array.isArray(c.value) && c.value.some((x) => valuesEqual(actual, x))
        );
      case "not_in":
        return !(
          Array.isArray(c.value) && c.value.some((x) => valuesEqual(actual, x))
        );
      default:
        return false;
    }
  });
  return group.logic === "OR" ? results.some(Boolean) : results.every(Boolean);
}

export function isSectionVisible(
  section: InformationFormSection,
  values: Record<string, unknown>,
): boolean {
  return evaluateConditionGroup(section.visibility, values);
}

export function isFieldVisible(
  field: InformationFormField,
  values: Record<string, unknown>,
): boolean {
  return evaluateConditionGroup(field.visibility, values);
}

export function isFieldRequired(
  field: InformationFormField,
  values: Record<string, unknown>,
): boolean {
  if (field.required) return true;
  if (!field.requiredWhen?.conditions?.length) return false;
  return evaluateConditionGroup(field.requiredWhen, values);
}

const NON_VALUE = new Set(["section_header", "instruction_text"]);
const FILE_TYPES = new Set(["file_upload", "image_upload"]);

export function flattenFields(schema: InformationFormSchema) {
  const out: Array<{
    section: InformationFormSection;
    field: InformationFormField;
  }> = [];
  for (const section of schema.sections ?? []) {
    for (const field of section.fields ?? []) out.push({ section, field });
  }
  return out;
}

/** Client-side required/type validation mirroring the backend engine. */
export function validateAnswersClient(
  schema: InformationFormSchema,
  answers: Record<string, unknown>,
  attachmentCounts: Record<string, number> = {},
): Record<string, string> {
  const errors: Record<string, string> = {};
  const present = (f: InformationFormField, v: unknown) =>
    !isEmptyValue(v) ||
    (FILE_TYPES.has(f.type) && (attachmentCounts[f.key] ?? 0) > 0);
  const checkValue = (f: InformationFormField, value: unknown) => {
    const key = f.key;
    if (FILE_TYPES.has(f.type)) {
      const count = Array.isArray(value)
        ? value.length
        : (attachmentCounts[key] ?? 0);
      if (
        f.validation?.maxFiles !== undefined &&
        count > f.validation.maxFiles
      ) {
        errors[key] =
          `"${f.label}" allows at most ${f.validation.maxFiles} file(s)`;
      }
      return;
    }
    if (f.type === "dynamic_table") {
      if (!Array.isArray(value)) {
        errors[key] = `"${f.label}" must be a table of rows`;
        return;
      }
      value.forEach((row, i) => {
        for (const col of f.columns ?? []) {
          const cell = (row as Record<string, unknown>)?.[col.key];
          if (col.required && isEmptyValue(cell)) {
            errors[key] =
              `"${f.label}" row ${i + 1}: "${col.label}" is required`;
            return;
          }
        }
      });
      return;
    }
    if (["number", "currency", "percentage", "rating"].includes(f.type)) {
      const n = toNumber(value);
      if (n === null) {
        errors[key] = `"${f.label}" must be a number`;
        return;
      }
      if (f.validation?.min !== undefined && n < f.validation.min)
        errors[key] = `"${f.label}" must be >= ${f.validation.min}`;
      if (f.validation?.max !== undefined && n > f.validation.max)
        errors[key] = `"${f.label}" must be <= ${f.validation.max}`;
      return;
    }
    if (f.type === "date_range") {
      const r = value as { from?: unknown; to?: unknown } | undefined;
      if (!r || isEmptyValue(r.from) || isEmptyValue(r.to))
        errors[key] = `"${f.label}" must include a start and end date`;
      else if (String(r.from) > String(r.to))
        errors[key] = `"${f.label}" start must be on or before end`;
      return;
    }
    if (
      ["single_choice", "dropdown"].includes(f.type) &&
      !f.multiple &&
      f.options?.length
    ) {
      const allowed = new Set(f.options.map((o) => o.value));
      if (!allowed.has(String(value)))
        errors[key] = `"${f.label}" contains an invalid choice`;
      return;
    }
    if (
      (f.type === "multiple_choice" || (f.type === "dropdown" && f.multiple)) &&
      f.options?.length
    ) {
      if (!Array.isArray(value)) {
        errors[key] = `"${f.label}" must be a list of choices`;
        return;
      }
      const allowed = new Set(f.options.map((o) => o.value));
      if (value.some((x) => !allowed.has(String(x))))
        errors[key] = `"${f.label}" contains an invalid choice`;
    }
  };
  for (const section of schema.sections ?? []) {
    if (!isSectionVisible(section, answers)) continue;
    if (section.repeatable) {
      const rows = (
        Array.isArray(answers[section.key])
          ? (answers[section.key] as Array<Record<string, unknown>>)
          : []
      ).filter((r) => r && Object.values(r).some((x) => !isEmptyValue(x)));
      if ((section.minRows ?? 0) > rows.length) {
        errors[section.key] =
          `Section "${section.title}" needs at least ${section.minRows} entr${section.minRows === 1 ? "y" : "ies"}`;
      }
      rows.forEach((row) => {
        const ctx = { ...answers, ...row };
        for (const f of section.fields) {
          if (NON_VALUE.has(f.type) || !isFieldVisible(f, ctx)) continue;
          if (isFieldRequired(f, ctx) && !present(f, row[f.key])) {
            errors[f.key] = `"${f.label}" is required`;
          } else if (!isEmptyValue(row[f.key])) {
            checkValue(f, row[f.key]);
          }
        }
      });
      continue;
    }
    for (const field of section.fields) {
      if (NON_VALUE.has(field.type) || !isFieldVisible(field, answers))
        continue;
      const value = answers[field.key];
      if (isFieldRequired(field, answers) && !present(field, value)) {
        errors[field.key] = `"${field.label}" is required`;
        continue;
      }
      if (present(field, value)) checkValue(field, value);
    }
  }
  return errors;
}

export function computeProgressClient(
  schema: InformationFormSchema,
  answers: Record<string, unknown>,
  attachmentCounts: Record<string, number> = {},
): number {
  let total = 0;
  let done = 0;
  const present = (f: InformationFormField, v: unknown) =>
    !isEmptyValue(v) ||
    (FILE_TYPES.has(f.type) && (attachmentCounts[f.key] ?? 0) > 0);
  for (const section of schema.sections ?? []) {
    if (!isSectionVisible(section, answers)) continue;
    if (section.repeatable) {
      const rows = (
        Array.isArray(answers[section.key])
          ? (answers[section.key] as Array<Record<string, unknown>>)
          : []
      ).filter((r) => r && Object.values(r).some((x) => !isEmptyValue(x)));
      if ((section.minRows ?? 0) > 0) {
        total += 1;
        if (rows.length >= (section.minRows ?? 0)) done += 1;
      }
      for (const f of section.fields) {
        if (NON_VALUE.has(f.type)) continue;
        const ctx = rows[0] ? { ...answers, ...rows[0] } : answers;
        if (!isFieldVisible(f, ctx) || !isFieldRequired(f, ctx)) continue;
        total += 1;
        if (rows.length && rows.every((r) => present(f, r[f.key]))) done += 1;
      }
      continue;
    }
    for (const field of section.fields) {
      if (
        NON_VALUE.has(field.type) ||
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

export function formatAnswerValueClient(value: unknown): string {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number" || typeof value === "string")
    return String(value);
  if (Array.isArray(value))
    return value.map((v) => formatAnswerValueClient(v)).join(", ") || "—";
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    if (typeof o.label === "string") return o.label;
    if (typeof o.originalName === "string") return o.originalName;
    if ("from" in o || "to" in o)
      return `${String(o.from ?? "")} ~ ${String(o.to ?? "")}`;
    const parts = Object.values(o)
      .map((v) => formatAnswerValueClient(v))
      .filter((x) => x !== "—");
    return parts.length ? parts.join(" | ") : "—";
  }
  return String(value);
}
