// Adapted from SDCoreJS Angular v19 at 085d4788d (services/table-filter/table-filter-session.ts), MIT.
// React keeps the typed values in state and passes every next value explicitly; there is no register.
import { useEffect, useRef, useState } from 'react';
import type { Operator } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../../core/index.js';
import { useOptionalSdServices } from '../../../../services/provider.js';
import { useSdDateTime } from '../../../../services/date-time/index.js';
import type { FilterActionsHost } from '../../../query-bar/src/filter-actions.js';
import { leafColumns } from '../table-layout.js';
import type { SdTableColumnNormal, SdTableFilterRequest, SdTableOption } from '../table.types.js';
import {
  copyTableFilterField,
  copyTableFilterState,
  isTableSavedFilter,
  readTableFilterField,
  readTableSavedFilter,
  runTableFilterCallbacks,
  searchOffBar,
  sameTableFilterField,
  serializeTableSavedFilter,
  tableFilterFields,
  tableSavedFiltersStorageKey,
  type TableFilterField,
  type TableFilterState,
  type TableFilterView,
} from './filter-fields.js';
import { initialSearchValue, isSearchValueComplete } from './filter-request.js';
import { cloneFilterValue, isEmptyFilterValue, sameFilterValue, type FilterDates } from './filter-value.js';
import type { SdTableOptionFilter, SdTableSearchValue } from './filter.types.js';

/** How the user finished a value: picked (or cleared) it, pressed Enter, or left the field. */
export type TableFilterEdit = 'select' | 'enter' | 'blur';

/** The filter part of a request. */
export const filterStateOf = <T>(request: SdTableFilterRequest<T>): TableFilterState => ({
  search: request.search ?? { term: '', filters: {} },
  columnFilter: request.rawColumnFilter as Record<string, unknown>,
  columnOperator: request.columnOperator as Record<string, Operator>,
});

/** The values when the table opens or "Clear filters" resets: field and column defaults. */
export function tableFilterDefaults<T>(option: SdTableOption<T>): TableFilterState {
  const filter = option.filter;
  const state: TableFilterState = { search: { term: '', filters: {} }, columnFilter: {}, columnOperator: {} };
  if (filter?.disabled) return state;
  if (filter?.search) state.search = initialSearchValue(filter.search);
  for (const { field, filter: own } of leafColumns(option.columns)) {
    if (own?.disabled) continue;
    if (own?.default !== undefined) state.columnFilter[field] = cloneFilterValue(own.default);
    if (own?.operator?.default) state.columnOperator[field] = own.operator.default;
  }
  return state;
}

/**
 * The filter form on screen: phone cards have their own, then the choice of the user, then `filter.mode`. A stored
 * query bar gives way when a required field cannot go on it: the table could never read.
 */
export function tableViewOf<T>(
  { filter }: SdTableOption<T>,
  stored: SdTableOptionFilter['mode'],
  cards: boolean,
): TableFilterView {
  if (cards) return 'mobile';
  const own = filter?.modeSelectable === false ? undefined : stored;
  const blocked =
    own === 'query-bar' &&
    !!filter?.search?.filters?.some(
      (item) =>
        item.required && !item.hidden && !item.disabled && !!searchOffBar(item, filter.queryBar?.exclude),
    );
  const mode = own && !blocked ? own : filter?.mode;
  return mode === 'query-bar' ? 'query-bar' : 'search-bar';
}

/** Every filter of the table, for one filter form and the columns on screen. */
export const tableFieldsOf = <T>(
  option: SdTableOption<T>,
  view: TableFilterView,
  shown: readonly SdTableColumnNormal<T>[],
) =>
  tableFilterFields({
    filter: option.filter as SdTableOptionFilter | undefined,
    columns: leafColumns(option.columns) as unknown as SdTableColumnNormal[],
    view,
    shownColumn: (field) => shown.some((column) => column.field === field),
  });

const nothing: ReadonlySet<string> = new Set();
/** `off`: fields of `filter.search` the user just turned off in the setup. */
const isUnplaced = (field: TableFilterField, off = nothing) =>
  !field.required && !field.appOwned && (!field.placed || (field.kind === 'search' && off.has(field.field)));

/** The part of `state` the filter form can show: filters without a place return to their default. */
export function withoutUnplaced(
  state: TableFilterState,
  fields: readonly TableFilterField[],
  defaults: TableFilterState,
  dates?: FilterDates,
  off?: ReadonlySet<string>,
) {
  const next = copyTableFilterState(state);
  const dropped = fields.filter(
    (field) => isUnplaced(field, off) && !sameTableFilterField(field, state, defaults, dates),
  );
  for (const field of dropped) copyTableFilterField(field, next, defaults);
  return { next, dropped };
}

