import { useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Input, type InputRef } from 'antd';
import { ApartmentOutlined, CloseOutlined } from '@ant-design/icons';
import { Utilities } from '@sdcorejs/utils/fns';
import { useSdI18n } from '../../../core/index.js';
import { SdModal } from '../../../components/modal/index.js';
import { SdButton } from '../../../components/button/index.js';
import { TreeView } from '../../../components/tree/src/tree.component.js';
import { useTreeSource } from '../../../components/tree/src/use-tree-source.js';
import type { SdTreeOption } from '../../../components/tree/index.js';
import { projectTree } from '../../../components/tree/src/tree-data.js';
import { useSdFormControl } from '../../models/index.js';
import { SdSearchField } from '../../search-field/index.js';
import { inputSizes } from '../../input/src/input.adapter.js';
import { FieldLabel } from '../../label/src/label.component.js';
import type { SdTreeSelectProps, SdTreeSelectModel } from './tree-select.types.js';
import { mergeTreeKeys, normalizeTreeSelectKeys, sameKeys } from './tree-select.adapter.js';

const empty: never[] = [];
const defaultTree = { loadType: 'static' } as const;
type Draft<K> = { keys: K[]; base: K[]; multiple: boolean };

function useLoadedEntities<T>(data: ReturnType<typeof useTreeSource<T>>['data'], tree: SdTreeOption<T>) {
  return useMemo(
    () =>
      Array.from(projectTree(data.items ?? [], tree, data.branches, new Map()).nodes.values(), (n) => n.data),
    [data, tree],
  );
}

