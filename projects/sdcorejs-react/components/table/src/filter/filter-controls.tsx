// Adapted from SDCoreJS Angular v19 at f10b97102 (components/table/src/components/search-bar and
// column-filter), MIT. Controls are the React forms; values flow through the filter session.
import type { Operator } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../../core/index.js';
import { SdDate } from '../../../../forms/date/index.js';
import { SdDateRange } from '../../../../forms/date-range/index.js';
import { SdDatetime } from '../../../../forms/datetime/index.js';
import { SdInput } from '../../../../forms/input/index.js';
import { SdInputNumber } from '../../../../forms/input-number/index.js';
import { SdSearchField } from '../../../../forms/search-field/index.js';
import { SdSelect } from '../../../../forms/select/index.js';
import { useValueItems } from '../../../query-bar/src/chip-editor.js';
import { FilterActions } from '../../../query-bar/src/filter-actions.js';
import type { SdQueryField } from '../../../query-bar/src/query-bar.model.js';
import type { SdTableColumnNormal } from '../table.types.js';
import { columnOperators, isDefaultControlFilter } from './filter-request.js';
import { readTableFilterField, tableColumnTitle, type TableFilterField } from './filter-fields.js';
import type { SdTableSearchFilter } from './filter.types.js';
import type { TableFilterSession } from './use-table-filter.js';

type Range = { from?: unknown; to?: unknown };
const asRange = (value: unknown): Range =>
  value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)
    ? (value as Range)
    : {};
const toNumber = (value: unknown) =>
  typeof value === 'number'
    ? value
    : value === null || value === undefined || value === ''
      ? null
      : Number(value);

/** What a control needs. A sheet of a phone has a session of its own, on a copy of the values. */
export type FilterControlSession = Pick<
  TableFilterSession,
  'fields' | 'draft' | 'type' | 'change' | 'changeOperator'
>;

interface ControlProps {
  session: FilterControlSession;
  field: TableFilterField;
  size: 'sm' | 'md';
  label?: string;
  ariaLabel: string;
  autoId?: string;
  disabled?: boolean;
}

/** Items of a `values` filter: an array or a loader called once. */
function ValuesControl(
  props: ControlProps & {
    option: { items: unknown; valueField: string; displayField: string; selection?: string };
    lazy: boolean;
    operators?: Operator[];
    operator?: Operator;
    onOperatorChange?: (operator: Operator | undefined) => void;
  },
) {
  const { session, field, size, label, autoId, disabled, option, lazy } = props;
  const loader = useValueItems(
    lazy ? undefined : ({ type: 'values', option: { items: option.items } } as unknown as SdQueryField),
  );
  const multiple = !!option.selection?.includes('MULTIPLE');
  const value = readTableFilterField(field, session.draft);
  return (
    <SdSelect
      size={size}
      label={label}
      aria-label={label ? undefined : props.ariaLabel}
      hideInlineError
      clearable
      disabled={disabled}
      autoId={autoId}
      items={(lazy ? option.items : loader) as never}
      valueField={option.valueField as never}
      displayField={option.displayField as never}
      multiple={multiple}
      operators={props.operators}
      operator={props.operator}
      onOperatorChange={props.onOperatorChange}
      model={(multiple ? (Array.isArray(value) ? value : []) : (value ?? null)) as never}
      onModelChange={(next) => session.change(field.key, next, 'select')}
    />
  );
}

function booleanItems(trueLabel: string, falseLabel: string) {
  return [
    { value: true, label: trueLabel },
    { value: false, label: falseLabel },
  ];
}

