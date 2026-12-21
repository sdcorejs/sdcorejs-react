// Adapted from SDCoreJS Angular v19 at 085d4788d (components/query-builder/src/query-builder.model.ts), MIT.
import { FilterUtilities } from '@sdcorejs/utils/fns';
import type { DateRelative, Filter, Operator } from '@sdcorejs/utils/models';

/** Field kinds the builder understands. The kind picks the operators and the value editor. */
export type SdQueryBuilderFieldType = 'string' | 'number' | 'boolean' | 'date' | 'datetime' | 'values';

/** One choice of a `values` field. */
export interface SdQueryBuilderFieldOption {
  /** Stored in the filter. */
  value: string | number | boolean;
  /** Shown in the list and in view mode. */
  display: string;
}

/** One field the builder can filter. */
export interface SdQueryBuilderField {
  /** Dot path, written to `Filter.field`. */
  key: string;
  /** Shown in the field list and in view mode. */
  label: string;
  type: SdQueryBuilderFieldType;
  /** Icon name before the label. Falls back to the icon of the type. */
  icon?: string;
  /** Replaces the operators of the type. */
  operators?: Operator[];
  /** Operator of a new condition. Falls back to the default of the type. */
  defaultOperator?: Operator;
  /** Choices of a `values` field. */
  values?: SdQueryBuilderFieldOption[];
  /** @defaultValue i18n `core.component.query-builder.boolean.true` */
  trueLabel?: string;
  /** @defaultValue i18n `core.component.query-builder.boolean.false` */
  falseLabel?: string;
  /** Lower bound of number editors. */
  min?: number | string;
  /** Upper bound of number editors. */
  max?: number | string;
  /** Fields compare only with fields of the same group. */
  compareGroup?: string;
  /** `false` keeps the field out of field-to-field comparison. */
  allowFieldCompare?: boolean;
}

export interface SdQueryBuilderOption {
  /** Prefix of `data-autoid` on inner controls. @defaultValue 'qb' */
  autoId?: string;
  fields: SdQueryBuilderField[];
  /** `'view'` shows the query as read-only text. @defaultValue 'edit' */
  mode?: 'edit' | 'view';
  /** `'value-or-field'` lets a condition compare with another field. @defaultValue 'value-only' */
  comparisonMode?: SdQbComparisonMode;
  disabled?: boolean;
  /** The query: an AND / OR group, a single filter, or `null`. Takes precedence over `filters`. */
  value?: Filter | null;
  /** The conditions of the root group. */
  filters?: Filter[];
  /** Connector of `filters`. @defaultValue 'AND' */
  rootLogic?: 'AND' | 'OR';
  /** The complete conditions as one filter; `null` when none is complete. */
  onValueChange?: (value: Filter | null) => void;
  /** The children of the root group. */
  onFiltersChange?: (filters: Filter[]) => void;
  onRootLogicChange?: (logic: 'AND' | 'OR') => void;
}

/** Whether a condition can compare with another field. */
export type SdQbComparisonMode = 'value-only' | 'value-or-field';
/** What the right-hand side of one condition is. */
export type SdQbValueSource = 'literal' | 'field';

export type SdQbNode = SdQbGroup | SdQbRule;
/** A group of nodes joined by AND / OR. */
export interface SdQbGroup {
  id: string;
  kind: 'group';
  logic: 'AND' | 'OR';
  children: SdQbNode[];
}
/** One `field operator value` condition. */
export interface SdQbRule {
  id: string;
  kind: 'rule';
  field?: string;
  operator?: Operator;
  /** One value, `{ from, to }` for BETWEEN, an array for IN / NOT_IN, `'TODAY'` or a relative date. */
  value?: unknown;
  valueSource?: SdQbValueSource;
  /** The other field when `valueSource` is `'field'`. */
  compareField?: string;
}

export const sdIsQbGroup = (node: SdQbNode): node is SdQbGroup => node.kind === 'group';

/** One piece of the view-mode text, tagged for highlighting. */
export type SdQbTokenKind = 'field' | 'op' | 'value' | 'logic' | 'paren' | 'plain';
export interface SdQbToken {
  text: string;
  kind: SdQbTokenKind;
}

export const SD_QB_OPERATORS_BY_TYPE: Readonly<Record<SdQueryBuilderFieldType, Operator[]>> = {
  string: ['CONTAIN', 'NOT_CONTAIN', 'EQUAL', 'NOT_EQUAL', 'START_WITH', 'END_WITH', 'NULL', 'NOT_NULL'],
  number: [
    'EQUAL',
    'NOT_EQUAL',
    'GREATER_THAN',
    'GREATER_OR_EQUAL',
    'LESS_THAN',
    'LESS_OR_EQUAL',
    'BETWEEN',
    'NULL',
    'NOT_NULL',
  ],
  boolean: ['EQUAL', 'NOT_EQUAL'],
  date: ['EQUAL', 'NOT_EQUAL', 'GREATER_THAN', 'LESS_THAN', 'BETWEEN', 'NULL', 'NOT_NULL'],
  datetime: ['EQUAL', 'NOT_EQUAL', 'GREATER_THAN', 'LESS_THAN', 'BETWEEN', 'NULL', 'NOT_NULL'],
  values: ['IN', 'NOT_IN', 'EQUAL', 'NOT_EQUAL', 'NULL', 'NOT_NULL'],
};
export const SD_QB_DEFAULT_OPERATOR_BY_TYPE: Readonly<Record<SdQueryBuilderFieldType, Operator>> = {
  string: 'CONTAIN',
  number: 'EQUAL',
  boolean: 'EQUAL',
  date: 'BETWEEN',
  datetime: 'BETWEEN',
  values: 'IN',
};
export const SD_QB_NO_DATA_OPERATORS: readonly Operator[] = ['NULL', 'NOT_NULL'];
export const SD_QB_MULTI_OPERATORS: readonly Operator[] = ['IN', 'NOT_IN'];

