// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/rules/form-generic-filter), MIT.
import { FilterUtilities } from '@sdcorejs/utils/fns';
import type { Filter, FilterFieldType } from '@sdcorejs/utils/models';
import type { SdFormGenericRules } from '../models/form-generic-field.model.js';
import { sdSchemaFields } from '../models/form-generic-schema.js';
import type { SdFormGenericSchema } from '../models/form-generic-schema.model.js';

// The ONE evaluator for every rule and form-level Filter validation. It wraps
// FilterUtilities.evaluate of @sdcorejs/utils 1.1.4 and compensates, in this single place, for the
// gaps measured against the operators sd-query-builder produces (see the spec):
// - a form control uses '' / [] for "no value", but NULL/NOT_NULL only treat null/undefined as empty;
// - IN / NOT_IN on a multiple value (array) must mean "any selected item is in the list", and EQUAL /
//   NOT_EQUAL on it "one selected item equals" / "none equals";
// - a checkbox without a value is unticked (false);
// - an empty AND/OR group means "no condition": skipped inside a group, and a rule or validation that is
//   only an empty group does not apply (FilterUtilities returns false for an empty OR).

/** The value of the form with its variables. Filters are checked against it. */
export type SdFormGenericScope = Readonly<Record<string, unknown>>;

/** The type of each key, for a right comparison (dates as ISO text, numbers…). */
export type SdFormGenericFieldTypes = Readonly<Record<string, FilterFieldType>>;

export interface SdFormGenericElementState {
  visible: boolean;
  disabled: boolean;
  required: boolean;
}

/** Anything with fixed flags and rules: a field, a group or a page. */
export interface SdFormGenericRuleTarget {
  hidden?: boolean;
  disabled?: boolean;
  validation?: { required?: boolean };
  rules?: SdFormGenericRules;
}

const FIELD_TYPES: Readonly<Record<string, FilterFieldType>> = {
  number: 'number',
  datetime: 'date',
  checkbox: 'boolean',
};

const isEmptyValue = (value: unknown): boolean =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);

const isNode = (value: unknown): value is Filter =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** A filter without a condition: absent, or an AND/OR whose branches are all empty. */
export const sdIsEmptyFilter = (filter: Filter | null | undefined): boolean => {
  if (!isNode(filter)) return true;
  if (filter.operator !== 'AND' && filter.operator !== 'OR') return false;
  return (Array.isArray(filter.data) ? filter.data : []).every((child) => sdIsEmptyFilter(child));
};

/** `{ ...value, ...variables }`. Variables share one set of keys with the fields. */
export const sdFormScope = (
  value?: Readonly<Record<string, unknown>> | null,
  variables?: Readonly<Record<string, unknown>> | null,
): SdFormGenericScope => ({
  ...(value ?? {}),
  ...(variables ?? {}),
});

/** The comparison types by field (datetime → date, number → number, checkbox → boolean). */
export const sdFilterFieldTypes = (
  schema: SdFormGenericSchema | null | undefined,
): Record<string, FilterFieldType> => {
  const types: Record<string, FilterFieldType> = {};
  for (const field of sdSchemaFields(schema)) {
    const type = FIELD_TYPES[field.type];
    if (type && field.key) types[field.key] = type;
  }
  return types;
};