/** One field of `filter.search` on the search bar. */
export function SearchFieldControl({
  session,
  field,
  autoId,
  hideLabel,
}: {
  session: FilterControlSession;
  field: TableFilterField & { kind: 'search' };
  autoId?: string;
  /** The title is above the control already. */
  hideLabel?: boolean;
}) {
  const { t } = useSdI18n();
  const item: SdTableSearchFilter = field.item;
  const value = readTableFilterField(field, session.draft);
  const shared = {
    size: 'md' as const,
    label: hideLabel ? undefined : item.title,
    hideInlineError: true,
    disabled: !!item.disabled,
    autoId,
    required: !!item.required,
  };
  const named = hideLabel ? { ...shared, 'aria-label': item.title } : shared;
  const typed = (next: unknown) => {
    const draft = {
      ...session.draft,
      search: { ...session.draft.search, filters: { ...session.draft.search.filters, [field.field]: next } },
    };
    session.type(draft);
  };
  switch (item.type) {
    case 'string':
      return (
        <SdInput
          {...named}
          model={typeof value === 'string' ? value : value == null ? '' : String(value)}
          onModelChange={(next) => typed(next ?? '')}
          onKeyupEnter={(next) => session.change(field.key, next ?? '', 'enter')}
          onSdBlur={(next) => session.change(field.key, next ?? '', 'blur')}
          onCleared={() => session.change(field.key, '', 'select')}
        />
      );
    case 'number':
      return (
        <SdInputNumber
          {...named}
          model={toNumber(value)}
          onModelChange={typed}
          onKeyupEnter={() => session.change(field.key, readTableFilterField(field, session.draft), 'enter')}
          onSdBlur={(next) => session.change(field.key, next, 'blur')}
          onCleared={() => session.change(field.key, null, 'select')}
        />
      );
    case 'boolean':
      return (
        <SdSelect
          {...shared}
          clearable
          items={booleanItems(
            item.option?.displayOnTrue ?? t('core.component.query-bar.boolean.true'),
            item.option?.displayOnFalse ?? t('core.component.query-bar.boolean.false'),
          )}
          valueField="value"
          displayField="label"
          model={(value === true || value === false ? value : null) as never}
          onModelChange={(next) => session.change(field.key, next, 'select')}
        />
      );
    case 'date':
      return (
        <SdDate
          {...shared}
          model={(value as string) ?? null}
          min={item.minDate as string}
          max={item.maxDate as string}
          onModelChange={(next) => session.change(field.key, next, 'select')}
        />
      );
    case 'datetime':
      return (
        <SdDatetime
          {...shared}
          model={(value as string) ?? null}
          onModelChange={((next: unknown) => session.change(field.key, next, 'select')) as never}
        />
      );
    case 'daterange': {
      const range = asRange(value);
      return (
        <SdDateRange
          {...shared}
          model={{ from: (range.from as string) ?? null, to: (range.to as string) ?? null }}
          onModelChange={(next) =>
            session.change(field.key, { from: next?.from ?? null, to: next?.to ?? null }, 'select')
          }
        />
      );
    }
    case 'values':
    case 'lazy-values':
      return (
        <ValuesControl
          session={session}
          field={field}
          size="md"
          label={item.title}
          ariaLabel={item.title}
          autoId={autoId}
          disabled={!!item.disabled}
          option={item.option as never}
          lazy={item.type === 'lazy-values'}
        />
      );
    case 'custom':
      return (
        <div className="sd-table__custom-filter">
          {!hideLabel && <span className="sd-table__custom-label">{item.title}</span>}
          {item.filterDef?.({
            value,
            setValue: (next) => session.change(field.key, next, 'select'),
            autoId: autoId ?? '',
          })}
        </div>
      );
  }
}

