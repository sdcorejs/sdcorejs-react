// Adapted from SDCoreJS Angular v19 at 085d4788d (components/query-builder/src/query-builder.serializer.ts), MIT.
import type { DateRelative, Filter, Operator } from '@sdcorejs/utils/models';
import {
  SD_QB_MULTI_OPERATORS,
  SD_QB_NO_DATA_OPERATORS,
  SD_QB_TODAY,
  sdIsQbGroup,
  sdQbIsRelativeDate,
  sdQbIsToday,
  sdQbNewGroup,
  sdQbNewRule,
  sdQbRelativeLabelKey,
  sdQbSupportsFieldCompareOperator,
  type SdQbGroup,
  type SdQbNode,
  type SdQbRule,
  type SdQbToday,
  type SdQbToken,
  type SdQueryBuilderField,
} from './query-builder.model.js';

/** Translates an i18n key. Without one the view text shows the keys, so a missing translation shows. */
export type SdQbTranslate = (key: string, params?: Record<string, string | number>) => string;
const IDENTITY: SdQbTranslate = (key) => key;

type Loose = { field?: unknown; operator?: unknown; data?: unknown; dataType?: unknown };
type AndOr = { operator: 'AND' | 'OR'; data: Filter[] };

const SYMBOL: Partial<Record<Operator, string>> = {
  EQUAL: '=',
  NOT_EQUAL: '!=',
  GREATER_THAN: '>',
  LESS_THAN: '<',
  GREATER_OR_EQUAL: '>=',
  LESS_OR_EQUAL: '<=',
};
const LIKE_OPERATORS: readonly Operator[] = [
  'CONTAIN',
  'NOT_CONTAIN',
  'START_WITH',
  'NOT_START_WITH',
  'END_WITH',
  'NOT_END_WITH',
];

const isAndOr = (filter: unknown): filter is AndOr => {
  const value = filter as Loose | null;
  return !!value && (value.operator === 'AND' || value.operator === 'OR') && Array.isArray(value.data);
};
const isEmpty = (value: unknown) => value === null || value === undefined || value === '';
const make = (value: Loose) => value as unknown as Filter;

function ruleToFilter(rule: SdQbRule): Filter | null {
  if (!rule.field || !rule.operator) return null;
  const { field, operator } = rule;
  if (SD_QB_NO_DATA_OPERATORS.includes(operator)) return make({ field, operator });
  if (rule.valueSource === 'field') {
    if (!sdQbSupportsFieldCompareOperator(operator) || isEmpty(rule.compareField)) return null;
    return make({ field, operator, dataType: 'field', data: rule.compareField });
  }
  const value = rule.value;
  if (operator === 'BETWEEN') {
    const range = value as { from?: unknown; to?: unknown } | null;
    if (!range || typeof range !== 'object' || isEmpty(range.from) || isEmpty(range.to)) return null;
    return make({ field, operator, data: { from: range.from, to: range.to } });
  }
  if (SD_QB_MULTI_OPERATORS.includes(operator)) {
    const list = Array.isArray(value) ? value : isEmpty(value) ? [] : [value];
    return list.length ? make({ field, operator, data: list }) : null;
  }
  if (sdQbIsToday(value)) return make({ field, operator, dataType: 'date-today', data: SD_QB_TODAY });
  if (sdQbIsRelativeDate(value)) {
    // Only a complete offset is emitted; an incomplete one drops the condition.
    if (value.unit && value.direction && typeof value.amount === 'number' && value.amount >= 1)
      return make({
        field,
        operator,
        dataType: 'date-relative',
        data: { amount: value.amount, direction: value.direction, unit: value.unit },
      });
    return null;
  }
  // Another plain object is an incomplete shape, for example part of an offset.
  if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date))
    return null;
  if (isEmpty(value)) return null;
  return make({ field, operator, data: value });
}

function nodeToFilter(node: SdQbNode): Filter | null {
  if (!sdIsQbGroup(node)) return ruleToFilter(node);
  const data = node.children.map(nodeToFilter).filter((filter): filter is Filter => filter !== null);
  return data.length ? make({ operator: node.logic, data }) : null;
}

/**
 * The tree as one `Filter` (an AND / OR group). Incomplete conditions and empty groups are dropped, so the result
 * is always valid; `null` when no condition is complete.
 */
export const treeToFilter = (group: SdQbGroup): Filter | null => nodeToFilter(group);

/** A payload from before `dataType` (`{ rel: 'now' | 'offset' }`), or `undefined`. */
function readLegacyRelative(data: unknown): SdQbToday | DateRelative | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const value = data as { rel?: unknown; unit?: unknown; direction?: unknown; amount?: unknown };
  if (value.rel === 'now') return SD_QB_TODAY;
  if (value.rel === 'offset' && value.unit && value.direction && typeof value.amount === 'number')
    return { amount: value.amount, direction: value.direction, unit: value.unit } as DateRelative;
  return undefined;
}

function ruleFromFilter(filter: Loose): SdQbRule {
  const field = filter.field as string;
  const operator = filter.operator as Operator;
  if (SD_QB_NO_DATA_OPERATORS.includes(operator)) return sdQbNewRule(field, operator);
  if (filter.dataType === 'field')
    return sdQbNewRule(field, operator, undefined, 'field', filter.data as string);
  if (filter.dataType === 'date-today') return sdQbNewRule(field, operator, SD_QB_TODAY);
  if (filter.dataType === 'date-relative') return sdQbNewRule(field, operator, filter.data);
  const legacy = readLegacyRelative(filter.data);
  return sdQbNewRule(field, operator, legacy !== undefined ? legacy : filter.data);
}
const nodeFromFilter = (filter: Filter): SdQbNode =>
  isAndOr(filter)
    ? sdQbNewGroup(filter.operator, filter.data.map(nodeFromFilter))
    : ruleFromFilter(filter as Loose);