export function sdQbAllowedOperators(field: SdQueryBuilderField | undefined): Operator[] {
  if (!field) return [];
  if (field.operators?.length) return field.operators;
  return SD_QB_OPERATORS_BY_TYPE[field.type] ?? [];
}
export function sdQbDefaultOperator(field: SdQueryBuilderField | undefined): Operator | undefined {
  if (!field) return undefined;
  const allowed = sdQbAllowedOperators(field);
  if (field.defaultOperator && allowed.includes(field.defaultOperator)) return field.defaultOperator;
  const byType = SD_QB_DEFAULT_OPERATOR_BY_TYPE[field.type];
  return allowed.includes(byType) ? byType : allowed[0];
}
export const sdQbIsNoDataOperator = (op: Operator | undefined): boolean =>
  !!op && SD_QB_NO_DATA_OPERATORS.includes(op);
export const sdQbIsMultiOperator = (op: Operator | undefined): boolean =>
  !!op && SD_QB_MULTI_OPERATORS.includes(op);
/** One right-hand operand, so a field reference fits. */
export const sdQbSupportsFieldCompareOperator = (op: Operator | undefined): boolean =>
  !!op && !sdQbIsNoDataOperator(op) && !sdQbIsMultiOperator(op) && op !== 'BETWEEN';

/** Material names of the types, mapped to Lucide by `glyph()`. */
export const SD_QB_TYPE_ICON: Readonly<Record<SdQueryBuilderFieldType, string>> = {
  string: 'text_fields',
  number: 'tag',
  boolean: 'toggle_on',
  date: 'event',
  datetime: 'schedule',
  values: 'format_list_bulleted',
};
export const sdQbFieldIcon = (field: SdQueryBuilderField | undefined): string =>
  field ? (field.icon ?? SD_QB_TYPE_ICON[field.type] ?? 'tune') : 'tune';

let qbSeq = 0;
/** Next node id. A counter keeps ids stable in tests and on the server. */
export const sdQbId = (prefix = 'qb'): string => `${prefix}-${++qbSeq}`;
export const sdQbNewRule = (
  field?: string,
  operator?: Operator,
  value?: unknown,
  valueSource?: SdQbValueSource,
  compareField?: string,
): SdQbRule => ({ id: sdQbId('r'), kind: 'rule', field, operator, value, valueSource, compareField });
export const sdQbNewGroup = (logic: 'AND' | 'OR' = 'AND', children: SdQbNode[] = []): SdQbGroup => ({
  id: sdQbId('g'),
  kind: 'group',
  logic,
  children,
});

/** Relative dates reuse `DateRelative` of `@sdcorejs/utils`; the builder offers day, week and month. */
export type SdQbRelativeUnit = DateRelative['unit'];
export type SdQbRelativeDirection = DateRelative['direction'];
/** The value of the "today" date mode, emitted with `dataType: 'date-today'`. */
export const SD_QB_TODAY = 'TODAY';
export type SdQbToday = typeof SD_QB_TODAY;
export type SdQbDateMode = 'absolute' | 'now' | 'relative';
export const sdQbIsRelativeDate = (value: unknown): value is DateRelative =>
  FilterUtilities.isDateRelative(value);
export const sdQbIsToday = (value: unknown): value is SdQbToday => value === SD_QB_TODAY;
export const sdQbDefaultRelative = (): DateRelative => ({ amount: 1, direction: 'previous', unit: 'day' });

/** Option tables hold i18n keys; labels are translated when read, so they follow the language. */
export interface SdQbDateModeOption {
  value: SdQbDateMode;
  labelKey: string;
  icon: string;
}
export const SD_QB_DATE_MODES: readonly SdQbDateModeOption[] = [
  { value: 'absolute', labelKey: 'core.component.query-builder.date-mode.absolute', icon: 'event' },
  { value: 'now', labelKey: 'core.component.query-builder.date-mode.now', icon: 'today' },
  { value: 'relative', labelKey: 'core.component.query-builder.date-mode.relative', icon: 'history' },
];
export interface SdQbValueSourceOption {
  value: SdQbValueSource;
  labelKey: string;
  icon: string;
}
export const SD_QB_VALUE_SOURCE_OPTIONS: readonly SdQbValueSourceOption[] = [
  { value: 'literal', labelKey: 'core.component.query-builder.value-source.literal', icon: 'edit_note' },
  { value: 'field', labelKey: 'core.component.query-builder.value-source.field', icon: 'view_column' },
];
/** A unit and direction as one token, `'unit:direction'`. */
export interface SdQbRelativeUnitOption {
  value: string;
  labelKey: string;
}
export const SD_QB_RELATIVE_UNIT_OPTIONS: readonly SdQbRelativeUnitOption[] = [
  { value: 'day:previous', labelKey: 'core.component.query-builder.relative.day-previous' },
  { value: 'day:next', labelKey: 'core.component.query-builder.relative.day-next' },
  { value: 'week:previous', labelKey: 'core.component.query-builder.relative.week-previous' },
  { value: 'week:next', labelKey: 'core.component.query-builder.relative.week-next' },
  { value: 'month:previous', labelKey: 'core.component.query-builder.relative.month-previous' },
  { value: 'month:next', labelKey: 'core.component.query-builder.relative.month-next' },
];
export const sdQbRelativeLabelKey = (unit: SdQbRelativeUnit, direction: SdQbRelativeDirection): string =>
  `core.component.query-builder.relative.${unit}-${direction}`;
