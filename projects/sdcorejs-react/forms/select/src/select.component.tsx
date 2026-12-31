import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Select, Checkbox, Tooltip, type RefSelectProps } from 'antd';
import { StringUtilities } from '@sdcorejs/utils/fns';
import { useSdI18n } from '../../../core/index.js';
import { sdIsEmpty } from '../../../utilities/data-state/index.js';
import { fieldFlag } from '../../models/src/field-flag.js';
import { useFormControlState } from '../../models/src/form-control.js';
import { GlyphChevronDown } from '../../../components/icon/src/lucide.js';
import { SdOperator, type SdOperatorRef } from '../../../components/operator/index.js';
import { noData, useFieldOperator } from '../../../components/operator/src/operator-adapter.js';
import type { SdSelectProps, SdSelectValue } from './select.types.js';
import { closedRow, useTypeahead } from './virtual-navigation.js';
import { VirtualOptions, type VirtualOptionsRef } from './virtual-options.js';
import { useSelectionActions } from './selection-actions.js';
import { useSelectionSource } from './search.js';
import { SelectionField, SelectionPopup, editorProps } from './selection-field.js';

type Key = string | number | boolean;
const encode = (key: Key) => typeof key + '-' + String(key);

function useSelectFormValue(model: SdSelectValue | undefined, multiple: boolean) {
  // The form owns an array in multiple mode. VALUE reads keep the caller's original key.
  return useMemo(
    () =>
      multiple && (typeof model === 'number' || (typeof model === 'string' && model !== ''))
        ? [model]
        : model,
    [multiple, model],
  );
}