function sameState(left: TableFilterState, right: TableFilterState, dates: FilterDates) {
  const same = (a: Record<string, unknown>, b: Record<string, unknown>) =>
    [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) =>
      sameFilterValue(a[key], b[key], { dates }),
    );
  return (
    left.search.term === right.search.term &&
    same(left.search.filters, right.search.filters) &&
    same(left.columnFilter, right.columnFilter) &&
    same(left.columnOperator, right.columnOperator)
  );
}

export interface TableFilterSessionArgs<T> {
  option: SdTableOption<T>;
  view: TableFilterView;
  fields: readonly TableFilterField[];
  defaults: TableFilterState;
  /** Search fields the user turned on or off in the setup. */
  visible: Readonly<Record<string, boolean>>;
  applied: TableFilterState;
  /** A new object when the table starts over: the typed values follow the applied ones. */
  origin: object;
  /** Store applied values. `read`: read data with them now. */
  write: (next: TableFilterState, read: boolean) => void;
  /** How many reads the application asked for (setFilter, reload). */
  reads: () => number;
}

export interface TableSearchFieldView {
  field: TableFilterField & { kind: 'search' };
}

/** The filter session of one table: the typed values, and when they become the applied ones. */
export function useTableFilter<T>({
  option,
  view,
  fields,
  defaults,
  visible,
  applied,
  origin,
  write,
  reads,
}: TableFilterSessionArgs<T>) {
  const { t } = useSdI18n();
  // The dropped-filters notice needs SdServicesProvider; the table works without it.
  const notify = useOptionalSdServices()?.notify;
  const dateTime = useSdDateTime();
  const dates: FilterDates = dateTime;
  const filter = option.filter;
  const search = filter?.disabled ? undefined : filter?.search;
  const keyword = !!search && !search.hideTerm;

  const [draftState, setDraftState] = useState(() => copyTableFilterState(applied));
  const draft = useRef(draftState);
  const appliedRef = useRef(applied);
  appliedRef.current = applied;
  const reported = useRef(copyTableFilterState(applied));
  const [errors, setErrorState] = useState<ReadonlySet<string>>(new Set());
  const errorsRef = useRef(errors);
  const [started, setStarted] = useState(origin);
  if (started !== origin) {
    // A new option forgets the values of the old one.
    setStarted(origin);
    const fresh = copyTableFilterState(applied);
    draft.current = fresh;
    reported.current = copyTableFilterState(applied);
    setDraftState(fresh);
    setErrorState(new Set());
  }

  function put(next: TableFilterState) {
    draft.current = next;
    setDraftState(next);
  }
  /** `next` becomes the typed values without being a user edit: callbacks treat changed fields as reported. */
  function take(next: TableFilterState) {
    const before = draft.current;
    const after = cloneFilterValue(next);
    const mark = copyTableFilterState(reported.current);
    for (const field of fields) {
      const changed =
        !sameFilterValue(readTableFilterField(field, before), readTableFilterField(field, after), {
          type: field.type,
          dates,
        }) ||
        (field.kind === 'column' && before.columnOperator[field.field] !== after.columnOperator[field.field]);
      if (changed) copyTableFilterField(field, mark, after);
    }
    reported.current = mark;
    put(after);
  }
  function runCallbacks(changed: readonly TableFilterField[]): boolean {
    const before = reads();
    const previous = reported.current;
    const mark = copyTableFilterState(previous);
    const current = cloneFilterValue(draft.current);
    for (const field of changed) copyTableFilterField(field, mark, current);
    reported.current = mark;
    runTableFilterCallbacks({
      fields: changed,
      previous,
      next: draft.current,
      operatorChange: filter?.operatorChange as
        ((column?: SdTableColumnNormal, operator?: Operator) => void) | undefined,
      dates,
    });
    return reads() !== before;
  }

  const same = (field: TableFilterField, left: TableFilterState, right: TableFilterState) =>
    sameTableFilterField(field, left, right, dates);
  const isChanged = (field: TableFilterField) =>
    !same(field, draftState, defaults) || !same(field, applied, defaults);

  // Search fields of the row: every field but hidden ones. A field that is off shows while it differs from its default.
  const searchFields = fields.filter(
    (field): field is TableFilterField & { kind: 'search' } => field.kind === 'search' && !field.item.hidden,
  );
  // A phone has room for the choices the table cannot read without.
  const rowFields =
    view === 'mobile'
      ? searchFields.filter(
          ({ required, item }) => required && (item.type === 'values' || item.type === 'lazy-values'),
        )
      : searchFields.filter(
          (field) =>
            field.required ||
            (visible[field.field] ?? !field.item.invisible) ||
            (isChanged(field) && !(field.appOwned && !field.item.invisible)),
        );
  const row =
    !!filter &&
    !filter.disabled &&
    view === 'search-bar' &&
    (keyword || !!filter.savedFilters || rowFields.length > 0);
  const applyOn: 'commit' | 'search' =
    view === 'mobile' || (view === 'search-bar' && !row) ? 'commit' : (filter?.applyOn ?? 'commit');
  const active =
    (keyword && (!!draftState.search.term.trim() || !!applied.search.term)) ||
    fields.some((field) => !field.required && !field.appOwned && isChanged(field));
  const pending =
    (keyword && draftState.search.term.trim() !== applied.search.term) ||
    fields.some((field) => !same(field, draftState, applied));
  const complete = isSearchValueComplete(search, draftState.search);
  const valid = !errors.size && complete;
  const searchValid = isSearchValueComplete(search, applied.search);

  function apply(options: { read: boolean; term?: boolean }, mode = applyOn) {
    const current = appliedRef.current;
    const next = copyTableFilterState(draft.current);
    if (mode === 'commit') {
      for (const field of fields)
        if (errorsRef.current.has(field.key)) copyTableFilterField(field, next, current);
      // Text in the keyword field waits for Enter. On the query bar the keyword is a chip, made on Enter.
      if (!options.term && view !== 'query-bar') next.search.term = current.search.term;
    }
    next.search.term = next.search.term.trim();
    if (options.term && draft.current.search.term !== next.search.term)
      put({ ...draft.current, search: { ...draft.current.search, term: next.search.term } });
    commitWrite(next, options.read);
  }
  function commitWrite(next: TableFilterState, read: boolean) {
    if (!read && sameState(next, appliedRef.current, dates)) return;
    appliedRef.current = next;
    write(next, read);
  }
  function submit() {
    const ready =
      applyOn === 'commit'
        ? isSearchValueComplete(search, draft.current.search)
        : !errorsRef.current.size && isSearchValueComplete(search, draft.current.search);
    if (ready) apply({ read: true, term: true });
  }
  function clear() {
    const current = appliedRef.current;
    const next = cloneFilterValue(defaults);
    for (const field of fields) {
      if (field.appOwned) copyTableFilterField(field, next, current);
      else if (field.required)
        copyTableFilterField(
          field,
          next,
          isEmptyFilterValue(readTableFilterField(field, draft.current)) ? current : draft.current,
        );
    }
    if (!keyword) next.search.term = current.search.term;
    take(next);
    commitWrite(copyTableFilterState(next), true);
    filter?.onClearFilter?.();
  }

  // The form or the effective applyOn changed: unapplied text has no field to stay in.
  const seen = useRef({ view, applyOn });
  useEffect(() => {
    const before = seen.current;
    seen.current = { view, applyOn };
    if (before.view === view && before.applyOn === applyOn) return;
    const viewChanged = before.view !== view;
    if (viewChanged) setErrors(new Set());
    if (before.applyOn !== applyOn || (viewChanged && applyOn === 'commit')) take(appliedRef.current);
    if (!viewChanged) return;
    const { next, dropped } = withoutUnplaced(appliedRef.current, fields, defaults, dates);
    const draftNext = withoutUnplaced(draft.current, fields, defaults, dates).next;
    if (!dropped.length) return;
    take(draftNext);
    commitWrite(next, true);
    announce(dropped);
    // Only a change of form or applyOn settles the values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, applyOn]);

  function announce(dropped: readonly TableFilterField[]) {
    if (!dropped.length) return;
    notify?.info(
      t('core.component.table.filters-dropped', {
        titles: [...new Set(dropped.map((f) => f.title))].join(', '),
      }),
    );
  }
  function setErrors(keys: ReadonlySet<string>) {
    const current = errorsRef.current;
    if (current.size === keys.size && [...keys].every((key) => current.has(key))) return;
    errorsRef.current = keys;
    setErrorState(keys);
  }

  const savedKey = view !== 'mobile' && !filter?.disabled ? filter?.savedFilters?.key : undefined;
  const scope = { fields, term: keyword };
  const actions: FilterActionsHost = {
    applyOn,
    active,
    canClear: active,
    pending,
    valid,
    clearable: true,
    saved: savedKey
      ? {
          storageKey: tableSavedFiltersStorageKey(savedKey),
          isRecord: isTableSavedFilter,
          content: () => ({ value: serializeTableSavedFilter(draft.current, scope) }),
          apply: (record) => {
            const saved = readTableSavedFilter(String(record['value']), scope, {
              defaults,
              current: draft.current,
            });
            if (!saved) return;
            const { next, dropped } = withoutUnplaced(saved, fields, defaults, dates);
            put(next);
            runCallbacks(fields);
            commitWrite(copyTableFilterState(next), true);
            announce(dropped);
          },
        }
      : undefined,
    submit,
    clear,
  };

  return {
    fields,
    announce,
    /**
     * The setup changed. Conditions without a place in `next` go back to their default. `next` holds the fields as they
     * will be, so the change needs one read.
     */
    settle(next: readonly TableFilterField[], off: ReadonlySet<string>) {
      const typed = withoutUnplaced(draft.current, next, defaults, dates, off);
      const placed = withoutUnplaced(appliedRef.current, next, defaults, dates, off);
      const dropped = next.filter((field) => typed.dropped.includes(field) || placed.dropped.includes(field));
      if (!dropped.length) return;
      take(typed.next);
      if (placed.dropped.length) commitWrite(placed.next, true);
      announce(dropped);
    },
    /** Values from a link. The caller stores and reads them. */
    restore(next: TableFilterState) {
      take(next);
      appliedRef.current = copyTableFilterState(next);
    },
    draft: draftState,
    defaults,
    keyword,
    search,
    row,
    rowFields,
    applyOn,
    active,
    pending,
    valid,
    complete,
    searchValid,
    errors,
    actions,
    setErrors,
    /** Typing in a field: not finished yet. */
    type(next: TableFilterState) {
      put(next);
    },
    /** Text of the keyword field. Not the keyword until Enter or Search. */
    typeTerm(term: string) {
      put({ ...draft.current, search: { ...draft.current.search, term } });
    },
    clearTerm() {
      put({ ...draft.current, search: { ...draft.current.search, term: '' } });
      if (applyOn === 'commit') apply({ read: true, term: true });
    },
    /** The user finished the value of one filter: callbacks, then apply as `applyOn` says. */
    change(key: string, value: unknown, edit: TableFilterEdit) {
      const field = fields.find((item) => item.key === key);
      if (!field) return;
      const next = copyTableFilterState(draft.current);
      (field.kind === 'search' ? next.search.filters : next.columnFilter)[field.field] = value;
      put(next);
      if (errorsRef.current.has(key)) return;
      const asked = runCallbacks([field]);
      if (applyOn === 'commit') apply({ read: asked || edit !== 'blur' });
      else if (edit === 'enter') submit();
    },
    changeOperator(field: string, operator: Operator | undefined) {
      if (!operator) return;
      put({ ...draft.current, columnOperator: { ...draft.current.columnOperator, [field]: operator } });
      const changed = fields.filter((item) => item.key === `column:${field}`);
      const asked = runCallbacks(changed);
      // A new operator changes the meaning of the value: read again, unless the field is empty.
      const read = asked || changed.some((item) => !same(item, draft.current, appliedRef.current));
      if (applyOn === 'commit') apply({ read });
    },
    /** The query bar hands back every typed value after an edit. `wait`: Search follows at once. */
    replace(next: TableFilterState, options: { wait?: boolean } = {}) {
      put(next);
      const asked = runCallbacks(fields);
      if (options.wait || applyOn === 'search') return;
      const changed =
        fields.some((field) => !same(field, next, appliedRef.current)) ||
        next.search.term !== appliedRef.current.search.term;
      apply({ read: asked || changed, term: true });
    },
    /** A sheet of a phone hands back every value. What the application holds stays, and the typed keyword as well. */
    applySheet(next: TableFilterState) {
      const after = copyTableFilterState(next);
      for (const field of fields) if (field.appOwned) copyTableFilterField(field, after, draft.current);
      after.search.term = draft.current.search.term;
      put(after);
      runCallbacks(fields);
      apply({ read: true });
    },
    submit,
    clear,
    /** Before a read asked by the reload button (`byUser`) or `reload()`. Writes unapplied values, never reads. */
    flush(byUser: boolean) {
      const waiting = applyOn === 'search';
      if (waiting && (!byUser || !valid)) return;
      apply({ read: false, term: waiting });
    },
    /** `clearFilter()`: everything back to its default, required fields included. */
    reset() {
      const next = cloneFilterValue(defaults);
      take(next);
      commitWrite(copyTableFilterState(next), true);
    },
    /** `setFilter()`: what is passed replaces the typed and the applied values, and reads once. */
    set(value: { columnFilter?: Record<string, unknown>; search?: Partial<SdTableSearchValue> } = {}) {
      const current = appliedRef.current;
      const { term, filters } = value.search ?? {};
      const appliedNext: TableFilterState = {
        search: {
          term: term ?? current.search.term,
          filters: filters ? { ...filters } : current.search.filters,
        },
        columnFilter: value.columnFilter ? { ...value.columnFilter } : {},
        columnOperator: current.columnOperator,
      };
      take({
        search: {
          term: term === undefined ? draft.current.search.term : appliedNext.search.term,
          filters: filters === undefined ? draft.current.search.filters : appliedNext.search.filters,
        },
        columnFilter: appliedNext.columnFilter,
        columnOperator: draft.current.columnOperator,
      });
      commitWrite(appliedNext, true);
    },
  };
}

export type TableFilterSession = ReturnType<typeof useTableFilter>;
