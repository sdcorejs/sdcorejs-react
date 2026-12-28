import { useId, useImperativeHandle, useRef, useState, useEffect } from 'react';
import { AutoComplete, Button, type RefSelectProps } from 'antd';
import { GlyphPlus, GlyphSearch } from '../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import { sdIsEmpty } from '../../../utilities/data-state/index.js';
import { fieldFlag } from '../../models/src/field-flag.js';
import { useSdFormControl } from '../../models/index.js';
import { useSelectionActions } from '../../select/src/selection-actions.js';
import { VirtualOptions, type VirtualOptionsRef } from '../../select/src/virtual-options.js';
import { useSelectionSource } from '../../select/src/search.js';
import { editorProps, SelectionField, SelectionPopup } from '../../select/src/selection-field.js';
import type { SdAutocompleteProps } from './autocomplete.types.js';

/**
 * Choose a string or numeric key. Typing and IME composition edit a local query only.
 * Choosing a different key or clearing emits onModelChange, onSdChange and onSelection
 * in order. The owner supplies the next model. Blur discards an unfinished query.
 */
export function SdAutocomplete<T = unknown>({ ref, ...props }: SdAutocompleteProps<T>) {
  const { t } = useSdI18n();
  const generated = useId();
  const id = props.id || 'A' + generated;
  const { model, limit = 100 } = props;
  const virtualScroll = fieldFlag(props.virtualScroll);
  const field = useSdFormControl<string | number>({
    ...props,
    name: props.name ?? id,
    disabled: fieldFlag(props.disabled),
    readonly: fieldFlag(props.readonly),
    required: fieldFlag(props.required),
    requiredMessage: t('core.form.autocomplete.required'),
  });
  const editable = !field.disabled && !field.readonly && !field.isViewed;
  const input = useRef<RefSelectProps>(null);
  const list = useRef<VirtualOptionsRef>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), [editable, field.isInline]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [composition, setComposition] = useState<{ model: typeof model; draft: string }>();
  if (open && (!editable || (composition && composition.model !== model))) close();
  // Keep label resolution alive but invalidate any search started before the IME draft.
  const source = useSelectionSource<T>(props, query, open && !composition);
  const { itemValue, itemDisplay, itemDisabled, display, selectedItems, loading } = source;
  const needle = query.toLowerCase();
  const matches = [...source.rows.entries()].filter(
    ([key, item]) =>
      source.loader ||
      String(key).toLowerCase().includes(needle) ||
      itemDisplay(item).toLowerCase().includes(needle),
  );
  const options = (virtualScroll || source.loader ? matches : matches.slice(0, limit)).map(([key, item]) => ({
    item,
    value: typeof key + '-' + String(key),
    label: itemDisplay(item),
    selected: key === model,
    disabled: itemDisabled(item),
  }));
  const filteredItems = options.map((option) => option.item);
  function close() {
    setComposition(undefined);
    setOpen(false);
    setQuery('');
  }
  function openPanel() {
    if (editable) setOpen(true);
  }
  function commit(next: string | number | null, item: T | null) {
    if (!editable) return;
    close();
    if (next === model) return;
    field.markAsDirty();
    props.onModelChange?.(next);
    props.onSdChange?.(next);
    props.onSelection?.({
      values: [next],
      value: next,
      selectedItems: item === null ? [] : [item],
      selectedItem: item,
    });
  }
  function onSelect(item: T) {
    const key = itemValue(item);
    if (!itemDisabled(item) && (typeof key === 'string' || typeof key === 'number')) commit(key, item);
  }
  function clear() {
    if (!editable || field.required || sdIsEmpty(model)) return;
    commit(null, null);
    if (!field.isInline) input.current?.focus();
  }
  function focus() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      input.current?.focus();
      openPanel();
    }, 100);
  }
  useImperativeHandle(ref, () => ({
    formControl: field,
    selected: selectedItems[0],
    filteredItems,
    display,
    loading,
    readState: source.readState,
    retryRead: source.retryRead,
    onSelect,
    focus,
    open: focus,
    blur: () => input.current?.blur(),
    enterInlineEdit() {
      if (field.isInline) focus();
    },
    clear,
    reValidate: field.reValidate,
  }));
  const actions = useSelectionActions({
    id,
    empty: options.length === 0,
    searching: !!query,
    open,
    disabled: field.disabled,
    source,
    props,
    focus: () => input.current?.focus(),
    close,
  });
  return (
    <SelectionField
      props={props}
      field={field}
      id={id}
      source={source}
      clear={clear}
      open={open}
      openPanel={openPanel}
      query={composition?.draft ?? query}
      onCompositionStartCapture={(event) => {
        if (!editable || !(event.target instanceof HTMLInputElement) || event.target.id !== id) return;
        setOpen(true);
        setComposition({ model, draft: event.target.value });
      }}
      onCompositionEndCapture={(event) => {
        if (!composition || !(event.target instanceof HTMLInputElement) || event.target.id !== id) return;
        setComposition(undefined);
        setQuery(event.target.value);
      }}
      onKeyDownCapture={(event) => {
        if (!(event.target instanceof HTMLInputElement) || event.target.id !== id) return;
        if (composition || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
          // Leave the browser default intact for the candidate window.
          event.stopPropagation();
          return;
        }
        actions.onKeyDownCapture(event);
        // Ant selects the highlighted item on Tab. Only a retry action should override
        // the native focus move. Blur will discard the uncommitted text.
        if (open && event.key === 'Tab') event.stopPropagation();
        else list.current?.keyDown(event);
      }}
      closedError={actions.closedError}
      extra={
        fieldFlag(props.addable) &&
        props.onAdd && (
          <Button
            htmlType="button"
            icon={<GlyphPlus />}
            type="text"
            disabled={!editable}
            aria-label={t('core.form.entity-picker.add')}
            onClick={() => props.onAdd?.()}
          />
        )
      }
    >
      <AutoComplete<string, (typeof options)[number]>
        {...editorProps(props, field, id, loading)}
        data-autoid={props.autoId ? 'forms-autocomplete-' + props.autoId : undefined}
        ref={input}
        prefix={
          field.isInline ? undefined : <GlyphSearch className="sd-selection__search" aria-hidden="true" />
        }
        options={virtualScroll ? [] : options}
        classNames={field.isInline ? { popup: { root: 'sd-selection__popup' } } : undefined}
        styles={field.isInline ? { popup: { root: { minWidth: 200 } } } : undefined}
        optionRender={({ data }) => (props.renderItem ? props.renderItem(data.item) : data.label)}
        defaultActiveFirstOption={!virtualScroll}
        popupRender={(menu) => (
          <SelectionPopup label={props['aria-label'] || props.label || props.placeholder || field.name}>
            {virtualScroll && open && options.length > 0 ? (
              <VirtualOptions
                key={query}
                ref={list}
                inputId={id}
                rows={options}
                itemSize={props.itemSize}
                renderItem={props.renderItem}
                choose={onSelect}
                close={close}
              />
            ) : (
              menu
            )}
            {actions.popup}
          </SelectionPopup>
        )}
        open={open && editable}
        value={open ? (composition?.draft ?? query) : display}
        placeholder={(open && display) || props.placeholder || (field.isInline ? props.label : undefined)}
        showSearch={{ filterOption: false }}
        onFocus={openPanel}
        onOpenChange={(next) => {
          if (next) openPanel();
          else if (!actions.hasFocus()) close();
        }}
        onBlur={() => {
          if (actions.hasFocus()) return;
          close();
          field.markAsTouched();
        }}
        onChange={(text) => {
          if (editable) {
            if (composition) setComposition({ model, draft: text ?? '' });
            else setQuery(text ?? '');
            setOpen(true);
          }
        }}
        onSelect={(_, option) => onSelect(option.item)}
        notFoundContent={actions.notFoundContent}
      />
    </SelectionField>
  );
}
