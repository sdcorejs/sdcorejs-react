// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/components/value-box/mapping-summary), MIT.
import type {
  SdFormGenericFill,
  SdFormGenericParam,
  SdFormGenericValueRef,
} from '../../models/form-generic-field.model.js';
import { sdIsField, sdIsGroup } from '../../models/form-generic-schema.js';
import type {
  SdFormGenericPageElement,
  SdFormGenericVariable,
} from '../../models/form-generic-schema.model.js';

/** One line `name = value` of a box: a parameter of a catalog, html content or upload, or a fill. */
export interface MappingRow {
  readonly name: string;
  readonly value: string;
}

/** The label of every key: fields, also those in groups, then variables. */
export const referenceLabels = (
  elements: readonly SdFormGenericPageElement[] | undefined,
  variables: readonly SdFormGenericVariable[] | undefined,
): ReadonlyMap<string, string> => {
  const labels = new Map<string, string>();
  for (const element of elements ?? []) {
    const fields = sdIsGroup(element) ? (element.elements ?? []) : [element];
    for (const field of fields)
      if (sdIsField(field) && field.key) labels.set(field.key, field.label || field.key);
  }
  for (const variable of variables ?? []) {
    if (variable?.key && !labels.has(variable.key)) labels.set(variable.key, variable.label || variable.key);
  }
  return labels;
};

/** A value reference in words: the label of a field, of a variable with its prefix, or the constant. */
export const valueRefText = (
  ref: SdFormGenericValueRef | undefined,
  labels: ReadonlyMap<string, string>,
  variablePrefix = '',
): string => {
  if (!ref) return '';
  if ('field' in ref) return labels.get(ref.field) ?? ref.field;
  if ('variable' in ref) return `${variablePrefix}${labels.get(ref.variable) ?? ref.variable}`;
  return `${ref.value ?? ''}`;
};

/** The lines of a list of parameters, in their order. */
export const paramRows = (
  params: readonly SdFormGenericParam[] | null | undefined,
  labels: ReadonlyMap<string, string>,
  nameOf: (name: string) => string = (name) => name,
  variablePrefix = '',
): MappingRow[] =>
  (params ?? [])
    .filter((param) => !!param?.name)
    .map((param) => ({ name: nameOf(param.name), value: valueRefText(param.value, labels, variablePrefix) }));

/** The lines of `fill`: `target field = property of the catalog item`. */
export const fillRows = (
  fill: readonly SdFormGenericFill[] | null | undefined,
  labels: ReadonlyMap<string, string>,
  fromLabel: (from: string) => string = (from) => from,
): MappingRow[] =>
  (fill ?? [])
    .filter((item) => !!item?.field && !!item.from)
    .map((item) => ({ name: labels.get(item.field) ?? item.field, value: fromLabel(item.from) }));

/** All of it, for a tooltip. */
export const mappingText = (rows: readonly MappingRow[]): string =>
  rows.map((row) => `${row.name} = ${row.value}`).join('\n');
