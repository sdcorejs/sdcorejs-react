import { useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { Select, Checkbox, Tooltip, type RefSelectProps } from 'antd';
import { StringUtilities } from '@sdcorejs/utils/fns';
import { useSdI18n } from '../../../core/index.js';
import { sdIsEmpty } from '../../../utilities/data-state/index.js';
import { useFormControlState } from '../../models/src/form-control.js';
import { SdOperator, type SdOperatorRef } from '../../../components/operator/index.js';
import { noData, useFieldOperator } from '../../../components/operator/src/operator-adapter.js';
import type { SdSelectProps, SdSelectValue } from './select.types.js';
import { useSelectionSource } from './search.js';
import { SelectionField, SelectionPopup, editorProps } from './selection-field.js';

type Key = string | number | boolean;
const encode = (key: Key) => typeof key + '-' + String(key);

/** Controlled selection. SD callbacks report net changes when the user closes the panel. */
export function SdSelect<T extends object | string | number = Record<string, unknown>>({
  ref,
  ...props
}: SdSelectProps<T>) {
  const { t } = useSdI18n();
  const { model, multiple = false, limit = 50, itemSize = 36 } = props;
  const generated = useId();
  const id = props.id || 'S' + generated;
  const condition = useRef<SdOperatorRef>(null);
  const { chip, locked } = useFieldOperator(props);
  const field = useFormControlState<SdSelectValue>(
    {
      ...props,
      name: props.name ?? id,
      requiredMessage: t('core.form.select.required'),
    },
    locked,
  );
  const editable = !field.disabled && !field.readonly && !field.isViewed;
  const selector = useRef<RefSelectProps>(null);
  const footer = useRef<HTMLDivElement>(null);
  const enteringFooter = useRef(false);
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const session = useRef<{ initial: string; change?: SdSelectValue } | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!editable && open) {
    setOpen(false);
    setSearchText('');
  }
  const source = useSelectionSource<T>(props, searchText, open);
  const { keys, rows, index, itemDisplay, itemDisabled, display, selectedItems, loading } = source;
  const selected = new Set(keys);
  const searchable = editable && (!!source.loader || rows.size > 10);
  const scope: (string | number)[] = [];
  const matches: Key[] = [];
  for (const [key, item] of rows) {
    if (
      source.loader ||
      !searchText ||
      StringUtilities.aliasIncludes(key, searchText) ||
      StringUtilities.aliasIncludes(itemDisplay(item), searchText)
    ) {
      if (!selected.has(key)) matches.push(key);
      if (!itemDisabled(item) && typeof key !== 'boolean') scope.push(key);
    }
  }
  const pinned = keys.filter((key) => index.has(key));
  const visible = props.virtualScroll
    ? matches
    : matches.slice(0, Math.max(0, limit - (multiple ? 0 : pinned.length)));
  const order = new Set([...pinned, ...visible]);
  const filteredItems = source.resolve([...order]);
  const encoded = new Map([...keys, ...order].map((key) => [encode(key), key]));
  const options = [...order].map((key) => {
    const item = index.get(key)!;
    return {
      value: encode(key),
      label: itemDisplay(item),
      disabled: itemDisabled(item) || (multiple && typeof key === 'boolean'),
      item,
    };
  });
  const chosen = scope.filter((key) => selected.has(key)).length;
  const all = scope.length > 0 && chosen === scope.length;
  const showAll = props.showSelectAll && multiple && !source.loader && scope.length > 0;
  const tooltip =
    multiple && keys.length > 0 && !open ? (
      <div>
        {t('core.form.select.selected-count', { count: keys.length })}
        {keys.map((key, i) => (
          <div key={i}>{source.displayFor(key)}</div>
        ))}
      </div>
    ) : null;

  function notify(next: SdSelectValue) {
    props.onSdChange?.(next);
    if (Array.isArray(next)) {
      const payload = { multiple: true, values: next, selectedItems: source.resolve(next) };
      props.onSdSelection?.(
        next.length ? payload : { ...payload, value: undefined, selectedItem: undefined },
      );
    } else {
      const values = next === null ? [] : [next];
      const items = source.resolve(values);
      props.onSdSelection?.({
        multiple: false,
        values,
        selectedItems: items,
        value: next,
        selectedItem: next === null ? null : items[0],
      });
    }
  }
  function change(next: SdSelectValue) {
    if (!editable || JSON.stringify(next) === JSON.stringify(model)) return;
    field.markAsDirty();
    props.onModelChange?.(next);
    if (open && session.current) session.current.change = next;
    else notify(next);
  }
  function onOpenChange(show: boolean) {
    if (!editable) return;
    if (show) {
      if (!open) session.current = { initial: JSON.stringify(model ?? null) };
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
    session.current = { initial: JSON.stringify(next) };
    field.markAsDirty();
    props.onModelChange?.(next);
    notify(next);
    if (!fromCondition) selector.current?.focus();
  }
  function clear() {
    clearValue(false);
  }
  function toggleSelectAll() {
    if (!editable || !multiple || source.loader || !scope.length) return;
    const current = keys.filter((key) => typeof key !== 'boolean');
    const remove = new Set(scope);
    change(
      all
        ? current.filter((key) => !remove.has(key))
        : [...current, ...scope.filter((key) => !selected.has(key))],
    );
  }
  function firstAction() {
    return footer.current?.querySelector<HTMLElement>(
      'button:enabled:not([tabindex="-1"]), a[href]:not([tabindex="-1"]), [tabindex="0"]:not(:disabled)',
    );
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
  const selection = props.renderSelected?.(selectedItems, display);
  const selectedKeys = keys.map(encode);
  return (
    <SelectionField
      props={props}
      field={field}
      id={id}
      source={source}
      clear={clear}
      raised={chip || open || !!searchText}
      onKeyDownCapture={(event) => {
        // Intercept Tab before the select treats it as a request to close its portal.
        if (
          !open ||
          event.key !== 'Tab' ||
          event.shiftKey ||
          !(event.target instanceof Element) ||
          event.target.id !== id
        )
          return;
        const action = firstAction();
        if (!action) return;
        event.preventDefault();
        event.stopPropagation();
        enteringFooter.current = true;
        try {
          action.focus();
        } finally {
          enteringFooter.current = false;
        }
      }}
      prefix={
        chip && (
          <SdOperator
            ref={condition}
            operators={props.operators}
            model={props.operator}
            disabled={props.disabled}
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
            const root = footer.current;
            if (!show && (enteringFooter.current || root?.contains(root.ownerDocument.activeElement))) return;
            onOpenChange(show);
          }}
          loading={loading}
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
          options={options}
          styles={{
            popup: {
              root: { minWidth: props.minWidthPanel ?? undefined },
              listItem: { height: props.virtualScroll ? itemSize : undefined },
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
          maxTagCount={multiple && props.renderSelected ? 0 : 'responsive'}
          maxTagPlaceholder={selection}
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
                  <Checkbox checked={all} indeterminate={chosen > 0 && !all} onChange={toggleSelectAll}>
                    {t('core.form.select.selectAll')}
                    <small>
                      {t('core.form.select.selectAllCount', { selected: chosen, total: scope.length })}
                    </small>
                  </Checkbox>
                </div>
              )}
              {menu}
              {open && props.renderFooter && (
                <div
                  className="sd-selection__footer"
                  ref={footer}
                  onMouseDown={(event) => {
                    // Keep the combobox focused through a mouse click on a footer command.
                    if ((event.target as HTMLElement).closest('button')) event.preventDefault();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      event.stopPropagation();
                      onOpenChange(false);
                      selector.current?.focus();
                    } else if (event.key === 'Tab' && event.shiftKey && event.target === firstAction()) {
                      event.preventDefault();
                      selector.current?.focus();
                    }
                  }}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget?.id !== id)
                      onOpenChange(false);
                  }}
                >
                  {props.renderFooter({ searchText, filteredItems, selectedItems })}
                </div>
              )}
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
          notFoundContent={
            loading
              ? t('core.component.data-state.loading.title')
              : t('core.component.data-state.empty.title')
          }
        />
      </Tooltip>
    </SelectionField>
  );
}
