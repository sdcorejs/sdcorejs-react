// Adapted from SDCoreJS Angular v19 at 085d4788d (forms/entity-picker), MIT.
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Utilities } from '@sdcorejs/utils/fns';
import { useSdI18n } from '../../../core/index.js';
import { GlyphLoading, GlyphSearch, GlyphX } from '../../../components/icon/src/lucide.js';
import type { SdQuery } from '../../../components/query-bar/index.js';
import { SdLabel } from '../../label/index.js';
import { fieldFlag } from '../../models/src/field-flag.js';
import { useSdFormControl } from '../../models/index.js';
import {
  createPicks,
  hasKey,
  isAbort,
  mergeEntities,
  normalizePickerKeys,
  type Picks,
} from './entity-picker.adapter.js';
import { PickerDialog, type PickerDialogRef } from './entity-picker-dialog.js';
import type { SdEntityPickerModel, SdEntityPickerProps } from './entity-picker.types.js';
import { ariaName } from '../../../core/aria-name.js';

const nothing: readonly never[] = [];

/** A field for keys. The user picks the entities from a table with search, in a dialog. */
export function SdEntityPicker<T extends object = Record<string, unknown>, TKey = string | number>({
  ref,
  ...props
}: SdEntityPickerProps<T, TKey>) {
  const { model, provider, compareWith = Object.is, size = 'md', label, helperText } = props;
  const multiple = fieldFlag(props.multiple);
  const autoId = props.autoId ? 'forms-entity-picker-' + props.autoId : undefined;
  const { t } = useSdI18n();
  const generated = useId();
  const id = props.id || 'EP' + generated;
  const trigger = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<PickerDialogRef>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const keys = normalizePickerKeys<TKey>(model, multiple);
  const field = useSdFormControl<SdEntityPickerModel<TKey>>({
    ...props,
    name: props.name ?? id,
    disabled: fieldFlag(props.disabled),
    readonly: fieldFlag(props.readonly),
    required: fieldFlag(props.required),
    empty: !keys.length,
    requiredMessage: t('core.form.select.required'),
  });
  const { disabled, readonly, required, isInline, isViewed, visibleErrorMessage: error } = field;
  const editable = !disabled && !readonly && !isViewed;

  function keyOf(item: T): TKey {
    if (props.keySelector) return props.keySelector(item);
    return (props.valueField ? Utilities.getNestedValue(item, props.valueField) : item) as TKey;
  }
  function displayEntity(item: T) {
    if (props.displayWith) return props.displayWith(item);
    const value = props.displayField ? Utilities.getNestedValue(item, props.displayField) : keyOf(item);
    return String(value ?? '');
  }

  /** Entities by key, from the pages and from `hydrate`. */
  const [known, setKnown] = useState<readonly T[]>(nothing);
  const find = (key: TKey) => known.find((item) => compareWith(keyOf(item), key));
  const entitiesOf = (list: readonly TKey[]) => list.map(find).filter((item) => item !== undefined);
  const learn = (items: readonly T[]) =>
    setKnown((before) => mergeEntities(before, items, keyOf, compareWith));

  // Names for keys that no page has brought yet.
  /** Keys that were asked for without a result. */
  const [absent, setAbsent] = useState<readonly TKey[]>(nothing);
  const missing = provider?.hydrate
    ? keys.filter((key) => find(key) === undefined && !hasKey(absent, key, compareWith))
    : nothing;
  const [asked, setAsked] = useState<readonly TKey[]>(nothing);
  if (asked.length !== missing.length || !missing.every((key, index) => compareWith(key, asked[index]!)))
    setAsked(missing);
  const learnNames = useRef(learn);
  useLayoutEffect(() => {
    learnNames.current = learn;
  });
  useEffect(() => {
    if (!asked.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    // Skip the setup that StrictMode throws away.
    void Promise.resolve()
      .then(() => (signal.aborted ? [] : latest.current.provider?.hydrate?.(asked, signal)))
      .then((items) => {
        if (!signal.aborted) learnNames.current(items ?? []);
      })
      .catch((failure: unknown) => {
        if (!signal.aborted && !isAbort(failure)) latest.current.onLoadError?.(failure);
      })
      .finally(() => {
        if (!signal.aborted) setAbsent((before) => [...before, ...asked]);
      });
    return () => controller.abort();
  }, [asked]);

  const [query, setQuery] = useState<SdQuery<T>>({ filters: [], logic: 'AND', search: '' });
  /** `open` turns off first, and the dialog goes once it has closed on the screen. */
  const [dialog, setDialog] = useState<{ picks: Picks<TKey>; open: boolean }>();
  const opened = !!dialog?.open;

  function open() {
    if (!editable || opened) return;
    setAbsent(nothing);
    setDialog({ picks: createPicks(keys), open: true });
  }
  function close() {
    if (dialog) setDialog({ ...dialog, open: false });
    field.markAsTouched();
  }
  function commit(next: readonly TKey[]) {
    field.markAsTouched();
    if (next.length === keys.length && next.every((key, index) => compareWith(key, keys[index]!))) return;
    const value = multiple ? [...next] : (next[0] ?? null);
    field.markAsDirty();
    props.onModelChange?.(value);
    props.onSdChange?.(value);
  }
  function applySelection() {
    if (!opened) return;
    close();
    // The field may have been locked while the dialog was open.
    if (editable) commit(dialog.picks.keys());
  }
  function clear() {
    if (editable) commit([]);
  }
  const focus = () => trigger.current?.focus();
  useImperativeHandle(ref, () => ({
    formControl: field,
    focus,
    open,
    cancel: () => {
      if (opened) close();
    },
    applySelection,
    clear,
    retry: () => {
      setAbsent(nothing);
      dialogRef.current?.retry();
    },
    keyOf,
    displayEntity,
  }));

  const names = keys.map((key) => {
    const item = find(key);
    return item ? displayEntity(item) : String(key);
  });
  const text = names.join(', ');
  const chosen = props.renderSelected?.({ entities: entitiesOf(keys), keys });
  if (isViewed)
    return (
      <div className="sd-input sd-entity-picker" data-entity-picker-view="">
        {label && <span className="sd-input__label">{label}</span>}
        <span>{(keys.length && chosen) || text || '--'}</span>
      </div>
    );
  const title = props.modalTitle ?? t('core.form.entity-picker.modal-title');
  const placeholder = props.placeholder ?? t('core.form.entity-picker.placeholder');
  const hint = error ? id + '-error' : helperText ? id + '-hint' : undefined;
  const appearance = props.appearance ?? props.form?.appearance;
  return (
    <div className="sd-input sd-entity-picker" data-size={size} data-inline={isInline}>
      <div className="sd-input__field">
        {label && <SdLabel labelId={id + '-label'} label={label} required={required} />}
        <div
          className="sd-entity-picker__control"
          data-appearance={isInline ? 'inline' : appearance}
          data-disabled={disabled}
          data-invalid={!!error}
        >
          <button
            ref={trigger}
            type="button"
            id={id}
            className="sd-entity-picker__trigger"
            role="combobox"
            aria-haspopup="dialog"
            aria-expanded={opened}
            aria-controls={opened ? id + '-picker' : undefined}
            aria-label={ariaName(props) || (!label ? placeholder || field.name : undefined)}
            aria-labelledby={label && !ariaName(props) ? id + '-label' : undefined}
            aria-required={required}
            aria-readonly={readonly || undefined}
            aria-invalid={!!error}
            aria-describedby={hint}
            aria-busy={asked.length > 0 || undefined}
            disabled={disabled}
            data-entity-picker-trigger=""
            data-autoid={autoId}
            data-disabled={disabled}
            data-invalid={!!error}
            data-empty={!keys.length}
            data-required={required}
            data-error-message={error}
            onClick={open}
            onBlur={() => {
              if (!opened) field.markAsTouched();
            }}
          >
            {!keys.length ? (
              <span className="sd-entity-picker__placeholder">{placeholder}</span>
            ) : chosen ? (
              <span className="sd-entity-picker__value">{chosen}</span>
            ) : multiple ? (
              <>
                <span className="sd-input__hidden">{text}</span>
                <span className="sd-entity-picker__chips" aria-hidden="true">
                  {names.slice(0, 2).map((name, index) => (
                    <span key={index} className="sd-entity-picker__chip">
                      {name}
                    </span>
                  ))}
                  {names.length > 2 && (
                    <span className="sd-entity-picker__chip sd-entity-picker__chip--more">
                      +{names.length - 2}
                    </span>
                  )}
                </span>
              </>
            ) : (
              <span className="sd-entity-picker__value">{text}</span>
            )}
            <span className="sd-entity-picker__icon" aria-hidden="true">
              {asked.length ? <GlyphLoading /> : <GlyphSearch />}
            </span>
          </button>
          {editable && fieldFlag(props.clearable, true) && !!keys.length && !required && (
            <button
              type="button"
              className="sd-input__clear"
              aria-label={t('core.form.entity-picker.clear')}
              data-autoid={autoId && autoId + '-clear'}
              onClick={() => {
                clear();
                focus();
              }}
            >
              <GlyphX aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {(error || helperText) && (
        <div className="sd-input__details">
          <span
            id={hint}
            role={error ? 'alert' : undefined}
            className={
              error ? (fieldFlag(props.hideInlineError) ? 'sd-input__hidden' : 'sd-input__error') : undefined
            }
          >
            {error || helperText}
          </span>
        </div>
      )}
      {dialog && (
        <PickerDialog<T, TKey>
          ref={dialogRef}
          field={props}
          id={id + '-picker'}
          open={dialog.open}
          picks={dialog.picks}
          title={title}
          autoId={autoId}
          multiple={multiple}
          same={compareWith}
          keyOf={keyOf}
          displayEntity={displayEntity}
          entitiesOf={entitiesOf}
          query={query}
          onQuery={setQuery}
          onKnown={learn}
          onApply={applySelection}
          onCancel={close}
          onClosed={() => {
            setDialog(undefined);
            if (document.activeElement === document.body) focus();
          }}
        />
      )}
    </div>
  );
}