/** A keyed tree picker. Dialog changes remain local until the user applies the selection. */
export function SdTreeSelect<T = unknown, TKey = string | number>({
  ref,
  ...props
}: SdTreeSelectProps<T, TKey>) {
  const {
    model,
    items = empty,
    tree = defaultTree,
    compareWith = Object.is,
    multiple = false,
    size = 'md',
    label,
    autoId,
    helperText,
    clearable = true,
  } = props;
  const { t } = useSdI18n();
  const generated = useId();
  const id = props.id || 'TS' + generated;
  const input = useRef<InputRef>(null);
  const source = useTreeSource<T>(items, tree, props.onLoadError);
  const { data } = source;
  const loaded = useLoadedEntities(data, tree);
  const keys = normalizeTreeSelectKeys<TKey>(model, multiple);
  const field = useSdFormControl<SdTreeSelectModel<TKey>>({
    ...props,
    name: props.name ?? id,
    empty: !keys.length,
    requiredMessage: t('core.form.select.required'),
  });
  const { disabled, readonly, required, isInline, isViewed, visibleErrorMessage: error } = field;
  const editable = !disabled && !readonly && !isViewed;
  const [draft, setDraft] = useState<Draft<TKey>>();
  const [query, filter] = useState('');
  // A parent replacement supersedes a dialog opened with a different key set.
  if (draft && (!editable || draft.multiple !== multiple || !sameKeys(draft.base, keys, compareWith)))
    setDraft(undefined);
  const active = draft?.keys ?? keys;
  function keyOf(item: T): TKey {
    if (props.keySelector) return props.keySelector(item);
    return (props.valueField ? Utilities.getNestedValue(item, props.valueField) : item) as TKey;
  }
  function displayEntity(item: T) {
    if (props.displayWith) return props.displayWith(item);
    const value = props.displayField ? Utilities.getNestedValue(item, props.displayField) : item;
    return String(value ?? '');
  }
  const text = keys
    .map((key) => {
      const index = loaded.findIndex((item) => compareWith(keyOf(item), key));
      return index === -1 ? String(key) : displayEntity(loaded[index]!);
    })
    .join(', ');
  function open() {
    if (!editable || draft) return;
    filter('');
    setDraft({ base: keys, keys: [...keys], multiple });
  }
  function cancel() {
    setDraft(undefined);
  }
  function commit(next: TKey[]) {
    if (!editable) return;
    field.markAsTouched();
    cancel();
    if (sameKeys(next, keys, compareWith)) return;
    const value = multiple ? [...next] : (next[0] ?? null);
    field.markAsDirty();
    props.onModelChange?.(value);
    props.onSdChange?.(value);
  }
  function applySelection() {
    if (draft) commit(draft.keys);
  }
  function clear() {
    commit([]);
  }
  const focus = () => input.current?.focus();
  useImperativeHandle(ref, () => ({
    formControl: field,
    focus,
    open,
    cancel,
    clear,
    applySelection,
    filter,
    retry: source.reload,
    keyOf,
    displayEntity,
  }));
  if (isViewed)
    return (
      <div className="sd-input sd-tree-select" data-tree-select-view="">
        {label && <span className="sd-input__label">{label}</span>}
        <span>{text || '--'}</span>
      </div>
    );
  const hint = error ? id + '-error' : helperText ? id + '-hint' : undefined;
  const placeholder = props.placeholder ?? t('core.form.tree-select.placeholder');
  const title = props.modalTitle ?? t('core.form.tree-select.modal-title');
  const appearance = props.appearance ?? props.form?.appearance;
  return (
    <div className="sd-input sd-tree-select" data-size={size} data-inline={isInline}>
      <div
        className="sd-input__field"
        data-floating={!isInline && !!label}
        data-raised={!!text || !!placeholder}
      >
        {label && <FieldLabel label={label} id={id} required={required} top={false} />}
        <Input
          id={id}
          name={field.name}
          value={text}
          size={inputSizes[size]}
          ref={input}
          readOnly
          disabled={disabled}
          role="combobox"
          aria-haspopup="dialog"
          aria-expanded={!!draft}
          aria-controls={draft ? id + '-picker' : undefined}
          required={required}
          aria-required={required}
          aria-label={props.ariaLabel || (!label ? placeholder || field.name : undefined)}
          aria-invalid={!!error}
          aria-describedby={hint}
          placeholder={placeholder}
          classNames={{ input: 'sd-input__editor sd-tree-select__trigger', root: 'sd-input__control' }}
          variant={isInline ? 'borderless' : appearance === 'fill' ? 'filled' : 'outlined'}
          status={error ? 'error' : undefined}
          data-tree-select-trigger=""
          data-autoid={autoId}
          data-disabled={disabled}
          data-invalid={!!error}
          data-empty={!text}
          data-required={required}
          data-error-message={error}
          onClick={open}
          onBlur={() => field.markAsTouched()}
          onKeyDown={(e) => {
            if (editable && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              open();
            }
          }}
          suffix={
            editable && clearable && !!keys.length && !required ? (
              <button
                type="button"
                className="sd-input__clear"
                aria-label={t('core.form.tree-select.clear')}
                data-autoid={autoId ? autoId + '-clear' : undefined}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  clear();
                  focus();
                }}
              >
                <CloseOutlined aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                tabIndex={-1}
                className="sd-input__clear"
                disabled={!editable}
                aria-label={title}
                onClick={open}
              >
                <ApartmentOutlined aria-hidden="true" />
              </button>
            )
          }
        />
      </div>
      {(error || helperText) && (
        <div className="sd-input__details">
          <span
            id={hint}
            role={error ? 'alert' : undefined}
            className={error ? (props.hideInlineError ? 'sd-input__hidden' : 'sd-input__error') : undefined}
          >
            {error || helperText}
          </span>
        </div>
      )}
      <SdModal
        open={!!draft}
        onOpenChange={(visible) => {
          if (!visible) cancel();
        }}
        title={title}
        autoId={autoId}
        width="520px"
        enableBackdropClose
        onSdClosed={focus}
        footer={
          <div className="sd-tree-select__actions">
            <SdButton title={t('core.form.tree-select.cancel')} onClick={cancel} />
            <SdButton
              title={t('core.form.tree-select.apply')}
              color="primary"
              type="fill"
              onClick={applySelection}
            />
          </div>
        }
      >
        <div id={id + '-picker'} className="sd-tree-select__body">
          <SdSearchField
            model={query}
            ariaLabel={t('core.form.tree-select.search')}
            placeholder={t('core.form.tree-select.search')}
            autoId={autoId ? autoId + '-search' : undefined}
            size={size === 'sm' ? 'sm' : 'md'}
            clearable
            onModelChange={filter}
            onCleared={() => filter('')}
          />
          <TreeView<T>
            source={source}
            tree={tree}
            autoId={autoId}
            filterText={query.trim()}
            itemTemplate={props.renderNode}
            selector={{
              visible: true,
              single: !multiple,
              cascade: props.cascade ?? 'independent',
              disabled: props.disabledNode,
            }}
            matchesSelection={(item) => active.some((key) => compareWith(keyOf(item), key))}
            onSelectChange={(event) => {
              if (!draft) return;
              const next = multiple
                ? mergeTreeKeys(active, loaded.map(keyOf), event.selectedItems.map(keyOf), compareWith)
                : event.selected
                  ? [keyOf(event.item)]
                  : [];
              setDraft({ ...draft, keys: next });
            }}
          />
        </div>
      </SdModal>
    </div>
  );
}
