// Adapted from SDCoreJS Angular v19 at f10b97102 (components/table/src/components/filter/mobile-filter and
// mobile-toolbar), MIT.
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Operator } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { SdCheckbox } from '../../../forms/checkbox/index.js';
import { SdRadio } from '../../../forms/radio/index.js';
import { SdSearchField } from '../../../forms/search-field/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { SdButton } from '../../button/index.js';
import { GlyphChevronDown, GlyphChevronRight, GlyphSlidersHorizontal } from '../../icon/src/lucide.js';
import { SdOperatorGroup } from '../../operator/index.js';
import { resolveOperator } from '../../operator/src/operator-adapter.js';
import { useValueItems } from '../../query-bar/src/chip-editor.js';
import { queryChipValueText, useQueryChipLabels } from '../../query-bar/src/query-bar-chip-text.js';
import { SD_QUERY_NO_DATA_OPERATORS, type SdQueryField } from '../../query-bar/src/query-bar.model.js';
import {
  ColumnFilterControl,
  SearchFieldControl,
  type FilterControlSession,
} from './filter/filter-controls.js';
import {
  copyTableFilterField,
  copyTableFilterState,
  readTableFilterField,
  type TableFilterState,
} from './filter/filter-fields.js';
import { tableFilterToQuery, type TableQueryContext } from './filter/filter-query.js';
import { fieldValue } from './filter/filter-request.js';
import {
  clearMobileFilter,
  isMobileFilterActive,
  isMobileFilterClearable,
  type MobileFilterItem,
} from './filter/mobile-filter.js';
import type { TableFilterSession } from './filter/use-table-filter.js';
import { TableSheet, useSheet } from './table-sheet.js';

/** What a filter says now: "Mới +2", "01/10 – 31/10/2026", or the operator when there is no value. */
function useSummaries(state: TableFilterState, context: TableQueryContext) {
  const i18n = useSdI18n();
  const dates = useSdDateTime();
  const { filters } = useMemo(() => tableFilterToQuery(state, context), [state, context]);
  const labels = useQueryChipLabels(context.fields, filters);
  return (item: MobileFilterItem) => {
    if (!item.source || !isMobileFilterActive({ ...item, disabled: false }, state, context)) return '';
    const filter = filters.find((entry) => 'field' in entry && entry.field === item.key);
    if (!filter) return '';
    const operator = filter.operator as Operator;
    return SD_QUERY_NO_DATA_OPERATORS.includes(operator)
      ? resolveOperator(operator, i18n.t).label
      : queryChipValueText(filter, item.query, {
          t: i18n.t as never,
          toFormat: (value, format) => dates.toFormat(value as Date, format),
          labels: labels.get(item.key),
        });
  };
}