/** The filter under a column title. */
export function ColumnFilterControl({
  session,
  column,
  autoId,
  size = 'sm',
  valueLabel,
  hideOperator,
}: {
  session: FilterControlSession;
  column: SdTableColumnNormal;
  autoId?: string;
  size?: 'sm' | 'md';
  /** A label above the control. */
  valueLabel?: string;
  /** The operators are outside the control. */
  hideOperator?: boolean;
}) {
  const { t } = useSdI18n();
  const field = session.fields.find((item) => item.key === `column:${column.field}`);
  if (!field || field.kind !== 'column') return null;
  const title = tableColumnTitle(column);
  const ariaLabel = t('core.component.table.filter-by', { title });
  const value = readTableFilterField(field, session.draft);
  const operatorSet =
    column.filter?.operator?.enable && isDefaultControlFilter(column) ? columnOperators(column) : undefined;
  const operator = session.draft.columnOperator[column.field] ?? operatorSet?.default;
  const operatorProps =
    operatorSet?.list.length && !hideOperator
      ? {
          operators: operatorSet.list,
          operator,
          onOperatorChange: (next: Operator | undefined) => session.changeOperator(column.field, next),
        }
      : {};
  const shared = { size, hideInlineError: true, autoId, label: valueLabel };
  const named = valueLabel ? shared : { ...shared, 'aria-label': ariaLabel };
  const typed = (next: unknown) =>
    session.type({ ...session.draft, columnFilter: { ...session.draft.columnFilter, [column.field]: next } });
  if (column.filter?.filterDef)
    return (
      <div className="sd-table__column-filter" aria-label={ariaLabel}>
        {column.filter.filterDef({
          value,
          setValue: (next) => session.change(field.key, next, 'select'),
          autoId: autoId ?? '',
        })}
      </div>
    );
  const wrap = (control: React.ReactNode, labelled = true) =>
    labelled ? (
      <div className="sd-table__column-filter">{control}</div>
    ) : (
      <div className="sd-table__column-filter" role="group" aria-label={ariaLabel}>
        {control}
      </div>
    );
  switch (column.type) {
    case 'string':
      return wrap(
        <SdInput
          {...named}
          {...operatorProps}
          placeholder={valueLabel ? undefined : title}
          model={typeof value === 'string' ? value : value == null ? '' : String(value)}
          onModelChange={(next) => typed(next ?? '')}
          onKeyupEnter={(next) => session.change(field.key, next ?? '', 'enter')}
          onSdBlur={(next) => session.change(field.key, next ?? '', 'blur')}
          onCleared={() => session.change(field.key, '', 'select')}
        />,
      );
    case 'number': {
      if (column.filter?.type === 'split-number') {
        const range = asRange(value);
        const set = (part: 'from' | 'to', next: unknown, edit: 'enter' | 'blur' | 'select') =>
          session.change(
            field.key,
            { ...range, from: range.from ?? null, to: range.to ?? null, [part]: next },
            edit,
          );
        return wrap(
          <span className="sd-table__split">
            <SdInputNumber
              {...shared}
              aria-label={ariaLabel + ': ' + t('core.component.query-bar.placeholder.from-number')}
              placeholder={t('core.component.query-bar.placeholder.from-number')}
              model={toNumber(range.from)}
              onModelChange={(next) => typed({ ...range, from: next })}
              onKeyupEnter={() =>
                set('from', asRange(readTableFilterField(field, session.draft)).from ?? null, 'enter')
              }
              onSdBlur={(next) => set('from', next, 'blur')}
            />
            <SdInputNumber
              {...shared}
              autoId={autoId ? autoId + '-to' : undefined}
              aria-label={ariaLabel + ': ' + t('core.component.query-bar.placeholder.to-number')}
              placeholder={t('core.component.query-bar.placeholder.to-number')}
              model={toNumber(range.to)}
              onModelChange={(next) => typed({ ...range, to: next })}
              onKeyupEnter={() =>
                set('to', asRange(readTableFilterField(field, session.draft)).to ?? null, 'enter')
              }
              onSdBlur={(next) => set('to', next, 'blur')}
            />
          </span>,
        );
      }
      return wrap(
        <SdInputNumber
          {...named}
          {...operatorProps}
          model={toNumber(value)}
          onModelChange={typed}
          onKeyupEnter={() => session.change(field.key, readTableFilterField(field, session.draft), 'enter')}
          onSdBlur={(next) => session.change(field.key, next, 'blur')}
          onCleared={() => session.change(field.key, null, 'select')}
        />,
      );
    }
    case 'boolean': {
      const option = column.option;
      const flag =
        value === true || value === 'true' || value === 1 || value === '1'
          ? true
          : value === false || value === 'false' || value === 0 || value === '0'
            ? false
            : null;
      return wrap(
        <SdSelect
          {...named}
          {...operatorProps}
          clearable
          items={booleanItems(option?.displayOnTrue || 'True', option?.displayOnFalse || 'False')}
          valueField="value"
          displayField="label"
          placeholder="—"
          model={flag as never}
          onModelChange={(next) => session.change(field.key, next, 'select')}
        />,
      );
    }
    case 'date':
    case 'datetime':
    case 'time': {
      const kind = column.filter?.type ?? 'daterange';
      if (kind === 'date')
        return wrap(
          <SdDate
            {...shared}
            {...operatorProps}
            model={(value as string) ?? null}
            onModelChange={(next) => session.change(field.key, next, 'select')}
          />,
          false,
        );
      const range = asRange(value);
      if (kind === 'split-date')
        return wrap(
          <span className="sd-table__split">
            <SdDate
              {...shared}
              model={(range.from as string) ?? null}
              onModelChange={(next) =>
                session.change(field.key, { from: next, to: range.to ?? null }, 'select')
              }
            />
            <SdDate
              {...shared}
              autoId={autoId ? autoId + '-to' : undefined}
              model={(range.to as string) ?? null}
              onModelChange={(next) =>
                session.change(field.key, { from: range.from ?? null, to: next }, 'select')
              }
            />
          </span>,
          false,
        );
      return wrap(
        <SdDateRange
          {...shared}
          {...operatorProps}
          model={{ from: (range.from as string) ?? null, to: (range.to as string) ?? null }}
          onModelChange={(next) =>
            session.change(field.key, { from: next?.from ?? null, to: next?.to ?? null }, 'select')
          }
        />,
        false,
      );
    }
    case 'values':
    case 'lazy-values':
      return wrap(
        <ValuesControl
          session={session}
          field={field}
          size={size}
          label={valueLabel}
          ariaLabel={ariaLabel}
          autoId={autoId}
          option={column.option as never}
          lazy={column.type === 'lazy-values'}
          {...operatorProps}
        />,
      );
  }
}

