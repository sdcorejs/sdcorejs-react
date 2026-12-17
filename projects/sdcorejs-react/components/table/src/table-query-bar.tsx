import { useEffect, useId, useRef, useState } from 'react';
import { CloseOutlined, DownOutlined, PlusOutlined } from '@ant-design/icons';
import { SdInput } from '../../../forms/input/index.js';
import { SdInputNumber } from '../../../forms/input-number/index.js';
import { SdSearchField } from '../../../forms/search-field/index.js';
import { useSdI18n } from '../../../core/index.js';
import { SdButton, SdButtonItem } from '../../button/index.js';
import { resolveOperator } from '../../operator/src/operator-adapter.js';
import { PopupPanel } from '../../popup/src/popup-panel.js';
import { booleanText, columnLabel, isFiltered } from './table-data.js';
import type {
  SdTableColumn,
  SdTableColumnOperator,
  SdTableFilterRequest,
  SdTableFilterValue,
  SdTableOption,
} from './table.types.js';

const operators: Record<'string' | 'number', SdTableColumnOperator[]> = {
  string: ['CONTAIN', 'NOT_CONTAIN', 'START_WITH', 'END_WITH', 'EQUAL', 'NOT_EQUAL'],
  number: ['EQUAL', 'NOT_EQUAL', 'GREATER_THAN', 'GREATER_OR_EQUAL', 'LESS_THAN', 'LESS_OR_EQUAL'],
};
const defaultOperator = { string: 'CONTAIN', number: 'EQUAL' } as const;

/** The keyword stays local until it is applied. A local table applies it as the user types. */
function QuickSearch<T>({
  option,
  request,
  update,
  autoId,
}: Pick<TableQueryBarProps<T>, 'option' | 'request' | 'update' | 'autoId'>) {
  const { t } = useSdI18n();
  const input = useRef<HTMLInputElement>(null);
  const applied = request.quickSearch?.term ?? '';
  const [draft, setDraft] = useState({ applied, term: applied });
  if (draft.applied !== applied) setDraft({ applied, term: applied });
  function apply(term: string) {
    if (term.trim() !== applied.trim()) update({ ...request, pageNumber: 0, quickSearch: { term } });
  }
  const text = option.filter?.quickSearch?.placeholder || t('core.component.table.quick-search.placeholder');
  return (
    <SdSearchField
      ref={input}
      ariaLabel={text}
      placeholder={text}
      model={draft.term}
      clearable
      clearLabel={t('core.component.table.quick-search.clear')}
      autoId={autoId ? autoId + '-quick-search' : undefined}
      onModelChange={(term) => {
        setDraft({ applied, term });
        if (option.type === 'local') apply(term);
      }}
      onCleared={() => {
        setDraft({ applied, term: '' });
        apply('');
        // The clear button leaves with the keyword.
        input.current?.focus();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        apply(draft.term);
      }}
    />
  );
}

interface EditorProps<T> {
  id: string;
  column: SdTableColumn<T>;
  label: string;
  value: SdTableFilterValue | undefined;
  operator?: SdTableColumnOperator;
  close: (returnFocus?: boolean) => void;
  apply: (value: SdTableFilterValue, operator?: SdTableColumnOperator) => void;
}

/** Edit one condition as a draft. Enter or the action applies it, Escape and an outside click cancel. */
function ConditionEditor<T>({ id, column, label, value, operator, close, apply }: EditorProps<T>) {
  const { t } = useSdI18n();
  const kind = column.type === 'number' ? 'number' : 'string';
  const [draft, setDraft] = useState<SdTableFilterValue>(() => {
    if (column.type !== 'number' || typeof value === 'number') return value ?? null;
    const number = Number(value);
    return value == null || value === '' || Number.isNaN(number) ? null : number;
  });
  const [condition, setCondition] = useState(operator ?? defaultOperator[kind]);
  const submit = () => apply(typeof draft === 'string' ? draft.trim() : draft, condition);
  const shared = {
    label,
    operators: operators[kind],
    operator: condition,
    onOperatorChange: (next: string | undefined) => setCondition(next as SdTableColumnOperator),
  };
  const labels = t('core.component.table.filter-by', { title: label });
  if (column.type === 'boolean')
    return (
      <PopupPanel
        id={id}
        className="sd-table__editor sd-table__editor--choice"
        label={labels}
        anchor=".sd-table__chip"
        close={close}
      >
        {[true, false].map((choice) => {
          const checked =
            value != null && value !== '' && (String(value) === 'true' || value === 1) === choice;
          return (
            <button
              key={String(choice)}
              type="button"
              aria-pressed={checked}
              className="sd-table__choice"
              onClick={() => apply(choice)}
            >
              {booleanText(column, choice)}
            </button>
          );
        })}
      </PopupPanel>
    );
  return (
    <PopupPanel id={id} className="sd-table__editor" label={labels} anchor=".sd-table__chip" close={close}>
      <div
        onKeyDown={(event) => {
          // Keydown, because the key that opened this panel is released inside it.
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          if (!(event.target instanceof HTMLInputElement)) return;
          event.preventDefault();
          submit();
        }}
      >
        {column.type === 'number' ? (
          <SdInputNumber
            {...shared}
            model={typeof draft === 'number' ? draft : null}
            onModelChange={setDraft}
          />
        ) : (
          <SdInput {...shared} model={draft == null ? '' : String(draft)} onModelChange={setDraft} />
        )}
      </div>
      <div className="sd-popup__footer">
        <span className="sd-popup__spacer" />
        <SdButton size="sm" type="text" title={t('core.common.cancel')} onClick={() => close(true)} />
        <SdButton
          size="sm"
          type="fill"
          color="primary"
          title={t('core.component.table.apply')}
          onClick={submit}
        />
      </div>
    </PopupPanel>
  );
}

