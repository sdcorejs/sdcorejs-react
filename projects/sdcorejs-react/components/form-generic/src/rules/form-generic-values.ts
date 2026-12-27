// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/rules/form-generic-values), MIT.
import type { SdFormGenericCatalogItem } from '../models/form-generic-config.model.js';
import type {
  SdFormGenericFill,
  SdFormGenericParam,
  SdFormGenericValueRef,
} from '../models/form-generic-field.model.js';
import {
  SD_FORM_GENERIC_RESERVED_KEYS,
  sdSchemaFields,
  sdStableStringify,
} from '../models/form-generic-schema.js';
import type { SdFormGenericSchema } from '../models/form-generic-schema.model.js';

// Value ownership rules shared by the renderer — every helper returns a new object and never
// writes into the consumer's value, variables or schema.

type ValueRecord = Readonly<Record<string, unknown>>;

/** The value of a reference: another field, a variable or a constant. */
export const sdResolveValueRef = (
  ref: SdFormGenericValueRef,
  value: ValueRecord,
  variables: ValueRecord,
): unknown => {
  if (!ref || typeof ref !== 'object') return undefined;
  if ('field' in ref) return value[ref.field];
  if ('variable' in ref) return variables[ref.variable];
  return ref.value;
};

/** A list of parameters as a record `{ name: resolved value }`. */
export const sdResolveParams = (
  params: readonly SdFormGenericParam[] | null | undefined,
  value: ValueRecord,
  variables: ValueRecord,
): Record<string, unknown> => {
  const resolved: Record<string, unknown> = {};
  for (const param of params ?? [])
    if (param?.name && !SD_FORM_GENERIC_RESERVED_KEYS.has(param.name))
      resolved[param.name] = sdResolveValueRef(param.value, value, variables);
  return resolved;
};

/**
 * A new value with `defaultValue` for every key that is still `undefined`. `null` is a value the user cleared
 * and stays. Not in view mode (of the form or the field) and never for a password.
 */
export const sdApplyDefaults = (
  schema: SdFormGenericSchema,
  value: ValueRecord | null | undefined,
  options: { viewed: boolean },
): Record<string, unknown> => {
  const next: Record<string, unknown> = { ...(value ?? {}) };
  if (options.viewed) return next;
  for (const field of sdSchemaFields(schema)) {
    if (field.type === 'html' || !field.key || field.viewed || field.defaultValue === undefined) continue;
    // `next['__proto__'] = …` would replace the prototype of the value (see SD_FORM_GENERIC_RESERVED_KEYS).
    if (SD_FORM_GENERIC_RESERVED_KEYS.has(field.key)) continue;
    if (field.type === 'textfield' && field.subtype === 'password') continue;
    if (next[field.key] === undefined) next[field.key] = structuredClone(field.defaultValue);
  }
  return next;
};

/**
 * A patch that writes `item.data[from]` into each target field. `null` for no choice clears the targets.
 */
export const sdFillPatch = (
  fill: readonly SdFormGenericFill[] | null | undefined,
  item: SdFormGenericCatalogItem | null | undefined,
): Record<string, unknown> => {
  const patch: Record<string, unknown> = {};
  for (const target of fill ?? [])
    if (target?.field && !SD_FORM_GENERIC_RESERVED_KEYS.has(target.field))
      patch[target.field] = item ? (item.data?.[target.from] ?? null) : null;
  return patch;
};

/** The cache key of a catalog: its id and resolved parameters, whatever their order. */
export const sdCatalogKey = (catalogId: string, params: ValueRecord): string =>
  `${catalogId}|${sdStableStringify(params)}`;

/** The keys of the fields that have a value (no html fields and no unknown types). */
export const sdValueKeys = (schema: SdFormGenericSchema): string[] =>
  sdSchemaFields(schema)
    .filter((field) => field.type !== 'html' && !!field.key)
    .map((field) => field.key as string);
