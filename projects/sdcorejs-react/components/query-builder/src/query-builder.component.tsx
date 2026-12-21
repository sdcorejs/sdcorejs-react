// Adapted from SDCoreJS Angular v19 at 085d4788d (components/query-builder/src/query-builder.component.ts,
// query-builder.component.html), MIT.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DateRelative, Filter, Operator } from '@sdcorejs/utils/models';
import { useSdI18n, type I18nKey } from '../../../i18n/index.js';
import { SdDate } from '../../../forms/date/index.js';
import { SdDatetime } from '../../../forms/datetime/index.js';
import { SdInput } from '../../../forms/input/index.js';
import { SdInputNumber } from '../../../forms/input-number/index.js';
import { SdSegmented } from '../../../forms/segmented/index.js';
import { SdSelect } from '../../../forms/select/index.js';
import { SdButton, SdButtonItem } from '../../button/index.js';
import { glyph } from '../../icon/src/glyph.js';
import { SdOperator } from '../../operator/index.js';
import {
  SD_QB_DATE_MODES,
  SD_QB_RELATIVE_UNIT_OPTIONS,
  SD_QB_TODAY,
  SD_QB_VALUE_SOURCE_OPTIONS,
  sdIsQbGroup,
  sdQbAllowedOperators,
  sdQbDefaultOperator,
  sdQbDefaultRelative,
  sdQbFieldIcon,
  sdQbIsMultiOperator,
  sdQbIsNoDataOperator,
  sdQbIsRelativeDate,
  sdQbIsToday,
  sdQbNewGroup,
  sdQbNewRule,
  sdQbSupportsFieldCompareOperator,
  type SdQbDateMode,
  type SdQbGroup,
  type SdQbNode,
  type SdQbRule,
  type SdQbValueSource,
  type SdQueryBuilderField,
  type SdQueryBuilderFieldOption,
  type SdQueryBuilderOption,
} from './query-builder.model.js';
import { filterToTokens, filterToTree, treeToFilter } from './query-builder.serializer.js';

export interface SdQueryBuilderProps {
  option: SdQueryBuilderOption;
}

type Logic = SdQbGroup['logic'];
const LOGIC_ITEMS = [
  { value: 'AND' as const, label: 'AND' },
  { value: 'OR' as const, label: 'OR' },
];
const NO_FIELDS: SdQueryBuilderField[] = [];

const isAndOr = (filter: unknown): filter is { operator: Logic; data: Filter[] } => {
  const value = filter as { operator?: unknown; data?: unknown } | null;
  return !!value && (value.operator === 'AND' || value.operator === 'OR') && Array.isArray(value.data);
};
const keyOf = (filter: Filter | null | undefined) => JSON.stringify(filter ?? null);

/** `option.value` wins; else `filters` joined by `rootLogic`. */
function incomingOf(option: SdQueryBuilderOption, logic: Logic): Filter | null {
  if (option.value) return option.value;
  if (option.filters?.length)
    return { operator: option.rootLogic ?? logic, data: option.filters } as unknown as Filter;
  return null;
}

/** A copy of `group` with the node `id` replaced by `change(node)`; `null` removes it. */
function replaceNode(group: SdQbGroup, id: string, change: (node: SdQbNode) => SdQbNode | null): SdQbGroup {
  if (group.id === id) return change(group) as SdQbGroup;
  let changed = false;
  const children: SdQbNode[] = [];
  for (const child of group.children) {
    if (child.id === id) {
      changed = true;
      const next = change(child);
      if (next) children.push(next);
    } else if (sdIsQbGroup(child)) {
      const next = replaceNode(child, id, change);
      if (next !== child) changed = true;
      children.push(next);
    } else children.push(child);
  }
  return changed ? { ...group, children } : group;
}

const defaultValueFor = (operator: Operator | undefined): unknown =>
  sdQbIsMultiOperator(operator) ? [] : operator === 'BETWEEN' ? { from: null, to: null } : null;