/** Controlled selection. SD callbacks report net changes when the user closes the panel. */
export function SdSelect<T extends object | string | number = Record<string, unknown>>({
  ref,
  ...props
}: SdSelectProps<T>) {
  const { t } = useSdI18n();
  const { model, limit = 50, itemSize = 36 } = props;
  const multiple = fieldFlag(props.multiple);
  const virtualScroll = fieldFlag(props.virtualScroll);
  const generated = useId();
  const id = props.id || 'S' + generated;
  const condition = useRef<SdOperatorRef>(null);
  const { chip, locked } = useFieldOperator(props);
  const formValue = useSelectFormValue(model, multiple);
  const formKey = useMemo(() => JSON.stringify(formValue ?? null), [formValue]);
  const field = useFormControlState<SdSelectValue>(
    {
      ...props,
      model: formValue,
      name: props.name ?? id,
      disabled: fieldFlag(props.disabled),
      readonly: fieldFlag(props.readonly),
      required: fieldFlag(props.required),
      requiredMessage: t('core.form.select.required'),
    },
    locked,
  );
  const editable = !field.disabled && !field.readonly && !field.isViewed;
  const selector = useRef<RefSelectProps>(null);
  const list = useRef<VirtualOptionsRef>(null);
  const typeahead = useTypeahead();
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const session = useRef<{ initial: string; change?: SdSelectValue } | undefined>(undefined);
  useLayoutEffect(() => {
    // A different controlled write supersedes the pending edit. An echo of it keeps the original baseline.
    const edits = session.current;
    if (edits && formKey !== JSON.stringify(edits.change)) session.current = { initial: formKey };
  }, [formKey]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), [editable, field.isInline]);
  if (!editable && open) {
    setOpen(false);
    setSearchText('');
  }
  const source = useSelectionSource<T>(props, searchText, open, {
    notFound: t('core.form.select.not-found'),
    unavailable: t('core.form.select.label-unavailable'),
  });
  const { keys, rows, index, itemDisplay, itemDisabled, display, selectedItems, loading } = source;
  const selected = new Set(keys);
  const searchable = editable && (!!source.loader || rows.size > 10);
  // A single choice keeps its place in a list that is all there.
  const inPlace = !multiple && !source.loader && rows.size <= limit;
  const scope: (string | number)[] = [];
  const matches: Key[] = [];
  let firstMatch: Key | undefined;
  for (const [key, item] of rows) {
    if (
      source.loader ||
      !searchText ||
      StringUtilities.aliasIncludes(key, searchText) ||
      StringUtilities.aliasIncludes(itemDisplay(item), searchText)
    ) {
      if (inPlace || !selected.has(key)) matches.push(key);
      if (!itemDisabled(item)) {
        if (!multiple || typeof key !== 'boolean') firstMatch ??= key;
        if (typeof key !== 'boolean') scope.push(key);
      }
    } else if (inPlace && selected.has(key)) matches.push(key);
  }
  const pinned = keys.filter((key) => index.has(key));
  const initial = searchText ? firstMatch : pinned[0];
  const visible =
    virtualScroll || inPlace
      ? matches
      : matches.slice(0, Math.max(0, limit - (multiple ? 0 : pinned.length)));
  const order = new Set(inPlace ? visible : [...pinned, ...visible]);
  const filteredItems = source.resolve([...order]);
  const encoded = new Map([...keys, ...order].map((key) => [encode(key), key]));
  const options = [...order].map((key) => {
    const item = index.get(key)!;
    return {
      value: encode(key),
      label: itemDisplay(item),
      selected: selected.has(key),
      disabled: itemDisabled(item) || (multiple && typeof key === 'boolean'),
      item,
    };
  });
  const chosen = scope.filter((key) => selected.has(key)).length;
  const all = scope.length > 0 && chosen === scope.length;
  const showAll = fieldFlag(props.showSelectAll) && multiple && !source.loader && scope.length > 0;
  const tooltip =
    multiple && keys.length > 0 && !open ? (
      <div>
        {t('core.form.select.selected-count', { count: keys.length })}
        {!virtualScroll && keys.map((key, i) => <div key={i}>{source.displayFor(key)}</div>)}
      </div>
    ) : null;

  function notify(next: SdSelectValue) {
    props.onSdChange?.(next);
    if (Array.isArray(next)) {
      const payload = { multiple: true, values: next, selectedItems: source.resolve(next) };
      props.onSelection?.(next.length ? payload : { ...payload, value: undefined, selectedItem: undefined });
    } else {
      const values = next === null ? [] : [next];
      const items = source.resolve(values);
      props.onSelection?.({
        multiple: false,
        values,
        selectedItems: items,
        value: next,
        selectedItem: next === null ? null : items[0],
      });
    }
  }
  function change(next: SdSelectValue, closedStep = false) {
    if (!editable || JSON.stringify(next) === formKey) return;
    field.markAsDirty();
    props.onModelChange?.(next);
    if (closedStep) return;
    if (open && session.current) session.current.change = next;
    else notify(next);
  }
  function onOpenChange(show: boolean) {
    if (!editable) return;
    if (show) {
      if (!open) session.current = { initial: formKey };
    } else {
      const edits = session.current;
      session.current = undefined;
      if (edits?.change !== undefined && edits.initial !== JSON.stringify(edits.change)) notify(edits.change);
      field.markAsTouched();
      setSearchText('');
    }
    setOpen(show);
  }
  function clearValue(fromCondition: boolean) {
    if (!editable || (!fromCondition && field.required) || sdIsEmpty(model)) return;
    const next = multiple ? [] : null;
    if (open) session.current = { initial: JSON.stringify(next) };
    field.markAsDirty();
    props.onModelChange?.(next);
    notify(next);
    if (field.isInline && open) onOpenChange(false);
    if (!fromCondition && !field.isInline) selector.current?.focus();
  }
  function clear() {
    clearValue(false);
  }
  function toggleSelectAll() {
    if (!editable || !multiple || (source.loader && !virtualScroll) || !scope.length) return;
    const current = keys.filter((key) => typeof key !== 'boolean');
    const remove = new Set(scope);
    change(
      all
        ? current.filter((key) => !remove.has(key))
        : [...current, ...scope.filter((key) => !selected.has(key))],
    );
  }
  function chooseVirtual(_item: T, value: string) {
    const key = encoded.get(value);
    if (key === undefined) return;
    if (!multiple) {
      change(key);
      onOpenChange(false);
      return;
    }
    if (typeof key === 'boolean') return;
    // Order by the pinned list before the edit. Unresolved values stay at the end.
    const next = new Set(keys.filter((k) => typeof k !== 'boolean'));
    if (!next.delete(key)) next.add(key);
    const ordered: (string | number)[] = [];
    for (const entry of order) {
      if (typeof entry !== 'boolean' && next.delete(entry)) ordered.push(entry);
    }
    change([...ordered, ...next]);
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    actions.onKeyDownCapture(event);
    // Ant takes Tab for Enter: it would switch the active option and keep the focus in the open list.
    if (
      multiple &&
      open &&
      event.key === 'Tab' &&
      !event.defaultPrevented &&
      event.target instanceof HTMLInputElement &&
      event.target.id === id
    ) {
      event.stopPropagation();
      onOpenChange(false);
      return;
    }
    if (
      !virtualScroll ||
      !editable ||
      event.defaultPrevented ||
      !(event.target instanceof HTMLInputElement) ||
      event.target.id !== id
    )
      return;
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
      event.stopPropagation();
      return;
    }
    const { key, ctrlKey, metaKey, altKey } = event;
    // Ant cannot see disabled options in this custom list. Do not let Backspace
    // silently remove the last entry of a collapsed group.
    if (multiple && !searchText && key === 'Backspace') {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (open) {
      if (multiple && !searchText && !altKey && (ctrlKey || metaKey) && key.toLowerCase() === 'a') {
        event.preventDefault();
        event.stopPropagation();
        toggleSelectAll();
      } else list.current?.keyDown(event);
      return;
    }
    if (multiple || ctrlKey || metaKey || altKey || source.loader || !rows.size) return;
    const printable = key.length === 1 && key !== ' ';
    if (
      !printable &&
      !['Home', 'End', 'PageUp', 'PageDown', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(key)
    )
      return;
    // The closed trigger steps through source order, independent of popup pinning.
    const choices = [...rows].map(([value, item]) => ({
      value,
      label: itemDisplay(item),
      disabled: itemDisabled(item),
    }));
    const current = choices.findIndex((row) => row.value === model);
    const next = printable
      ? typeahead(choices, current, key, true)
      : closedRow(choices, current, key, getComputedStyle(event.target).direction === 'rtl');
    const row = next === undefined ? undefined : choices[next];
    if (row) change(row.value, true);
    event.preventDefault();
    event.stopPropagation();
  }

  function openPanel() {
    if (!editable) return;
    selector.current?.focus();
    onOpenChange(true);
  }
  useImperativeHandle(ref, () => ({
    formControl: field,
    display,
    selectedItems,
    filteredItems,
    searchText,
    readState: source.readState,
    retryRead: source.retryRead,
    loading,
    itemValue: source.itemValue,
    itemDisplay,
    itemDisabled,
    open: openPanel,
    clear,
    toggleSelectAll,
    clearSearch: () => setSearchText(''),
    reValidate: field.reValidate,
    enterInlineEdit() {
      if (field.isInline) openPanel();
    },
    focus() {
      clearTimeout(timer.current);
      timer.current = setTimeout(openPanel, 100);
    },
  }));
  const actions = useSelectionActions({
    id,
    empty: options.length === 0,
    searching: !!searchText,
    open,
    disabled: field.disabled,
    source,
    props,
    focus: () => selector.current?.focus(),
    close: () => onOpenChange(false),
    footer: open && props.renderFooter?.({ searchText, filteredItems, selectedItems }),
  });
  const selection = props.renderSelected?.(selectedItems, display);
  const selectedKeys = keys.map(encode);
  return (
    <SelectionField
      props={props}
      field={field}
      id={id}
      source={source}
      clear={clear}
      open={open}
      openPanel={openPanel}
      query={searchText}
      onKeyDownCapture={handleKeys}
      closedError={actions.closedError}
      prefix={
        chip && (
          <SdOperator
            ref={condition}
            operators={props.operators}
            model={props.operator}
            disabled={fieldFlag(props.disabled)}
            readonly={field.readonly}
            size={props.size === 'sm' ? 'sm' : 'md'}
            active={!sdIsEmpty(model)}
            autoId={props.autoId ? props.autoId + '-operator' : undefined}
            onModelChange={props.onOperatorChange}
            onChosen={(value) => {
              if (noData(value)) {
                clearValue(true);
                queueMicrotask(() => condition.current?.focus());
                return;
              }
              queueMicrotask(() => selector.current?.focus());
            }}
          />
        )
      }
    >
      <Tooltip title={tooltip}>
        <Select<string | string[] | null, (typeof options)[number]>
          {...editorProps(props, field, id, loading)}
          data-autoid={props.autoId ? 'forms-select-' + props.autoId : undefined}
          ref={selector}
          mode={multiple ? 'multiple' : undefined}
          value={multiple ? selectedKeys : (selectedKeys[0] ?? null)}
          open={editable && open}
          onOpenChange={(show) => {
            if (!show && actions.hasFocus()) return;
            onOpenChange(show);
          }}
          loading={loading}
          suffix={loading ? undefined : <GlyphChevronDown />}
          placeholder={props.placeholder || (field.isInline && !chip ? props.label : undefined)}
          showSearch={
            searchable
              ? {
                  searchValue: searchText,
                  onSearch: setSearchText,
                  filterOption: false,
                  autoClearSearchValue: false,
                }
              : false
          }
          options={virtualScroll ? [] : options}
          classNames={field.isInline ? { popup: { root: 'sd-selection__popup' } } : undefined}
          styles={{
            popup: {
              root: {
                minWidth:
                  field.isInline && (!props.minWidthPanel || props.minWidthPanel === 'auto')
                    ? 200
                    : (props.minWidthPanel ?? undefined),
              },
            },
          }}
          optionRender={(option) =>
            props.renderItem ? props.renderItem(option.data.item) : option.data.label
          }
          labelRender={({ value }) => {
            if (!multiple && selection !== undefined) return selection;
            const key = encoded.get(String(value));
            return key === undefined ? '' : source.displayFor(key);
          }}
          maxTagCount={multiple && (props.renderSelected || virtualScroll) ? 0 : 'responsive'}
          maxTagPlaceholder={selection ?? (virtualScroll ? display : undefined)}
          onChange={(value) => {
            if (Array.isArray(value)) {
              const next = value
                .map((key) => encoded.get(key))
                .filter((key) => key !== undefined && typeof key !== 'boolean');
              change(next);
            } else if (value !== null) {
              const key = encoded.get(value);
              if (key !== undefined) change(key);
            }
          }}
          popupRender={(menu) => (
            <SelectionPopup label={props['aria-label'] || props.label || props.placeholder || field.name}>
              {showAll && (
                <div className="sd-selection__all" onMouseDown={(e) => e.preventDefault()}>
                  <Checkbox
                    data-autoid={props.autoId ? 'forms-select-' + props.autoId + '-select-all' : undefined}
                    checked={all}
                    indeterminate={chosen > 0 && !all}
                    onChange={toggleSelectAll}
                  >
                    {t('core.form.select.selectAll')}
                    <small>
                      {t('core.form.select.selectAllCount', { selected: chosen, total: scope.length })}
                    </small>
                  </Checkbox>
                </div>
              )}
              {virtualScroll && open && options.length > 0 ? (
                <VirtualOptions
                  key={searchText}
                  ref={list}
                  inputId={id}
                  rows={options}
                  mode={multiple ? 'multiple' : 'single'}
                  searchable={searchable}
                  initialValue={initial === undefined ? undefined : encode(initial)}
                  itemSize={itemSize}
                  renderItem={props.renderItem}
                  choose={chooseVirtual}
                  close={() => onOpenChange(false)}
                />
              ) : (
                menu
              )}
              {actions.popup}
            </SelectionPopup>
          )}
          onInputKeyDown={(event) => {
            if (
              open &&
              showAll &&
              (event.ctrlKey || event.metaKey) &&
              event.key.toLowerCase() === 'a' &&
              !searchText
            ) {
              event.preventDefault();
              toggleSelectAll();
            }
          }}
          notFoundContent={actions.notFoundContent}
        />
      </Tooltip>
    </SelectionField>
  );
}