export interface TableQueryBarProps<T> {
  option: SdTableOption<T>;
  request: SdTableFilterRequest<T>;
  update: (next: SdTableFilterRequest<T>) => void;
  clear: () => void;
  autoId: string;
  /** Off in the default filter mode, where the bar only holds the quick search. */
  conditions: boolean;
}

/** Filters as removable conditions above the table. It edits the same request as the header filters. */
export function TableQueryBar<T>(props: TableQueryBarProps<T>) {
  const { option, request, update, clear, autoId, conditions } = props;
  const { t, locale } = useSdI18n();
  const host = useRef<HTMLDivElement>(null);
  const id = useId();
  const [editing, edit] = useState<string>();
  // A closed editor returns to its condition. A removed or abandoned one returns to the add button.
  const next = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (next.current === undefined) return;
    const chips = Array.from(host.current?.querySelectorAll<HTMLElement>('[data-condition]') ?? []);
    const chip = chips.find((item) => item.dataset.condition === next.current);
    next.current = undefined;
    const target =
      chip?.querySelector('button') ??
      host.current?.querySelector<HTMLElement>('.sd-table__add button:not(:disabled)') ??
      host.current?.querySelector<HTMLElement>('input, button');
    target?.focus();
  });
  const columns = conditions
    ? option.columns.filter((column) => !column.hidden && !column.invisible && !column.filter?.disabled)
    : [];
  const value = (column: SdTableColumn<T>) => request.rawColumnFilter[column.field];
  const order = Object.keys(request.rawColumnFilter);
  const active = columns
    .filter((column) => isFiltered(value(column)) || column.field === editing)
    .sort((a, b) => {
      const [x, y] = [order.indexOf(a.field), order.indexOf(b.field)];
      return (x < 0 ? order.length : x) - (y < 0 ? order.length : y);
    });
  const rest = columns.filter((column) => !active.includes(column));
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 20 });

  function apply(column: SdTableColumn<T>, data: SdTableFilterValue, operator?: SdTableColumnOperator) {
    const rawColumnFilter = { ...request.rawColumnFilter };
    const columnOperator = { ...request.columnOperator };
    const fallback = column.filter?.operator?.default;
    if (isFiltered(data)) {
      rawColumnFilter[column.field] = data;
      if (operator) columnOperator[column.field] = operator;
    } else {
      delete rawColumnFilter[column.field];
      if (fallback) columnOperator[column.field] = fallback;
      else delete columnOperator[column.field];
    }
    next.current = column.field;
    edit(undefined);
    column.filter?.onChange?.(data ?? '', column, {
      ...(rawColumnFilter as Record<string, SdTableFilterValue>),
    });
    update({ ...request, rawColumnFilter, columnOperator, pageNumber: 0 });
  }
  function text(column: SdTableColumn<T>) {
    const data = value(column);
    if (!isFiltered(data)) return '…';
    if (column.type === 'boolean') return booleanText(column, data === true || data === 'true' || data === 1);
    return typeof data === 'number' ? number.format(data) : String(data);
  }
  const filled = active.some((column) => isFiltered(value(column))) || !!request.quickSearch?.term.trim();
  return (
    <div className="sd-table__query" ref={host}>
      {option.filter?.quickSearch && (
        <QuickSearch option={option} request={request} update={update} autoId={autoId} />
      )}
      {active.map((column) => {
        const { field, type } = column;
        const label = columnLabel(column);
        const operator = request.columnOperator[field];
        const open = editing === field;
        const panelId = id + field;
        const standard = type !== 'boolean' && defaultOperator[type];
        return (
          <span key={field} className="sd-table__condition" data-condition={field}>
            <span className="sd-table__chip">
              <button
                type="button"
                className="sd-table__chip-value"
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-controls={open ? panelId : undefined}
                data-autoid={autoId ? autoId + '-condition-' + field : undefined}
                onClick={() => edit(open ? undefined : field)}
              >
                <span>{label}</span>{' '}
                {operator && standard && operator !== standard && (
                  <span>{resolveOperator(operator, t).label.toLocaleLowerCase(locale)}</span>
                )}{' '}
                <strong>{text(column)}</strong>
                <DownOutlined aria-hidden="true" />
              </button>
              <button
                type="button"
                className="sd-table__chip-remove"
                aria-label={t('core.component.query-bar.remove-filter', { label })}
                onClick={() => apply(column, null)}
              >
                <CloseOutlined aria-hidden="true" />
              </button>
            </span>
            {open && (
              <ConditionEditor
                id={panelId}
                column={column}
                label={label}
                value={value(column)}
                operator={operator}
                close={(returnFocus) => {
                  if (returnFocus) next.current = field;
                  edit(undefined);
                }}
                apply={(data, condition) => apply(column, data, condition)}
              />
            )}
          </span>
        );
      })}
      {columns.length > 0 && (
        <span className="sd-table__add">
          <SdButton
            type="outline"
            title={t('core.component.query-bar.add-condition')}
            prefixIcon={<PlusOutlined />}
            disabled={!rest.length}
            autoId={autoId ? autoId + '-add-condition' : undefined}
          >
            {rest.map((column) => (
              <SdButtonItem key={column.field} onClick={() => edit(column.field)}>
                {columnLabel(column)}
              </SdButtonItem>
            ))}
          </SdButton>
        </span>
      )}
      {conditions && filled && (
        <span className="sd-table__clear">
          <SdButton
            type="text"
            title={t('core.component.query-bar.clear')}
            onClick={() => {
              next.current = '';
              edit(undefined);
              clear();
            }}
          />
        </span>
      )}
    </div>
  );
}