type Item = Record<string, unknown>;
/** Items that match the text. The server answers for `lazy-values`, 300 ms after the last key. */
function useFoundItems(query: SdQueryField, text: string): readonly Item[] {
  const search = query.type === 'lazy-values' ? query.option.search : undefined;
  const [found, setFound] = useState<readonly Item[]>([]);
  const first = useRef(true);
  useEffect(() => {
    if (!search) return;
    let active = true;
    const timer = setTimeout(
      () => {
        first.current = false;
        Promise.resolve()
          .then(() => search({ type: 'SEARCH', searchText: text } as never))
          .then((list) => active && setFound(Array.isArray(list) ? (list as Item[]) : []))
          .catch(() => active && setFound([]));
      },
      first.current ? 0 : 300,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, text]);
  return found;
}
const none: readonly unknown[] = [];
/** The values of a filter as a list in the sheet: one tap less than a select. */
function OptionList({
  item,
  query,
  session,
  known,
  autoId,
}: {
  item: MobileFilterItem;
  query: SdQueryField & { type: 'values' | 'lazy-values' };
  session: FilterControlSession;
  known?: ReadonlyMap<unknown, string>;
  autoId?: string;
}) {
  const { t } = useSdI18n();
  const [text, setText] = useState('');
  const lazy = query.type === 'lazy-values';
  const loaded = useValueItems(query);
  const found = useFoundItems(query, text);
  const { valueField, displayField } = query.option;
  const value = readTableFilterField(item.field, session.draft);
  const multiple = item.source?.shape === 'multi';
  const selected = Array.isArray(value)
    ? value
    : value === null || value === undefined || value === ''
      ? none
      : [value];
  const all = ((lazy ? found : loaded) as readonly Item[]).map((entry) => ({
    value: fieldValue(entry, valueField),
    label: String(fieldValue(entry, displayField) ?? ''),
  }));
  // A page of a server search may not have the values that are on.
  const missing = lazy ? selected.filter((entry) => !all.some((option) => option.value === entry)) : none;
  const options = [
    ...missing.map((entry) => ({ value: entry, label: known?.get(entry) ?? String(entry) })),
    ...all,
  ];
  const term = text.trim().toLocaleLowerCase();
  const shown =
    lazy || !term ? options : options.filter(({ label }) => label.toLocaleLowerCase().includes(term));
  const set = (next: unknown) => session.change(item.key, next, 'select');
  return (
    <>
      {(lazy || options.length > 8) && (
        <SdSearchField
          ariaLabel={t('core.component.table.mobile.search-options')}
          placeholder={t('core.component.table.mobile.search-options')}
          model={text}
          clearable
          autoId={autoId && autoId + '-search'}
          onModelChange={setText}
        />
      )}
      {multiple ? (
        <div className="sd-table-sheet__options" role="group" aria-label={item.label}>
          {shown.map((option, index) => (
            <SdCheckbox
              key={String(option.value)}
              label={option.label}
              model={selected.includes(option.value)}
              autoId={autoId && autoId + '-option-' + index}
              onModelChange={(on) =>
                set([...selected.filter((entry) => entry !== option.value), ...(on ? [option.value] : [])])
              }
            />
          ))}
        </div>
      ) : (
        <div className="sd-table-sheet__options">
          <SdRadio
            placeholder={item.label}
            display="column"
            items={shown}
            valueField="value"
            displayField="label"
            model={(selected[0] ?? null) as string | null}
            autoId={autoId && autoId + '-options'}
            onModelChange={set}
          />
        </div>
      )}
    </>
  );
}

/** One filter with its operator and its value, on a copy of the applied values. */
function FilterField({
  item,
  session,
  known,
  autoId,
}: {
  item: MobileFilterItem;
  session: FilterControlSession;
  known?: ReadonlyMap<unknown, string>;
  autoId?: string;
}) {
  const { t } = useSdI18n();
  const { field, query, source } = item;
  const operators = (query?.operators ?? []) as Operator[];
  const operator =
    source && ((field.kind === 'column' && session.draft.columnOperator[field.field]) || source.operator);
  const choice = operators.length > 1;
  const condition = source && (
    <SdOperatorGroup
      label={choice ? t('core.component.table.mobile.condition') : undefined}
      model={operator}
      operators={operators}
      autoId={autoId && autoId + '-operator'}
      onModelChange={(next) => session.changeOperator(field.field, next)}
    />
  );
  if (operator && SD_QUERY_NO_DATA_OPERATORS.includes(operator))
    return <div className="sd-table-sheet__field">{condition}</div>;
  if (query?.type === 'values' || query?.type === 'lazy-values')
    return (
      <div className="sd-table-sheet__field">
        {condition}
        <OptionList item={item} query={query} session={session} known={known} autoId={autoId} />
      </div>
    );
  if (query?.type === 'boolean') {
    const flag = source!.shape === 'flag';
    return (
      <div className="sd-table-sheet__field">
        {condition}
        <div className="sd-table-sheet__options">
          <SdRadio
            placeholder={item.label}
            display="column"
            items={[
              {
                value: flag ? '1' : true,
                label: query.trueLabel ?? t('core.component.query-bar.boolean.true'),
              },
              {
                value: flag ? '0' : false,
                label: query.falseLabel ?? t('core.component.query-bar.boolean.false'),
              },
            ]}
            valueField="value"
            displayField="label"
            model={(readTableFilterField(field, session.draft) ?? null) as string | null}
            autoId={autoId && autoId + '-options'}
            onModelChange={(next) => session.change(item.key, next, 'select')}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="sd-table-sheet__field">
      {condition}
      {field.kind === 'search' ? (
        <SearchFieldControl session={session} field={field} autoId={autoId} hideLabel />
      ) : (
        <ColumnFilterControl
          session={session}
          column={field.column}
          autoId={autoId}
          size="md"
          valueLabel={choice ? t('core.component.table.mobile.value') : undefined}
          hideOperator={!!condition}
        />
      )}
    </div>
  );
}

/** The controls of the search bar and the header work on the values of a sheet, not on the ones of the table. */
function workingSession(
  fields: FilterControlSession['fields'],
  draft: TableFilterState,
  setDraft: (next: TableFilterState) => void,
): FilterControlSession {
  return {
    fields,
    draft,
    type: setDraft,
    change(key, value) {
      const field = fields.find((item) => item.key === key);
      if (!field) return;
      const next = copyTableFilterState(draft);
      (field.kind === 'search' ? next.search.filters : next.columnFilter)[field.field] = value;
      setDraft(next);
    },
    changeOperator(field, operator) {
      if (!operator) return;
      const next = copyTableFilterState(draft);
      next.columnOperator[field] = operator;
      setDraft(next);
    },
  };
}

export interface MobileFilterArgs {
  session: TableFilterSession;
  context: TableQueryContext;
  items: readonly MobileFilterItem[];
  /** The values the table filters with. */
  applied: TableFilterState;
  owner: RefObject<HTMLElement | null>;
  autoId: string;
  /** The sort chip. */
  sort?: ReactNode;
}
/** Under the search on a phone: all filters, the sort, and one chip for each filter. */
export function MobileFilterChips({
  session,
  context,
  items,
  applied,
  owner,
  autoId,
  sort,
}: MobileFilterArgs) {
  const { t } = useSdI18n();
  const id = autoId && autoId + '-mobile-filter';
  const [draft, setDraft] = useState(applied);
  /** The filter that is open: from its chip, or from the list of the full sheet. */
  const [chosen, setChosen] = useState<{ key: string; alone: boolean }>();
  const item = items.find(({ key }) => key === chosen?.key);
  const alone = !!chosen?.alone;
  /** In the list of all filters, one step down. */
  const inside = !!item && !alone;
  const list = useRef<HTMLUListElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  /** The button that was pressed went away. The title says where the user is now. */
  const focusTitle = () => requestAnimationFrame(() => title.current?.focus());
  function goBack() {
    if (!inside) return false;
    setChosen(undefined);
    // The row the user came from takes the focus again.
    requestAnimationFrame(() =>
      list.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(item.key)}"]`)?.focus(),
    );
    return true;
  }
  const sheet = useSheet(owner, goBack);
  const summary = useSummaries(applied, context);
  const draftSummary = useSummaries(draft, context);
  const active = (state: TableFilterState) =>
    items.filter((entry) => isMobileFilterActive(entry, state, context));
  const count = active(applied).length;
  const draftActive = active(draft);
  function show(key?: string) {
    setDraft(copyTableFilterState(applied));
    setChosen(key === undefined ? undefined : { key, alone: true });
    sheet.show();
  }
  function apply() {
    let next = draft;
    if (item && alone) {
      next = copyTableFilterState(applied);
      copyTableFilterField(item.field, next, draft);
    }
    sheet.hide(() => session.applySheet(next));
  }
  const clear = (targets: readonly MobileFilterItem[]) => {
    setDraft(
      targets
        .filter(isMobileFilterClearable)
        .reduce((state, entry) => clearMobileFilter(entry, state), draft),
    );
    focusTitle();
  };
  // Only while there is something to clear.
  const clearable = (item ? draftActive.filter(({ key }) => key === item.key) : draftActive).some(
    isMobileFilterClearable,
  );
  const working = workingSession(session.fields, draft, setDraft);
  const chips = items.filter(({ source }) => source);
  const nameOf = ({ field }: MobileFilterItem) => field.field;
  const known = useQueryChipLabels(
    context.fields,
    useMemo(() => tableFilterToQuery(draft, context).filters, [draft, context]),
  );
  return (
    <>
      <div className="sd-table__chips" role="toolbar" aria-label={t('core.component.table.filter')}>
        <button
          type="button"
          className="sd-table__chip"
          aria-haspopup="dialog"
          data-autoid={id || undefined}
          onClick={() => show()}
        >
          <GlyphSlidersHorizontal aria-hidden="true" />
          {t('core.component.table.filter')}
          {count > 0 && (
            <>
              <span className="sd-table__chip-count" aria-hidden="true">
                {count}
              </span>{' '}
              <span className="sd-table__live">
                {t('core.component.table.mobile.filter-count', { count })}
              </span>
            </>
          )}
        </button>
        {sort}
        {chips.length > 0 && <span className="sd-table__chip-divider" aria-hidden="true" />}
        {chips.map((entry) => {
          const text = summary(entry);
          return (
            <button
              key={entry.key}
              type="button"
              className="sd-table__chip"
              data-active={!!text || undefined}
              aria-haspopup={entry.disabled ? undefined : 'dialog'}
              aria-disabled={entry.disabled || undefined}
              data-autoid={id ? id + '-' + nameOf(entry) : undefined}
              onClick={() => !entry.disabled && show(entry.key)}
            >
              <span className="sd-table__chip-text">{text ? entry.label + ': ' + text : entry.label}</span>
              {!entry.disabled && <GlyphChevronDown aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <TableSheet
        sheet={sheet}
        title={item?.label ?? t('core.component.table.filter')}
        titleRef={title}
        note={
          !item && draftActive.length > 0
            ? t('core.component.table.mobile.filter-count', { count: draftActive.length })
            : undefined
        }
        onBack={inside ? goBack : undefined}
        action={
          clearable && (
            <SdButton
              type="text"
              color="primary"
              size="sm"
              title={t(item ? 'core.component.table.mobile.clear-field' : 'core.component.query-bar.clear')}
              autoId={id && id + (item ? '-clear' : '-clear-all')}
              onClick={() => clear(item ? [item] : items)}
            />
          )
        }
        autoId={id && id + '-sheet'}
        // The same two places on both levels, in reach of the thumb. Apply takes the edits of all filters.
        footer={
          <>
            {/* One button for both, so that it takes a double tap on Back for one tap and does not cancel as well. */}
            <SdButton
              type="outline"
              title={t(inside ? 'core.common.back' : 'core.common.cancel')}
              autoId={id && id + (inside ? '-back' : '-cancel')}
              onClick={() => (inside ? goBack() : sheet.hide())}
            />
            <SdButton
              type="fill"
              color="primary"
              title={t('core.component.table.apply')}
              autoId={id && id + '-apply'}
              onClick={apply}
            />
          </>
        }
      >
        {item ? (
          <FilterField
            key={item.key}
            item={item}
            session={working}
            known={known.get(item.key)}
            autoId={id && id + '-' + nameOf(item)}
          />
        ) : (
          <ul className="sd-table-sheet__list" ref={list}>
            {items.map((entry) => {
              const text = draftSummary(entry);
              return (
                <li key={entry.key}>
                  <button
                    type="button"
                    className="sd-table-sheet__item"
                    data-key={entry.key}
                    data-active={isMobileFilterActive(entry, draft, context) || undefined}
                    aria-disabled={entry.disabled || undefined}
                    data-autoid={id ? id + '-row-' + nameOf(entry) : undefined}
                    onClick={() => {
                      if (entry.disabled) return;
                      setChosen({ key: entry.key, alone: false });
                      focusTitle();
                    }}
                  >
                    <span className="sd-table-sheet__item-text">
                      <span>{entry.label}</span>
                      {entry.source && <span>{text || t('core.component.query-bar.all')}</span>}
                    </span>
                    {!entry.disabled && <GlyphChevronRight aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </TableSheet>
    </>
  );
}