/** The search bar: the keyword, the fields of `filter.search`, then the filter buttons. */
export function TableSearchBar({
  session,
  autoId,
  mobile,
  end,
}: {
  session: TableFilterSession;
  autoId: string;
  /** Content of the application after the buttons. */
  end?: React.ReactNode;
  /** Above phone cards. Every edit applies there, so it has no buttons. */
  mobile?: boolean;
}) {
  const { t } = useSdI18n();
  const placeholder = session.search?.placeholder || t('core.component.table.quick-search.placeholder');
  return (
    <div
      className="sd-table__search-bar"
      role="search"
      aria-label={placeholder}
      data-mobile={mobile || undefined}
    >
      {session.keyword && (
        <div className="sd-table__keyword">
          <SdSearchField
            ariaLabel={placeholder}
            placeholder={placeholder}
            model={session.draft.search.term}
            clearable
            clearLabel={t('core.component.table.quick-search.clear')}
            autoId={autoId ? autoId + '-search' : undefined}
            onModelChange={session.typeTerm}
            onCleared={session.clearTerm}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              session.submit();
            }}
          />
        </div>
      )}
      {session.rowFields.map((field) => (
        <div key={field.key} className="sd-table__search-field" data-field={field.field}>
          <SearchFieldControl
            session={session}
            field={field}
            autoId={autoId ? `${autoId}-search-${field.field}` : undefined}
          />
        </div>
      ))}
      {!mobile && <FilterActions actions={session.actions} autoId={autoId || undefined} />}
      {end && <div className="sd-table__search-right">{end}</div>}
    </div>
  );
}
