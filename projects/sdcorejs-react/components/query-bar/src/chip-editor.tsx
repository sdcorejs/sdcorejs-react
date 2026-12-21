// Adapted from SDCoreJS Angular v19 at 085d4788d (components/query-bar/src/components/chip-popover), MIT.
import { useEffect, useState, type KeyboardEvent } from 'react';
import type { Filter, Operator } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { SdDate } from '../../../forms/date/index.js';
import { SdDateRange } from '../../../forms/date-range/index.js';
import { SdDatetime } from '../../../forms/datetime/index.js';
import { SdInput } from '../../../forms/input/index.js';
import { SdInputNumber } from '../../../forms/input-number/index.js';
import { SdSelect } from '../../../forms/select/index.js';
import { SdButton } from '../../button/index.js';
import { SdOperator } from '../../operator/index.js';
import { PopupPanel } from '../../popup/src/popup-panel.js';
import {
  SD_QUERY_MULTI_OPERATORS,
  SD_QUERY_NO_DATA_OPERATORS,
  sdQueryAllowedOperators,
  sdQueryDefaultOperator,
  type SdQueryField,
} from './query-bar.model.js';

type Range = { from?: unknown; to?: unknown };
const hasValue = (value: unknown) => value !== null && value !== undefined && value !== '';

/** The data a value control edits, reshaped for a new operator: arrays for IN, `{ from, to }` for BETWEEN. */
export function reshapeData(data: unknown, operator: Operator): unknown {
  if (SD_QUERY_NO_DATA_OPERATORS.includes(operator)) return null;
  const range = !!data && typeof data === 'object' && !Array.isArray(data) && !(data instanceof Date);
  if (SD_QUERY_MULTI_OPERATORS.includes(operator))
    return Array.isArray(data) ? data : hasValue(data) && !range ? [data] : [];
  if (operator === 'BETWEEN')
    return range ? data : { from: hasValue(data) && !Array.isArray(data) ? data : null, to: null };
  if (Array.isArray(data)) return data[0] ?? null;
  if (range) return (data as Range).from ?? null;
  return data ?? null;
}

/** Loads `values` items once: an array as is, a loader on first use. */
export function useValueItems(field: SdQueryField | undefined): readonly object[] {
  const items = field?.type === 'values' ? field.option.items : undefined;
  const [loaded, setLoaded] = useState<{ source: unknown; items: readonly object[] }>({
    source: undefined,
    items: [],
  });
  useEffect(() => {
    if (typeof items !== 'function' || loaded.source === items) return;
    let active = true;
    Promise.resolve()
      .then(() => items())
      .then((list) => active && setLoaded({ source: items, items: Array.isArray(list) ? list : [] }))
      .catch(() => active && setLoaded({ source: items, items: [] }));
    return () => {
      active = false;
    };
  }, [items, loaded.source]);
  if (Array.isArray(items)) return items;
  return loaded.source === items ? loaded.items : [];
}

export interface ValueControlProps {
  field: SdQueryField;
  operator: Operator;
  value: unknown;
  onChange: (value: unknown) => void;
  /** A pick that finishes the edit (a boolean choice). */
  onPick?: (value: unknown) => void;
  label?: string;
  size?: 'sm' | 'md';
  autoId?: string;
}

