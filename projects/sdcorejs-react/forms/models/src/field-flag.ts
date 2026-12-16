export type FieldFlag = boolean | '' | 'true' | 'false' | null;

/** Bare boolean attributes enable the option. An omitted prop keeps its declared default. */
export function fieldFlag(value: FieldFlag | undefined, fallback = false) {
  return value === undefined ? fallback : value != null && value !== false && value !== 'false';
}