/** The editable tree of a `Filter`. A single filter gets an AND root; `null` gives an empty one. */
export function filterToTree(filter: Filter | null | undefined): SdQbGroup {
  if (!filter) return sdQbNewGroup('AND', []);
  if (isAndOr(filter)) return sdQbNewGroup(filter.operator, filter.data.map(nodeFromFilter));
  return sdQbNewGroup('AND', [ruleFromFilter(filter as Loose)]);
}

const escape = (text: string) => text.replace(/'/g, "''");

function formatRelative(value: DateRelative, t: SdQbTranslate): string {
  // The catalog orders the amount and the phrase: '3 days ago', '3 ngày trước'.
  return t('core.component.query-builder.relative.format', {
    amount: value.amount,
    phrase: t(sdQbRelativeLabelKey(value.unit, value.direction)),
  });
}

function formatScalar(field: SdQueryBuilderField | undefined, raw: unknown, t: SdQbTranslate): string {
  if (sdQbIsToday(raw)) return t('core.component.query-builder.date-mode.now');
  if (sdQbIsRelativeDate(raw)) return formatRelative(raw, t);
  if (raw === null || raw === undefined) return '';
  if (field?.type === 'boolean')
    return raw
      ? (field.trueLabel ?? t('core.component.query-builder.boolean.true'))
      : (field.falseLabel ?? t('core.component.query-builder.boolean.false'));
  if (field?.type === 'values') {
    const option = field.values?.find((item) => item.value === raw);
    return `'${escape(option ? option.display : String(raw))}'`;
  }
  if (field?.type === 'number' || typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
  const text = raw instanceof Date ? raw.toISOString() : String(raw);
  return `'${escape(text)}'`;
}

function likePattern(operator: Operator, raw: string): string {
  const text = escape(raw);
  if (operator === 'CONTAIN' || operator === 'NOT_CONTAIN') return `'%${text}%'`;
  if (operator === 'START_WITH' || operator === 'NOT_START_WITH') return `'${text}%'`;
  return `'%${text}'`;
}
const operatorToken = (operator: Operator): string =>
  LIKE_OPERATORS.includes(operator)
    ? operator.startsWith('NOT_')
      ? 'not like'
      : 'like'
    : (SYMBOL[operator] ?? operator);

function ruleTokens(filter: Loose, fields: readonly SdQueryBuilderField[], t: SdQbTranslate): SdQbToken[] {
  const field = fields.find((item) => item.key === filter.field);
  const out: SdQbToken[] = [{ kind: 'field', text: field?.label ?? String(filter.field) }];
  const space = () => out.push({ kind: 'plain', text: ' ' });
  const operator = filter.operator as Operator;
  if (SD_QB_NO_DATA_OPERATORS.includes(operator)) {
    space();
    out.push({ kind: 'op', text: operator === 'NULL' ? 'is null' : 'is not null' });
    return out;
  }
  if (operator === 'BETWEEN') {
    const range = (filter.data ?? {}) as { from?: unknown; to?: unknown };
    space();
    out.push({ kind: 'op', text: 'between' });
    space();
    out.push({ kind: 'value', text: formatScalar(field, range.from, t) });
    out.push({ kind: 'plain', text: ' and ' });
    out.push({ kind: 'value', text: formatScalar(field, range.to, t) });
    return out;
  }
  if (SD_QB_MULTI_OPERATORS.includes(operator)) {
    const list: unknown[] = Array.isArray(filter.data) ? filter.data : [];
    space();
    out.push({ kind: 'op', text: operator === 'IN' ? 'in' : 'not in' });
    space();
    out.push({ kind: 'value', text: `(${list.map((item) => formatScalar(field, item, t)).join(', ')})` });
    return out;
  }
  space();
  out.push({ kind: 'op', text: operatorToken(operator) });
  space();
  if (filter.dataType === 'field') {
    const other = fields.find((item) => item.key === filter.data);
    out.push({ kind: 'field', text: other?.label ?? String(filter.data) });
  } else if (LIKE_OPERATORS.includes(operator)) {
    out.push({ kind: 'value', text: likePattern(operator, String(filter.data ?? '')) });
  } else {
    out.push({ kind: 'value', text: formatScalar(field, filter.data, t) });
  }
  return out;
}

function tokensFor(filter: Filter, fields: readonly SdQueryBuilderField[], t: SdQbTranslate): SdQbToken[] {
  if (!isAndOr(filter)) return ruleTokens(filter as Loose, fields, t);
  const out: SdQbToken[] = [];
  filter.data.forEach((child, index) => {
    if (index > 0) out.push({ kind: 'logic', text: ` ${filter.operator.toLowerCase()} ` });
    const tokens = tokensFor(child, fields, t);
    // A nested group of more than one condition gets parentheses.
    if (isAndOr(child) && child.data.length > 1)
      out.push({ kind: 'paren', text: '(' }, ...tokens, { kind: 'paren', text: ')' });
    else out.push(...tokens);
  });
  return out;
}

/**
 * A `Filter` as SQL-like tokens for view mode: field labels, `= != like between is null …`, lowercase `and` / `or`,
 * and parentheses around nested groups. Tokens, not a string, so each piece can be highlighted.
 */
export function filterToTokens(
  filter: Filter | null | undefined,
  fields: readonly SdQueryBuilderField[],
  translate: SdQbTranslate = IDENTITY,
): SdQbToken[] {
  return filter ? tokensFor(filter, fields, translate) : [];
}