/** The value control of a field for an operator. Shared by the chip editor and the table phone filters. */
export function QueryValueControl({
  field,
  operator,
  value,
  onChange,
  onPick,
  label,
  size = 'md',
  autoId,
}: ValueControlProps) {
  const { t } = useSdI18n();
  const items = useValueItems(field);
  if (SD_QUERY_NO_DATA_OPERATORS.includes(operator)) return null;
  const between = operator === 'BETWEEN';
  const range = (value ?? {}) as Range;
  const shared = { size, hideInlineError: true, autoId };
  switch (field.type) {
    case 'boolean': {
      const choices: [boolean, string][] = [
        [true, field.trueLabel ?? t('core.component.query-bar.boolean.true')],
        [false, field.falseLabel ?? t('core.component.query-bar.boolean.false')],
      ];
      return (
        <div className="sd-query-editor__choices" role="group" aria-label={label}>
          {choices.map(([choice, text]) => (
            <button
              key={String(choice)}
              type="button"
              className="sd-query-editor__choice"
              aria-pressed={value === choice}
              data-autoid={autoId ? autoId + '-' + choice : undefined}
              onClick={() => (onPick ?? onChange)(choice)}
            >
              {text}
            </button>
          ))}
        </div>
      );
    }
    case 'number':
      return between ? (
        <div className="sd-query-editor__range">
          <SdInputNumber
            {...shared}
            label={t('core.component.query-bar.placeholder.from-number')}
            model={typeof range.from === 'number' ? range.from : null}
            min={field.min}
            max={field.max}
            onModelChange={(from) => onChange({ ...range, from })}
          />
          <SdInputNumber
            {...shared}
            autoId={autoId ? autoId + '-to' : undefined}
            label={t('core.component.query-bar.placeholder.to-number')}
            model={typeof range.to === 'number' ? range.to : null}
            min={field.min}
            max={field.max}
            onModelChange={(to) => onChange({ ...range, to })}
          />
        </div>
      ) : (
        <SdInputNumber
          {...shared}
          label={label}
          model={typeof value === 'number' ? value : hasValue(value) ? Number(value) : null}
          min={field.min}
          max={field.max}
          onModelChange={onChange}
        />
      );
    case 'date':
    case 'datetime':
      if (between)
        return (
          <SdDateRange
            {...shared}
            label={label}
            model={{ from: (range.from as string) ?? null, to: (range.to as string) ?? null }}
            onModelChange={(next) => onChange({ from: next?.from ?? null, to: next?.to ?? null })}
          />
        );
      return field.type === 'date' ? (
        <SdDate
          {...shared}
          label={label}
          model={(value as string) ?? null}
          min={field.min as string}
          max={field.max as string}
          onModelChange={onChange}
        />
      ) : (
        <SdDatetime
          {...shared}
          label={label}
          model={(value as string) ?? null}
          onModelChange={onChange as never}
        />
      );
    case 'values':
    case 'lazy-values': {
      const multiple = SD_QUERY_MULTI_OPERATORS.includes(operator);
      return (
        <SdSelect
          {...shared}
          label={label}
          items={field.type === 'lazy-values' ? field.option.search : items}
          valueField={field.option.valueField as never}
          displayField={field.option.displayField as never}
          multiple={multiple}
          clearable
          model={(multiple ? (Array.isArray(value) ? value : []) : (value ?? null)) as never}
          onModelChange={onChange as never}
        />
      );
    }
    default:
      return (
        <SdInput
          {...shared}
          label={label}
          placeholder={t('core.component.query-bar.placeholder.enter-value')}
          model={hasValue(value) ? String(value) : ''}
          onModelChange={(text) => onChange(text ?? '')}
        />
      );
  }
}

export interface ChipEditorProps {
  id: string;
  field: SdQueryField;
  /** The chip being edited; a new chip without it. */
  filter?: Filter;
  anchor: string;
  autoId?: string;
  /** Apply the edited chip. */
  commit: (filter: Filter) => void;
  close: (returnFocus?: boolean) => void;
}

/** Edit one chip as a draft: Enter or Apply applies it, Escape and an outside click cancel. */
export function ChipEditor({ id, field, filter, anchor, autoId, commit, close }: ChipEditorProps) {
  const { t } = useSdI18n();
  const operators = sdQueryAllowedOperators(field);
  const initial = (filter?.operator as Operator | undefined) ?? sdQueryDefaultOperator(field);
  const [operator, setOperator] = useState<Operator>(
    operators.includes(initial) ? initial : (operators[0] ?? initial),
  );
  const [value, setValue] = useState<unknown>(() =>
    reshapeData((filter as { data?: unknown })?.data, operator),
  );
  const submit = (data = value) => {
    const trimmed = typeof data === 'string' ? data.trim() : data;
    commit({
      field: field.key,
      operator,
      data: SD_QUERY_NO_DATA_OPERATORS.includes(operator) ? undefined : trimmed,
    } as Filter);
  };
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    if (!(event.target instanceof HTMLInputElement)) return;
    // A select or a calendar handles its own Enter while its list is open.
    if (event.target.getAttribute('aria-expanded') === 'true') return;
    event.preventDefault();
    submit();
  }
  return (
    <PopupPanel
      id={id}
      className="sd-query-editor"
      label={t('core.component.table.filter-by', { title: field.label })}
      anchor={anchor}
      autoId={autoId}
      close={close}
    >
      <div className="sd-query-editor__head">
        <strong>{field.label}</strong>
        {operators.length > 1 && (
          <SdOperator
            size="sm"
            model={operator}
            operators={operators}
            autoId={autoId ? autoId + '-operator' : undefined}
            onModelChange={(next) => {
              if (!next) return;
              setOperator(next);
              setValue((current: unknown) => reshapeData(current, next));
            }}
          />
        )}
      </div>
      <div className="sd-query-editor__body" onKeyDown={onKeyDown}>
        <QueryValueControl
          field={field}
          operator={operator}
          value={value}
          label={field.label}
          autoId={autoId ? autoId + '-value' : undefined}
          onChange={setValue}
          onPick={(choice) => submit(choice)}
        />
      </div>
      <div className="sd-popup__footer">
        <span className="sd-popup__spacer" />
        <SdButton size="sm" type="text" title={t('core.common.cancel')} onClick={() => close(true)} />
        <SdButton
          size="sm"
          type="fill"
          color="primary"
          title={t('core.component.table.apply')}
          autoId={autoId ? autoId + '-apply' : undefined}
          onClick={() => submit()}
        />
      </div>
    </PopupPanel>
  );
}
