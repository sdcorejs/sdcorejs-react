/** Tests form emptiness without dropping zero, whitespace or false. */
export function sdIsEmpty(value: unknown): boolean {
  return (
    value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)
  );
}
/** Formats non-sensitive QA attributes. Invalid dates throw. Cyclic values yield an empty attribute. */
export function sdSerializeDataValue(value: unknown): string {
  if (value == null) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== 'object') return String(value);
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return '';
  }
}