/** The value reshaped for a new operator: an array, a range, or nothing. */
function reshapeValue(operator: Operator | undefined, current: unknown): unknown {
  if (sdQbIsNoDataOperator(operator)) return null;
  if (sdQbIsMultiOperator(operator))
    return Array.isArray(current) ? current : current == null ? [] : [current];
  if (operator === 'BETWEEN')
    return current && typeof current === 'object' && !Array.isArray(current) && !sdQbIsRelativeDate(current)
      ? current
      : { from: null, to: null };
  if (sdQbIsToday(current) || sdQbIsRelativeDate(current)) return current;
  return Array.isArray(current) || (current && typeof current === 'object') ? null : current;
}

const literal = (rule: SdQbRule): SdQbRule => ({ ...rule, valueSource: 'literal', compareField: undefined });

/**
 * Builds nested AND / OR groups of `field operator value` conditions. Emits the conditions as one SD `Filter`
 * (`onValueChange`) and as the children of the root group (`onFiltersChange`). `mode: 'view'` shows them as
 * read-only SQL-like text.
 */
export function SdQueryBuilder({ option }: SdQueryBuilderProps) {
  const { t } = useSdI18n();
  // The option tables and the serializer hold keys as plain strings.
  const tr = (key: string, params?: Record<string, string | number>) => t(key as I18nKey, params);
  const host = useRef<HTMLDivElement>(null);
  const fields = option.fields ?? NO_FIELDS;
  const disabled = !!option.disabled;
  const comparison = option.comparisonMode ?? 'value-only';
  const autoIdFor = (suffix: string) => `${option.autoId ?? 'qb'}-${suffix}`;

  // The tree keeps ids for React keys. A new `value` / `filters` replaces it, unless it is what the builder emitted.
  const [state, setState] = useState(() => {
    const incoming = incomingOf(option, 'AND');
    return {
      tree: filterToTree(incoming),
      source: keyOf(incoming),
      emitted: undefined as string | undefined,
    };
  });
  const incoming = incomingOf(option, state.tree.logic);
  const source = keyOf(incoming);
  let tree = state.tree;
  if (source !== state.source) {
    tree = source === state.emitted ? state.tree : filterToTree(incoming);
    setState({ tree, source, emitted: state.emitted });
  }

  const fieldByKey = useMemo(() => new Map(fields.map((field) => [field.key, field])), [fields]);
  const compareFieldsByKey = useMemo(() => {
    const map = new Map<string, SdQueryBuilderField[]>();
    for (const left of fields) {
      map.set(
        left.key,
        left.allowFieldCompare === false
          ? NO_FIELDS
          : fields.filter(
              (right) =>
                right.key !== left.key &&
                right.allowFieldCompare !== false &&
                right.type === left.type &&
                ((left.compareGroup ?? right.compareGroup) === undefined ||
                  left.compareGroup === right.compareGroup),
            ),
      );
    }
    return map;
  }, [fields]);

  const focusAfter = useRef<string | null>(null);
  useEffect(() => {
    const selector = focusAfter.current;
    if (!selector) return;
    focusAfter.current = null;
    host.current?.querySelector<HTMLButtonElement>(selector)?.focus();
  });

  function commit(next: SdQbGroup) {
    const filter = treeToFilter(next);
    const filters = isAndOr(filter) ? filter.data : filter ? [filter] : [];
    setState({ tree: next, source, emitted: keyOf(filter) });
    option.onValueChange?.(filter);
    option.onFiltersChange?.(filters);
    option.onRootLogicChange?.(next.logic);
  }
  function update(id: string, change: (node: SdQbNode) => SdQbNode | null) {
    if (disabled) return;
    commit(replaceNode(tree, id, change));
  }
  const updateRule = (rule: SdQbRule, change: (rule: SdQbRule) => SdQbRule) =>
    update(rule.id, (node) => change(node as SdQbRule));

  const fieldOf = (rule: SdQbRule) => (rule.field ? fieldByKey.get(rule.field) : undefined);
  const compareFields = (rule: SdQbRule) => {
    const field = fieldOf(rule);
    return field ? (compareFieldsByKey.get(field.key) ?? NO_FIELDS) : NO_FIELDS;
  };
  const canCompareWithField = (rule: SdQbRule) =>
    sdQbSupportsFieldCompareOperator(rule.operator) && compareFields(rule).length > 0;
  const compareAllowed = (rule: SdQbRule, key: unknown) =>
    !!key && compareFields(rule).some((field) => field.key === key);
  const valueSourceOf = (rule: SdQbRule): SdQbValueSource =>
    rule.valueSource === 'field' && canCompareWithField(rule) ? 'field' : 'literal';
  const coerce = (rule: SdQbRule, raw: unknown) => {
    if (fieldOf(rule)?.type === 'number' && raw !== null && raw !== undefined && raw !== '') {
      const number = Number(raw);
      return Number.isNaN(number) ? raw : number;
    }
    return raw;
  };

  function removeNode(parent: SdQbGroup, index: number) {
    if (disabled) return;
    const node = parent.children[index];
    if (!node) return;
    const hadFocus = !!host.current?.contains(document.activeElement);
    const rest = parent.children.filter((_, i) => i !== index);
    // The focused remove button goes with its row: move the focus to the next row, the one before, or "+".
    if (hadFocus) {
      const neighbor = rest[index] ?? rest[index - 1];
      focusAfter.current = neighbor
        ? `[data-node-id="${neighbor.id}"] .sd-query-builder__remove button, [data-node-id="${neighbor.id}"] > .sd-query-builder__header .sd-query-builder__remove button`
        : `[data-node-id="${parent.id}"] .sd-query-builder__add button`;
    }
    update(node.id, () => null);
  }
  const setField = (rule: SdQbRule, key: unknown) => {
    // The field can be swapped, never cleared.
    if (key == null) return;
    const operator = sdQbDefaultOperator(fieldByKey.get(String(key)));
    updateRule(rule, (current) =>
      literal({ ...current, field: String(key), operator, value: defaultValueFor(operator) }),
    );
  };
  const setOperator = (rule: SdQbRule, operator: Operator | undefined) =>
    updateRule(rule, (current) => {
      const next = { ...current, operator };
      if (current.valueSource === 'field' && canCompareWithField(next))
        return {
          ...next,
          value: null,
          compareField: compareAllowed(next, current.compareField) ? current.compareField : undefined,
        };
      return literal({ ...next, value: reshapeValue(operator, current.value) });
    });
  const setScalar = (rule: SdQbRule, raw: unknown) =>
    updateRule(rule, (current) => literal({ ...current, value: coerce(current, raw) }));
  const setBetween = (rule: SdQbRule, end: 'from' | 'to', raw: unknown) =>
    updateRule(rule, (current) =>
      literal({
        ...current,
        value: { ...((current.value as object | null) ?? {}), [end]: coerce(current, raw) },
      }),
    );
  const setValueSource = (rule: SdQbRule, value: unknown) =>
    updateRule(rule, (current) =>
      value === 'field' && comparison === 'value-or-field' && canCompareWithField(current)
        ? {
            ...current,
            valueSource: 'field',
            value: null,
            compareField: compareAllowed(current, current.compareField) ? current.compareField : undefined,
          }
        : literal({ ...current, value: defaultValueFor(current.operator) }),
    );
  const setCompareField = (rule: SdQbRule, key: unknown) => {
    if (!compareAllowed(rule, key)) return;
    updateRule(rule, (current) => ({
      ...current,
      valueSource: 'field',
      compareField: String(key),
      value: null,
    }));
  };
  const dateMode = (rule: SdQbRule): SdQbDateMode =>
    sdQbIsToday(rule.value) ? 'now' : sdQbIsRelativeDate(rule.value) ? 'relative' : 'absolute';
  const setDateMode = (rule: SdQbRule, mode: unknown) =>
    updateRule(rule, (current) =>
      literal({
        ...current,
        value: mode === 'now' ? SD_QB_TODAY : mode === 'relative' ? sdQbDefaultRelative() : null,
      }),
    );
  const relative = (rule: SdQbRule): DateRelative =>
    sdQbIsRelativeDate(rule.value) ? rule.value : sdQbDefaultRelative();
  const setRelativeAmount = (rule: SdQbRule, raw: unknown) =>
    updateRule(rule, (current) => {
      const number = Math.floor(Number(raw));
      const { direction, unit } = relative(current);
      return literal({
        ...current,
        value: { amount: Number.isNaN(number) || number < 1 ? 1 : number, direction, unit },
      });
    });
  const setRelativeUnit = (rule: SdQbRule, token: unknown) =>
    updateRule(rule, (current) => {
      const [unit, direction] = (typeof token === 'string' ? token : 'day:previous').split(':') as [
        DateRelative['unit'],
        DateRelative['direction'],
      ];
      return literal({ ...current, value: { amount: relative(current).amount, direction, unit } });
    });

  const booleanItems = (field: SdQueryBuilderField): SdQueryBuilderFieldOption[] => [
    { value: true, display: field.trueLabel ?? t('core.component.query-builder.boolean.true') },
    { value: false, display: field.falseLabel ?? t('core.component.query-builder.boolean.false') },
  ];
  const dateModes = SD_QB_DATE_MODES.map((item) => ({ ...item, display: tr(item.labelKey) }));
  const valueSources = SD_QB_VALUE_SOURCE_OPTIONS.map((item) => ({ ...item, display: tr(item.labelKey) }));
  const relativeUnits = SD_QB_RELATIVE_UNIT_OPTIONS.map((item) => ({ ...item, display: tr(item.labelKey) }));
  const selectField = t('core.component.query-builder.select-field');
  const valueLabel = t('core.component.query-builder.value');

  if (option.mode === 'view') {
    const tokens = filterToTokens(option.value ?? treeToFilter(tree), fields, tr);
    return (
      <div
        className="sd-query-builder sd-query-builder--view"
        data-autoid={autoIdFor('view')}
        aria-readonly="true"
      >
        {tokens.length ? (
          tokens.map((token, i) => (
            <span key={i} className={`sd-query-builder__token sd-query-builder__token--${token.kind}`}>
              {token.text}
            </span>
          ))
        ) : (
          <span className="sd-query-builder__view-empty">—</span>
        )}
      </div>
    );
  }

  const choice = (icon: string | undefined, label: ReactNode) => (
    <span className="sd-query-builder__option">
      {icon ? <span className="sd-query-builder__option-icon">{glyph(icon)}</span> : null}
      <span className="sd-query-builder__option-label">{label}</span>
    </span>
  );
  const shared = { size: 'sm' as const, disabled, hideInlineError: true };

  function valueEditor(rule: SdQbRule, index: number): ReactNode {
    const field = fieldOf(rule);
    if (valueSourceOf(rule) === 'field')
      return (
        <span className="sd-query-builder__val">
          <SdSelect<SdQueryBuilderField>
            {...shared}
            aria-label={selectField}
            items={compareFields(rule)}
            valueField="key"
            displayField="label"
            placeholder={selectField}
            model={rule.compareField ?? null}
            clearable={false}
            autoId={autoIdFor('compare-field-' + index)}
            renderItem={(item) => choice(sdQbFieldIcon(item), item.label)}
            renderSelected={(items) =>
              items[0] ? choice(sdQbFieldIcon(items[0]), items[0].label) : undefined
            }
            onModelChange={(key) => setCompareField(rule, key)}
          />
        </span>
      );
    const range = (rule.value ?? {}) as { from?: unknown; to?: unknown };
    if (rule.operator === 'BETWEEN') {
      const from = t('core.component.query-builder.from');
      const to = t('core.component.query-builder.to');
      const dash = <span className="sd-query-builder__dash" aria-hidden="true" />;
      if (field?.type === 'number')
        return (
          <>
            <span className="sd-query-builder__val">
              <SdInputNumber
                {...shared}
                aria-label={from}
                placeholder={from}
                model={range.from as number | null}
                min={field.min}
                max={field.max}
                autoId={autoIdFor('from-' + index)}
                onModelChange={(value) => setBetween(rule, 'from', value)}
              />
            </span>
            {dash}
            <span className="sd-query-builder__val">
              <SdInputNumber
                {...shared}
                aria-label={to}
                placeholder={to}
                model={range.to as number | null}
                min={field.min}
                max={field.max}
                autoId={autoIdFor('to-' + index)}
                onModelChange={(value) => setBetween(rule, 'to', value)}
              />
            </span>
          </>
        );
      if (field?.type === 'date' || field?.type === 'datetime') {
        const Editor = field.type === 'date' ? SdDate : SdDatetime;
        const className = `sd-query-builder__val sd-query-builder__${field.type}-val`;
        return (
          <>
            <span className={className}>
              <Editor
                {...shared}
                aria-label={from}
                model={range.from as string | null}
                autoId={autoIdFor('from-' + index)}
                onModelChange={(value) => setBetween(rule, 'from', value)}
              />
            </span>
            {dash}
            <span className={className}>
              <Editor
                {...shared}
                aria-label={to}
                model={range.to as string | null}
                autoId={autoIdFor('to-' + index)}
                onModelChange={(value) => setBetween(rule, 'to', value)}
              />
            </span>
          </>
        );
      }
      return null;
    }
    switch (field?.type) {
      case 'string':
        return (
          <span className="sd-query-builder__val">
            <SdInput
              {...shared}
              aria-label={valueLabel}
              placeholder={valueLabel}
              model={(rule.value as string | null) ?? ''}
              autoId={autoIdFor('val-' + index)}
              onModelChange={(value) => setScalar(rule, value)}
            />
          </span>
        );
      case 'number':
        return (
          <span className="sd-query-builder__val">
            <SdInputNumber
              {...shared}
              aria-label={valueLabel}
              placeholder={valueLabel}
              model={rule.value as number | null}
              min={field.min}
              max={field.max}
              autoId={autoIdFor('val-' + index)}
              onModelChange={(value) => setScalar(rule, value)}
            />
          </span>
        );
      case 'boolean':
        return (
          <span className="sd-query-builder__val">
            <SdSelect<SdQueryBuilderFieldOption>
              {...shared}
              aria-label={valueLabel}
              items={booleanItems(field)}
              valueField="value"
              displayField="display"
              placeholder={valueLabel}
              model={(rule.value as boolean | null) ?? null}
              clearable={false}
              autoId={autoIdFor('val-' + index)}
              onModelChange={(value) => setScalar(rule, value)}
            />
          </span>
        );
      case 'values':
        return (
          <span className="sd-query-builder__val">
            <SdSelect<SdQueryBuilderFieldOption>
              {...shared}
              aria-label={valueLabel}
              items={field.values ?? []}
              valueField="value"
              displayField="display"
              multiple={sdQbIsMultiOperator(rule.operator)}
              placeholder={valueLabel}
              model={(rule.value as string | number | (string | number)[] | null) ?? null}
              clearable={false}
              autoId={autoIdFor('val-' + index)}
              onModelChange={(value) => setScalar(rule, value)}
            />
          </span>
        );
      case 'date':
      case 'datetime': {
        const mode = dateMode(rule);
        const Editor = field.type === 'date' ? SdDate : SdDatetime;
        return (
          <>
            <span className="sd-query-builder__date-mode">
              <SdSelect<(typeof dateModes)[number]>
                {...shared}
                aria-label={t('core.component.query-builder.date-mode.absolute')}
                minWidthPanel="180px"
                items={dateModes}
                valueField="value"
                displayField="display"
                model={mode}
                clearable={false}
                autoId={autoIdFor('datemode-' + index)}
                // The list shows the icons; the chosen mode shows none, like Angular.
                renderItem={(item) => choice(item.icon, item.display)}
                onModelChange={(value) => setDateMode(rule, value)}
              />
            </span>
            {mode === 'absolute' && (
              <span className={`sd-query-builder__val sd-query-builder__${field.type}-val`}>
                <Editor
                  {...shared}
                  aria-label={valueLabel}
                  model={(rule.value as string | null) ?? null}
                  autoId={autoIdFor('val-' + index)}
                  onModelChange={(value) => setScalar(rule, value)}
                />
              </span>
            )}
            {mode === 'relative' && (
              <div className="sd-query-builder__rel">
                <span className="sd-query-builder__rel-amount">
                  <SdInputNumber
                    {...shared}
                    aria-label={valueLabel}
                    type="positive"
                    precision={0}
                    model={relative(rule).amount}
                    autoId={autoIdFor('rel-amount-' + index)}
                    onModelChange={(value) => setRelativeAmount(rule, value)}
                  />
                </span>
                <span className="sd-query-builder__rel-unit">
                  <SdSelect<(typeof relativeUnits)[number]>
                    {...shared}
                    aria-label={t('core.component.query-builder.date-mode.relative')}
                    minWidthPanel="160px"
                    items={relativeUnits}
                    valueField="value"
                    displayField="display"
                    model={`${relative(rule).unit}:${relative(rule).direction}`}
                    clearable={false}
                    autoId={autoIdFor('rel-unit-' + index)}
                    onModelChange={(value) => setRelativeUnit(rule, value)}
                  />
                </span>
              </div>
            )}
          </>
        );
      }
      default:
        return null;
    }
  }

  function renderRule(rule: SdQbRule, parent: SdQbGroup, index: number) {
    const field = fieldOf(rule);
    const operators = sdQbAllowedOperators(field);
    const showSource =
      canCompareWithField(rule) && (comparison === 'value-or-field' || rule.valueSource === 'field');
    return (
      <div className="sd-query-builder__rule" data-node-id={rule.id}>
        <span className="sd-query-builder__field">
          <SdSelect<SdQueryBuilderField>
            {...shared}
            aria-label={selectField}
            items={fields}
            valueField="key"
            displayField="label"
            placeholder={selectField}
            model={rule.field ?? null}
            clearable={false}
            autoId={autoIdFor('field-' + index)}
            renderItem={(item) => choice(sdQbFieldIcon(item), item.label)}
            renderSelected={(items) =>
              items[0] ? choice(sdQbFieldIcon(items[0]), items[0].label) : undefined
            }
            onModelChange={(key) => setField(rule, key)}
          />
        </span>
        {rule.field && (
          <>
            <div className="sd-query-builder__divider" />
            {operators.length > 1 && (
              <span className="sd-query-builder__op">
                <SdOperator
                  size="xs"
                  operators={operators}
                  model={rule.operator}
                  disabled={disabled}
                  autoId={autoIdFor('op-' + index)}
                  onModelChange={(operator) => setOperator(rule, operator)}
                />
              </span>
            )}
            {rule.operator && !sdQbIsNoDataOperator(rule.operator) && (
              <>
                <div className="sd-query-builder__divider" />
                {showSource && (
                  <>
                    <span className="sd-query-builder__value-source">
                      <SdSelect<(typeof valueSources)[number]>
                        {...shared}
                        aria-label={t('core.component.query-builder.value-source.field')}
                        items={valueSources}
                        valueField="value"
                        displayField="display"
                        model={valueSourceOf(rule)}
                        clearable={false}
                        autoId={autoIdFor('valuesource-' + index)}
                        renderItem={(item) => choice(item.icon, item.display)}
                        renderSelected={(items) =>
                          items[0] ? choice(items[0].icon, items[0].display) : undefined
                        }
                        onModelChange={(value) => setValueSource(rule, value)}
                      />
                    </span>
                    <div className="sd-query-builder__divider" />
                  </>
                )}
                <div className="sd-query-builder__value">{valueEditor(rule, index)}</div>
              </>
            )}
          </>
        )}
        <span className="sd-query-builder__remove sd-query-builder__remove-rule">
          <SdButton
            type="text"
            size="sm"
            prefixIcon="close"
            tooltip={t('core.component.query-builder.remove-condition')}
            disabled={disabled}
            onClick={() => removeNode(parent, index)}
          />
        </span>
      </div>
    );
  }

  function renderGroup(group: SdQbGroup, parent?: SdQbGroup, index = 0): ReactNode {
    const root = !parent;
    const groupLabel = t('core.component.query-builder.group');
    return (
      <div
        className={'sd-query-builder__group' + (root ? ' sd-query-builder__group--root' : '')}
        data-node-id={group.id}
      >
        <div className="sd-query-builder__header">
          <SdSegmented<Logic>
            size="sm"
            ariaLabel={groupLabel}
            items={LOGIC_ITEMS}
            model={group.logic}
            disabled={disabled}
            onModelChange={(logic) => {
              if (logic && logic !== group.logic)
                update(group.id, (node) => ({ ...(node as SdQbGroup), logic: logic as Logic }));
            }}
          />
          <div className="sd-query-builder__actions">
            <span className="sd-query-builder__add">
              <SdButton
                type="text"
                prefixIcon="add"
                tooltip={t('core.component.query-builder.add-node')}
                disabled={disabled}
              >
                <SdButtonItem
                  prefixIcon="add"
                  onClick={() =>
                    update(group.id, (node) => ({
                      ...(node as SdQbGroup),
                      children: [...(node as SdQbGroup).children, sdQbNewRule()],
                    }))
                  }
                >
                  {t('core.component.query-builder.condition')}
                </SdButtonItem>
                <SdButtonItem
                  prefixIcon="add"
                  onClick={() =>
                    update(group.id, (node) => ({
                      ...(node as SdQbGroup),
                      children: [...(node as SdQbGroup).children, sdQbNewGroup('AND', [sdQbNewRule()])],
                    }))
                  }
                >
                  {groupLabel}
                </SdButtonItem>
              </SdButton>
            </span>
            {!root && (
              <span className="sd-query-builder__remove">
                <SdButton
                  type="text"
                  size="sm"
                  prefixIcon="close"
                  tooltip={t('core.component.query-builder.remove-group')}
                  disabled={disabled}
                  onClick={() => removeNode(parent, index)}
                />
              </span>
            )}
          </div>
        </div>
        <div className="sd-query-builder__body">
          {group.children.length ? (
            group.children.map((node, i) => (
              <div
                key={node.id}
                className={
                  'sd-query-builder__node sd-query-builder__node--' + (sdIsQbGroup(node) ? 'group' : 'rule')
                }
              >
                {sdIsQbGroup(node) ? renderGroup(node, group, i) : renderRule(node, group, i)}
              </div>
            ))
          ) : (
            <div className="sd-query-builder__empty">{t('core.component.query-builder.empty')}</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={host}
      className={'sd-query-builder' + (disabled ? ' sd-query-builder--disabled' : '')}
      role="group"
      aria-label={t('core.component.query-builder.group')}
      data-autoid={option.autoId}
    >
      {renderGroup(tree)}
    </div>
  );
}
