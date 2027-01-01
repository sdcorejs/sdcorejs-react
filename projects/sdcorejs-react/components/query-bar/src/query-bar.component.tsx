// Adapted from SDCoreJS Angular v19 at f10b97102 (components/query-bar/src/query-bar.component.ts and
// its chip, term-chip and field-picker subcomponents), MIT.
import {
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { GlyphFunnel, GlyphSearch, GlyphX } from '../../icon/src/lucide.js';
import type { Filter, Operator } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { resolveOperator } from '../../operator/src/operator-adapter.js';
import { sdPopoverMode, useAnchoredPopover } from '../../popup/src/popup-panel.js';
import { ChipEditor } from './chip-editor.js';
import { FilterActions, type FilterActionsHost } from './filter-actions.js';
import {
  chipNumberText,
  queryChipExtraCount,
  queryChipValueText,
  readChipNumber,
  useQueryChipLabels,
} from './query-bar-chip-text.js';
import {
  SD_QUERY_NO_DATA_OPERATORS,
  sdQueryAllowedOperators,
  sdQueryDefaultOperator,
  sdQueryFilterActive,
  sdQueryParts,
  sdSameQueryParts,
  type SdQuery,
  type SdQueryBarOption,
  type SdQueryField,
  type SdQueryLogic,
  type SdSavedFilter,
} from './query-bar.model.js';
import { isSavedQuery, sdSavedFiltersStorageKey, type SavedFilterRecord } from './saved-filters.storage.js';

export interface SdQueryBarRef<T = unknown> {
  /** The chips, logic and keyword being edited. */
  readonly query: SdQuery<T>;
  /** Typed values differ from the applied query. */
  pending(): boolean;
  /** Required fields without a value. */
  invalidFields(): SdQueryField[];
  /** Start another chip of `field`. */
  addFilter(field: SdQueryField): void;
  removeFilter(index: number): void;
  /** Open the chip of `key`, or start one. */
  openField(key: string): void;
  /** Removes the chips. The button also clears the search and applies, or calls `onClearAll`. */
  clearAll(): void;
  /** Search: apply the chips and keyword. */
  applySearch(): void;
  setLogic(logic: SdQueryLogic): void;
  /** Moves the focus to it. */
  focus(): void;
}

export interface SdQueryBarProps<T = unknown> {
  option: SdQueryBarOption<T>;
  /** Controlled chips. Without it the bar keeps its own from `option.filters`, `logic` and `search`. */
  query?: SdQuery<T>;
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdQueryBarRef<T>>;
  /** Content after the buttons, for example a settings button. */
  end?: ReactNode;
  /**
   * @internal Used by sd-table: replaces the bar's own Search, Clear and saved filters, and is told of Enter.
   */
  host?: FilterActionsHost & { onEnter?: (next?: SdQuery<T>) => void };
}

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLocaleLowerCase();

const keyOf = (filter: Filter | undefined) => (filter && 'field' in filter ? String(filter.field) : '');
const emptyChip = (field: SdQueryField): Filter =>
  ({
    field: field.key,
    operator: sdQueryDefaultOperator(field),
    data: sdQueryDefaultOperator(field) === 'BETWEEN' ? { from: null, to: null } : null,
  }) as Filter;

/** Pinned and required fields (`required` implies `pinned`) always have a chip, first and in `fields` order. */
function withPinned(fields: readonly SdQueryField[], filters: readonly Filter[]): Filter[] {
  const keys = new Set(filters.map(keyOf));
  const missing = fields
    .filter((field) => (field.pinned || field.required) && !keys.has(String(field.key)))
    .map(emptyChip);
  return missing.length ? [...missing, ...filters] : [...filters];
}

function initialQuery<T>(option: SdQueryBarOption<T>): SdQuery<T> {
  return {
    filters: withPinned(option.fields, (option.filters ?? []) as Filter[]) as Filter<T>[],
    logic: option.logic ?? 'AND',
    ...(option.showSearch ? { search: option.search ?? '' } : {}),
  };
}

/** One input with the conditions as chips, the keyword, then the text being typed. */
export function SdQueryBar<T = unknown>(props: SdQueryBarProps<T>) {
  const { option, ref, end, host } = props;
  const { t, locale } = useSdI18n();
  const dates = useSdDateTime();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const autoId = option.autoId;
  const mode = option.mode ?? 'popover';
  const applyOn = host?.applyOn ?? option.applyOn ?? 'search';
  const showSearch = !!option.showSearch;
  const fields = option.fields;
  const fieldByKey = useMemo(() => new Map(fields.map((field) => [String(field.key), field])), [fields]);

  const [own, setOwn] = useState(() => initialQuery(option));
  const [applied, setApplied] = useState<SdQuery<T>>(() => initialQuery(option));
  const query = props.query ?? own;
  const filters = query.filters as Filter[];
  const logic = query.logic ?? 'AND';
  const term = showSearch ? (query.search ?? '') : '';
  const [text, setText] = useState('');
  const [listOpen, setListOpen] = useState(false);
  /** The highlighted row: set by typing or the arrow keys, none when the list opens on a click. */
  const [cursor, setCursor] = useState<number | null>(null);
  /** Index of the chip being edited, or the key of a field being added. */
  const [editing, setEditing] = useState<number | string | null>(null);
  const [inlineIndex, setInlineIndex] = useState<number | null>(null);
  /** Key of a text or number field being added on the bar (inline mode). */
  const [building, setBuilding] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | 'term' | null>(null);
  const [status, setStatus] = useState('');
  const labels = useQueryChipLabels(fields, filters);
  const focusNext = useRef<string | null>(null);

  useEffect(() => {
    const target = focusNext.current;
    if (target === null) return;
    focusNext.current = null;
    const node = (target && root.current?.querySelector<HTMLElement>(target)) || input.current || undefined;
    node?.focus();
  });

  function emit(next: SdQuery<T>, apply: boolean) {
    if (!props.query) setOwn(next);
    option.onQueryChange?.(next);
    if (apply) {
      setApplied(next);
      option.onApply?.(next);
    }
  }
  /** A finished edit: applies at once with `applyOn: 'commit'`. */
  function change(next: SdQuery<T>) {
    emit(next, applyOn === 'commit' && !host);
  }
  const queryWith = (patch: Partial<SdQuery<T>>): SdQuery<T> => ({ ...query, ...patch });

  const isLocked = (field: SdQueryField | undefined) => !!field?.pinned || !!field?.required;
  const invalidFields = (list: readonly Filter[] = filters) =>
    fields
      .filter((field) => field.required)
      .filter(
        (field) => !list.some((filter) => keyOf(filter) === String(field.key) && sdQueryFilterActive(filter)),
      );
  const valid = invalidFields().length === 0;
  const pending = () =>
    !sdSameQueryParts(sdQueryParts(query as SdQuery), sdQueryParts(applied as SdQuery)) || !!text.trim();
  const hasActive = filters.some((filter) => {
    const field = fieldByKey.get(keyOf(filter));
    return !field?.required && sdQueryFilterActive(filter);
  });
  const canClear = !option.clearDisabled && (hasActive || !!term || logic === 'OR');

  function applySearch() {
    if (!valid) return;
    const typed = text.trim();
    const next = showSearch && typed ? queryWith({ search: typed }) : query;
    if (typed && showSearch) setText('');
    setListOpen(false);
    emit(next, true);
  }
  function clearAll(pressed = true) {
    setEditing(null);
    setInlineIndex(null);
    setBuilding(null);
    setSelected(null);
    setText('');
    if (pressed && option.onClearAll) return option.onClearAll();
    const kept = filters
      .filter((filter) => isLocked(fieldByKey.get(keyOf(filter))))
      .map((filter) => {
        const field = fieldByKey.get(keyOf(filter))!;
        return field.required ? filter : emptyChip(field);
      });
    if (pressed) focusNext.current = '';
    // Clear applies with both values of applyOn; with 'search' it waits for Search while a required field is empty.
    const apply = pressed && (applyOn === 'commit' || invalidFields(kept).length === 0);
    emit(
      queryWith({
        filters: kept as Filter<T>[],
        ...(pressed ? { logic: 'AND' as const, ...(showSearch ? { search: '' } : {}) } : {}),
      }),
      apply,
    );
  }
  function removeFilter(index: number) {
    const filter = filters[index];
    const field = fieldByKey.get(keyOf(filter));
    if (!filter || field?.disabled) return;
    const next = isLocked(field)
      ? filters.map((item, i) => (i === index ? emptyChip(field!) : item))
      : filters.filter((_, i) => i !== index);
    setSelected(null);
    setInlineIndex(null);
    focusNext.current = '';
    change(queryWith({ filters: next as Filter<T>[] }));
  }
  function commitChip(index: number | string, filter: Filter) {
    const next =
      typeof index === 'number'
        ? filters.map((item, i) => (i === index ? filter : item))
        : [...filters, filter];
    const at = typeof index === 'number' ? index : next.length - 1;
    setEditing(null);
    focusNext.current = `[data-chip="${at}"] .sd-query-bar__chip-open`;
    change(queryWith({ filters: next as Filter<T>[] }));
  }
  function openField(key: string, again = false) {
    const field = fieldByKey.get(key);
    if (!field || field.disabled) return;
    setListOpen(false);
    setText('');
    const index = again ? -1 : filters.findIndex((filter) => keyOf(filter) === key);
    const operator = (filters[index]?.operator ?? sdQueryDefaultOperator(field)) as Operator;
    if (editsOnChip(field, operator)) {
      if (index >= 0) return setInlineIndex(index);
      return setBuilding(key);
    }
    setEditing(index >= 0 ? index : key);
  }
  function setLogic(next: SdQueryLogic) {
    if (next !== logic) change(queryWith({ logic: next }));
  }
  function removeTerm() {
    focusNext.current = '';
    setSelected(null);
    change(queryWith({ search: '' }));
  }

  // Field list: the keyword row, then fields without a chip, filtered without accents.
  const used = new Set(filters.map(keyOf));
  const needle = fold(text.trim());
  const pickable = fields.filter(
    (field) =>
      !field.pinned &&
      !field.required &&
      !used.has(String(field.key)) &&
      (!needle || fold(field.label).includes(needle)),
  );
  const searchRow = showSearch && !!text.trim();
  const rows: ({ kind: 'search' } | { kind: 'field'; field: SdQueryField })[] = [
    ...(searchRow ? [{ kind: 'search' as const }] : []),
    ...pickable.map((field) => ({ kind: 'field' as const, field })),
  ];
  const groups = new Set(fields.map((field) => field.group ?? ''));
  const grouped = groups.size > 1;
  const listId = id + 'list';
  // The field list sits in the top layer, so a card or dialog that clips its overflow does not cut it.
  const list = useRef<HTMLUListElement>(null);
  const showList = listOpen && rows.length > 0;
  useAnchoredPopover(list, input, showList, { limit: 320 });
  const activeRow = cursor === null ? null : Math.min(cursor, rows.length - 1);
  const optionId = (index: number) => `${id}option${index}`;

  function pickRow(index: number) {
    const row = rows[index];
    if (!row) return;
    if (row.kind === 'search') return submitText();
    openField(String(row.field.key));
  }
  function submitText() {
    const typed = text.trim();
    setListOpen(false);
    if (host) {
      if (showSearch && typed) setText('');
      host.onEnter?.(showSearch && typed ? queryWith({ search: typed }) : undefined);
      return;
    }
    if (showSearch && typed) {
      setText('');
      emit(queryWith({ search: typed }), applyOn === 'commit' || valid);
      return;
    }
    applySearch();
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setListOpen(true);
        if (rows.length) setCursor(activeRow === null ? 0 : (activeRow + 1) % rows.length);
        return;
      case 'ArrowUp':
        if (!listOpen || !rows.length) return;
        event.preventDefault();
        setCursor(activeRow === null ? rows.length - 1 : (activeRow - 1 + rows.length) % rows.length);
        return;
      case 'Enter':
        event.preventDefault();
        if (listOpen && activeRow !== null && rows[activeRow]) return pickRow(activeRow);
        return submitText();
      case 'Escape':
        if (listOpen) {
          event.preventDefault();
          setListOpen(false);
        } else if (text) {
          event.preventDefault();
          setText('');
        }
        return;
      case 'Backspace': {
        if (text) return;
        const chips: (number | 'term')[] = [
          ...filters
            .map((_, index) => index)
            .filter((index) => !fieldByKey.get(keyOf(filters[index]))?.disabled),
          ...(term ? ['term' as const] : []),
        ];
        const last = chips.at(-1);
        if (last === undefined) return;
        event.preventDefault();
        if (selected === last) {
          if (last === 'term') removeTerm();
          else removeFilter(last);
          setStatus('');
          return;
        }
        setSelected(last);
        const label = last === 'term' ? term : (fieldByKey.get(keyOf(filters[last]))?.label ?? '');
        setStatus(t('core.component.query-bar.chip-selected', { label }));
        return;
      }
      default:
        setSelected(null);
    }
  }

  const placeholder =
    option.searchPlaceholder ??
    t(
      showSearch
        ? 'core.component.query-bar.placeholder.search-or-add'
        : 'core.component.query-bar.placeholder.add',
    );
  const showOperator = (field: SdQueryField | undefined, operator: Operator) => {
    const setting = option.showOperatorOnChip ?? 'auto';
    if (!field || setting === false) return false;
    if (SD_QUERY_NO_DATA_OPERATORS.includes(operator)) return true;
    return setting === true || sdQueryAllowedOperators(field).length > 1;
  };
  /** Text and one number are edited on the chip. A range has two values, so it opens the small window. */
  const editsOnChip = (field: SdQueryField, operator: Operator) =>
    mode === 'inline' &&
    (field.type === 'string' || field.type === 'number') &&
    operator !== 'BETWEEN' &&
    !SD_QUERY_NO_DATA_OPERATORS.includes(operator);
  const chipText = (filter: Filter, field: SdQueryField | undefined) =>
    field?.type === 'number' && editsOnChip(field, filter.operator as Operator)
      ? chipNumberText((filter as { data?: unknown }).data, locale)
      : queryChipValueText(filter, field, {
          t: t as never,
          toFormat: (value, format) => dates.toFormat(value, format),
          labels: labels.get(keyOf(filter)),
          separateCount: true,
        });

  const savedKey = option.showSavedFilters && option.savedFiltersKey ? option.savedFiltersKey : undefined;
  const actions: FilterActionsHost = host ?? {
    applyOn,
    active: hasActive || !!term,
    canClear,
    pending: pending(),
    valid,
    clearable: option.showClearAll !== false,
    saved: savedKey
      ? {
          storageKey: sdSavedFiltersStorageKey(savedKey),
          isRecord: isSavedQuery,
          content: () => ({ query: { ...query, search: showSearch ? query.search : undefined } }) as never,
          apply: (record: SavedFilterRecord & Record<string, unknown>) => {
            const saved = (record as unknown as SdSavedFilter<T>).query;
            const known = (saved.filters ?? []).filter((filter) => fieldByKey.has(keyOf(filter as Filter)));
            emit(
              {
                filters: withPinned(fields, known as Filter[]) as Filter<T>[],
                logic: saved.logic ?? 'AND',
                ...(showSearch ? { search: saved.search ?? '' } : {}),
              },
              true,
            );
          },
        }
      : undefined,
    submit: applySearch,
    clear: () => clearAll(),
  };
  const clearInBox = actions.clearable && !actions.saved && actions.applyOn === 'commit';

  useImperativeHandle(ref, () => ({
    get query() {
      return query;
    },
    pending,
    invalidFields: () => invalidFields(),
    addFilter: (field) => openField(String(field.key), true),
    removeFilter,
    openField: (key) => openField(key),
    clearAll: () => clearAll(false),
    applySearch,
    setLogic,
    focus: () => input.current?.focus(),
  }));

  const invalidHint = option.invalidHintId;
  return (
    <div
      ref={root}
      className="sd-query-bar"
      data-density={option.density}
      data-appearance={option.appearance}
      data-autoid={autoId}
    >
      <div className="sd-query-bar__box">
        <span className="sd-query-bar__icon" aria-hidden="true">
          <GlyphFunnel />
        </span>
        <div className="sd-query-bar__main">
          {filters.map((filter, index) => {
            const key = keyOf(filter);
            const field = fieldByKey.get(key);
            const operator = filter.operator as Operator;
            const filled = sdQueryFilterActive(filter);
            const invalid = !!field?.required && !filled;
            const locked = isLocked(field);
            const open = editing === index;
            const panelId = `${id}chip${index}`;
            const label = field?.label ?? key;
            const value = chipText(filter, field);
            const extra = queryChipExtraCount(filter);
            const glyph = resolveOperator(operator, t, 'xs');
            const of = (role: string) => (autoId ? `${autoId}-chip${index}-${role}` : undefined);
            const inline = mode === 'inline' && inlineIndex === index && field;
            return (
              <span key={key + ':' + index} className="sd-query-bar__condition" data-chip={index}>
                {logic === 'OR' && index > 0 && (
                  <span className="sd-query-bar__or" aria-hidden="true">
                    OR
                  </span>
                )}
                <span
                  className="sd-query-bar__chip"
                  data-active={filled || undefined}
                  data-selected={selected === index || undefined}
                  data-invalid={invalid || undefined}
                  data-disabled={field?.disabled || undefined}
                >
                  {inline ? (
                    <InlineValue
                      field={field}
                      filter={filter}
                      label={label}
                      autoId={autoId ? `${autoId}-inline${index}-value` : undefined}
                      commit={(data) => {
                        setInlineIndex(null);
                        focusNext.current = `[data-chip="${index}"] .sd-query-bar__chip-open`;
                        change(
                          queryWith({
                            filters: filters.map((item, i) =>
                              i === index ? ({ ...item, data } as Filter) : item,
                            ) as Filter<T>[],
                          }),
                        );
                      }}
                      cancel={() => {
                        setInlineIndex(null);
                        focusNext.current = `[data-chip="${index}"] .sd-query-bar__chip-open`;
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="sd-query-bar__chip-open"
                      aria-haspopup="dialog"
                      aria-expanded={open}
                      aria-controls={open ? panelId : undefined}
                      aria-required={field?.required || undefined}
                      aria-invalid={invalid || undefined}
                      aria-describedby={invalid && invalidHint ? invalidHint : undefined}
                      disabled={field?.disabled}
                      data-autoid={of('open')}
                      onClick={() => {
                        setSelected(null);
                        if (field && editsOnChip(field, operator)) setInlineIndex(index);
                        else setEditing(open ? null : index);
                      }}
                    >
                      <span className="sd-query-bar__label">{label}</span>
                      {showOperator(field, operator) && (
                        <span className="sd-query-bar__operator" title={glyph.label}>
                          {glyph.icon}
                          <span className="sd-filter-sr">{glyph.label}</span>
                        </span>
                      )}
                      {value ? (
                        <strong className="sd-query-bar__value">
                          <span>{value}</span>
                          {/* Apart from the label, so that a long one does not push it out. */}
                          {extra > 0 && <span className="sd-query-bar__more"> +{extra}</span>}
                        </strong>
                      ) : (
                        (field?.required || field?.pinned) &&
                        !SD_QUERY_NO_DATA_OPERATORS.includes(operator) && (
                          <span className="sd-query-bar__empty">
                            {t(
                              field.required
                                ? 'core.component.query-bar.placeholder.select-value'
                                : 'core.component.query-bar.all',
                            )}
                          </span>
                        )
                      )}
                    </button>
                  )}
                  {!locked && !field?.disabled && (
                    <button
                      type="button"
                      className="sd-query-bar__chip-remove"
                      aria-label={t('core.component.query-bar.remove-filter', { label })}
                      data-autoid={of('remove')}
                      onClick={() => removeFilter(index)}
                    >
                      <GlyphX aria-hidden="true" />
                    </button>
                  )}
                </span>
                {open && field && (
                  <ChipEditor
                    id={panelId}
                    field={field}
                    filter={filter}
                    anchor=".sd-query-bar__chip"
                    autoId={autoId ? `${autoId}-panel-chip${index}` : undefined}
                    commit={(next) => commitChip(index, next)}
                    close={(returnFocus) => {
                      setEditing(null);
                      if (returnFocus) focusNext.current = `[data-chip="${index}"] .sd-query-bar__chip-open`;
                    }}
                  />
                )}
              </span>
            );
          })}
          {building && fieldByKey.get(building) && (
            <span className="sd-query-bar__condition" data-building="">
              <span className="sd-query-bar__chip" data-building="">
                <InlineValue
                  key={building}
                  field={fieldByKey.get(building)!}
                  filter={emptyChip(fieldByKey.get(building)!)}
                  label={fieldByKey.get(building)!.label}
                  autoId={autoId ? `${autoId}-inline${filters.length}-value` : undefined}
                  commit={(data) => {
                    const field = fieldByKey.get(building)!;
                    setBuilding(null);
                    focusNext.current = '';
                    if (data === null || data === undefined || data === '') return;
                    change(
                      queryWith({
                        filters: [
                          ...filters,
                          { field: field.key, operator: sdQueryDefaultOperator(field), data } as Filter,
                        ] as Filter<T>[],
                      }),
                    );
                  }}
                  cancel={() => {
                    setBuilding(null);
                    focusNext.current = '';
                  }}
                />
              </span>
            </span>
          )}
          {typeof editing === 'string' && fieldByKey.get(editing) && (
            <span className="sd-query-bar__condition" data-building="">
              <span className="sd-query-bar__chip" data-building="">
                <span className="sd-query-bar__chip-open">
                  <span className="sd-query-bar__label">{fieldByKey.get(editing)!.label}</span>
                </span>
              </span>
              <ChipEditor
                id={`${id}new`}
                field={fieldByKey.get(editing)!}
                anchor=".sd-query-bar__chip"
                autoId={autoId ? `${autoId}-panel-new` : undefined}
                commit={(next) => commitChip(editing, next)}
                close={() => {
                  setEditing(null);
                  focusNext.current = '';
                }}
              />
            </span>
          )}
          {term && (
            <span
              className="sd-query-bar__chip sd-query-bar__term"
              data-selected={selected === 'term' || undefined}
              data-autoid={autoId ? autoId + '-term' : undefined}
            >
              <button
                type="button"
                className="sd-query-bar__chip-open"
                aria-label={t('core.component.query-bar.edit-term', { term })}
                onClick={() => {
                  setText(term);
                  removeTerm();
                }}
              >
                <GlyphSearch aria-hidden="true" />
                <strong className="sd-query-bar__value">{term}</strong>
              </button>
              <button
                type="button"
                className="sd-query-bar__chip-remove"
                aria-label={t('core.component.query-bar.search-clear')}
                onClick={removeTerm}
              >
                <GlyphX aria-hidden="true" />
              </button>
            </span>
          )}
          <span className="sd-query-bar__combo">
            <input
              ref={input}
              className="sd-query-bar__input"
              type="text"
              role="combobox"
              autoComplete="off"
              spellCheck={false}
              aria-autocomplete="list"
              aria-haspopup="listbox"
              enterKeyHint={showSearch ? 'search' : 'enter'}
              aria-expanded={listOpen}
              aria-controls={listOpen ? listId : undefined}
              aria-activedescendant={listOpen && activeRow !== null ? optionId(activeRow) : undefined}
              aria-label={placeholder}
              placeholder={placeholder}
              disabled={!fields.length && !showSearch}
              title={!fields.length && !showSearch ? t('core.component.query-bar.no-fields') : undefined}
              data-autoid={autoId ? autoId + '-search' : undefined}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setCursor(event.target.value.trim() ? 0 : null);
                setListOpen(true);
              }}
              onClick={() => {
                setCursor(null);
                setListOpen(true);
              }}
              onKeyDown={onKeyDown}
              onBlur={(event) => {
                if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node))
                  setListOpen(false);
              }}
            />
            {showList && (
              <ul
                ref={list}
                popover={sdPopoverMode}
                id={listId}
                className="sd-query-bar__list"
                role="listbox"
                aria-label={placeholder}
                data-autoid={autoId ? autoId + '-panel-fields' : undefined}
              >
                {rows.map((row, index) => {
                  const group = row.kind === 'field' ? (row.field.group ?? '') : '';
                  const previous = rows[index - 1];
                  const heading =
                    grouped &&
                    row.kind === 'field' &&
                    (!previous || previous.kind !== 'field' || (previous.field.group ?? '') !== group);
                  return (
                    <li key={row.kind === 'field' ? String(row.field.key) : '__search'} role="presentation">
                      {heading && (
                        <div className="sd-query-bar__group" role="presentation">
                          {group}
                        </div>
                      )}
                      <div
                        id={optionId(index)}
                        role="option"
                        aria-selected={index === activeRow}
                        className="sd-query-bar__option"
                        data-autoid={
                          autoId
                            ? `${autoId}-field-${row.kind === 'field' ? String(row.field.key) : 'search'}`
                            : undefined
                        }
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => pickRow(index)}
                      >
                        {row.kind === 'search' ? (
                          <>
                            <GlyphSearch aria-hidden="true" />
                            <span>{t('core.component.query-bar.search-for', { term: text.trim() })}</span>
                          </>
                        ) : (
                          <span>{row.field.label}</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </span>
        </div>
        {clearInBox && (
          <button
            type="button"
            className="sd-query-bar__clear"
            data-hidden={!actions.canClear || undefined}
            aria-label={t('core.component.query-bar.clear-all')}
            title={t('core.component.query-bar.clear-all')}
            data-autoid={autoId ? autoId + '-clear' : undefined}
            onClick={actions.clear}
          >
            <GlyphX aria-hidden="true" />
          </button>
        )}
      </div>
      <span className="sd-filter-sr" role="status">
        {status}
      </span>
      {option.showLogicToggle && filters.length >= 2 && (
        <div
          className="sd-query-bar__logic"
          role="group"
          aria-label={t('core.component.query-bar.logic-operator')}
        >
          {(['AND', 'OR'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={logic === value} onClick={() => setLogic(value)}>
              {value}
            </button>
          ))}
        </div>
      )}
      <FilterActions
        actions={actions}
        clearInBox
        autoId={autoId}
        menuRole={host ? 'options' : 'saved-filters'}
        menuOnHover={() => editing === null && inlineIndex === null && building === null}
        onFocusLost={() => input.current?.focus()}
      />
      {end}
    </div>
  );
}

/** Text or number edited on the chip itself: Enter or leaving applies, Escape cancels. */
function InlineValue({
  field,
  filter,
  label,
  autoId,
  commit,
  cancel,
}: {
  field: SdQueryField;
  filter: Filter;
  label: string;
  autoId?: string;
  commit: (data: unknown) => void;
  cancel: () => void;
}) {
  const { t, locale } = useSdI18n();
  const data = (filter as { data?: unknown }).data;
  const [draft, setDraft] = useState(() =>
    field.type === 'number'
      ? chipNumberText(data, locale)
      : data === null || data === undefined
        ? ''
        : String(data),
  );
  const [wrong, setWrong] = useState(false);
  const errorId = useId();
  const done = useRef(false);
  const finish = (apply: boolean) => {
    if (done.current) return;
    const text = draft.trim();
    const number = field.type === 'number' && text ? readChipNumber(text, locale) : null;
    // Text that is no number stays on the chip, so the condition is not lost without a word.
    if (apply && number !== null && !Number.isFinite(number)) return setWrong(true);
    done.current = true;
    if (!apply) return cancel();
    commit(field.type === 'number' ? number : text || null);
  };
  return (
    <span className="sd-query-bar__inline">
      <span className="sd-query-bar__label">{label}</span>
      <input
        autoFocus
        className="sd-query-bar__inline-input"
        aria-label={label}
        inputMode={field.type === 'number' ? 'decimal' : undefined}
        data-autoid={autoId}
        value={draft}
        size={Math.max(4, draft.length + 1)}
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? errorId : undefined}
        title={wrong ? t('core.component.import-excel.not-a-number', { value: draft.trim() }) : undefined}
        onChange={(event) => {
          setDraft(event.target.value);
          setWrong(false);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') {
            event.preventDefault();
            finish(true);
          } else if (event.key === 'Escape') {
            event.preventDefault();
            finish(false);
          }
        }}
        onBlur={() => finish(true)}
      />
      {wrong && (
        <span role="alert" id={errorId} className="sd-filter-sr">
          {t('core.component.import-excel.not-a-number', { value: draft.trim() })}
        </span>
      )}
    </span>
  );
}
