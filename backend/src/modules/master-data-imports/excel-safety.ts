export function safeExcelValue(value: unknown) {
  if (typeof value === 'string' && /^[\s]*[-=+@]/.test(value))
    return `'${value}`;
  return value;
}