const evaluate = (
  filter: Filter,
  entity: Record<string, unknown>,
  fieldTypes: SdFormGenericFieldTypes | undefined,
  timeZone: string | undefined,
): boolean => {
  if (filter.operator === 'AND' || filter.operator === 'OR') {
    // Null children (hand-edited JSON) and empty sub-groups carry no condition — skipped, else an
    // empty group would make an OR always true.
    const children = (Array.isArray(filter.data) ? filter.data : []).filter(
      (child) => isNode(child) && !sdIsEmptyFilter(child),
    );
    if (!children.length) return true;
    return filter.operator === 'AND'
      ? children.every((child) => evaluate(child, entity, fieldTypes, timeZone))
      : children.some((child) => evaluate(child, entity, fieldTypes, timeZone));
  }
  // A leaf without a field can never match; FilterUtilities would read it as a group and throw.
  const field = (filter as { field?: unknown }).field;
  if (typeof field !== 'string') return false;
  // `timeZone` is passed only when one is configured, so the local options stay exactly as before.
  const options =
    fieldTypes || timeZone
      ? { ...(fieldTypes ? { fieldTypes: { ...fieldTypes } } : {}), ...(timeZone ? { timeZone } : {}) }
      : undefined;
  if ((filter.operator === 'IN' || filter.operator === 'NOT_IN') && Array.isArray(entity[field])) {
    const selected = entity[field] as unknown[];
    const list = Array.isArray(filter.data) ? (filter.data as unknown[]) : [filter.data];
    const hit = selected.some((item) => list.includes(item));
    return filter.operator === 'IN' ? hit : !hit;
  }
  // EQUAL / NOT_EQUAL on a multiple value (select multiple, chips) mean "one of the selected items
  // equals" / "none equals" — an array never equals a single value, so the rule would never match.
  if (
    (filter.operator === 'EQUAL' || filter.operator === 'NOT_EQUAL') &&
    Array.isArray(entity[field]) &&
    !Array.isArray(filter.data)
  ) {
    const equal = { ...filter, operator: 'EQUAL' } as Filter;
    const hit = (entity[field] as unknown[]).some((item) =>
      FilterUtilities.evaluate(equal, { ...entity, [field]: item }, options),
    );
    return filter.operator === 'EQUAL' ? hit : !hit;
  }
  return FilterUtilities.evaluate(filter, entity, options);
};

/**
 * Check a filter against the scope without changing it. `timeZone` (IANA, only when the core configuration has
 * one) places today, relative dates and dates without a zone.
 */
export const sdEvaluateFilter = (
  filter: Filter,
  scope: SdFormGenericScope,
  fieldTypes?: SdFormGenericFieldTypes,
  timeZone?: string,
): boolean => {
  if (!isNode(filter)) return false;
  // No prototype — a `__proto__` key in the value becomes a plain property instead of a new prototype.
  const entity: Record<string, unknown> = Object.create(null);
  for (const [key, value] of Object.entries(scope)) entity[key] = isEmptyValue(value) ? null : value;
  // A checkbox nobody touched has no value yet, but on screen it is unticked — `EQUAL false` must match.
  for (const [key, type] of Object.entries(fieldTypes ?? {}))
    if (type === 'boolean' && entity[key] == null) entity[key] = false;
  return evaluate(filter, entity, fieldTypes, timeZone);
};

/**
 * Shown, disabled and required: shown when (`visible` is absent or true), (`hidden` is absent or false) and the
 * fixed `hidden` is off. `disabled` and `required` are the fixed flag or the rule.
 */
export const sdElementState = (
  target: SdFormGenericRuleTarget,
  scope: SdFormGenericScope,
  fieldTypes?: SdFormGenericFieldTypes,
  timeZone?: string,
): SdFormGenericElementState => {
  const rules = target.rules;
  // An empty group (no condition) is the same as no rule — never "always hidden / required".
  const present = (filter: Filter | undefined): filter is Filter => !sdIsEmptyFilter(filter);
  const matches = (filter: Filter | undefined) =>
    present(filter) && sdEvaluateFilter(filter, scope, fieldTypes, timeZone);
  const visible =
    !target.hidden && (!present(rules?.visible) || matches(rules?.visible)) && !matches(rules?.hidden);
  return {
    visible,
    disabled: !!target.disabled || matches(rules?.disabled),
    required: !!target.validation?.required || matches(rules?.required),
  };
};

/** How the renderer shows elements that are not fields. */
export interface SdFormGenericDisplayPolicy {
  viewed: boolean;
  /** `keys`: the only fields to show. `null` means no limit. */
  keys: ReadonlySet<string> | null;
}

/**
 * Whether a static element or button shows: `keys` is not set (it lists fields only), the form is not in view
 * mode (except static elements and buttons with `showWhenViewed`), and the rules allow it. `state.disabled`
 * still applies in view mode.
 */
export const sdNonFieldVisible = (
  element: { type: string; showWhenViewed?: boolean },
  state: SdFormGenericElementState,
  policy: SdFormGenericDisplayPolicy,
): boolean =>
  policy.keys === null &&
  (!policy.viewed || element.type !== 'button' || element.showWhenViewed === true) &&
  state.visible;
