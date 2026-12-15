import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { isI18nKey } from '../../../i18n/index.js';
import { useSdFormControl } from '../../models/index.js';
import { ChipField, mayRemove, useChipLabels } from './chip-field.js';
import { appendChips, splitPaste, defaultSeparators } from './chip.adapter.js';
import type { SdChipProps, SdChipValue } from './chip.types.js';

/** Controlled list. Separator keys and batch paste produce a single immutable update. */
export function SdChip({ ref, ...props }: SdChipProps) {
  const { model, addable = true, addOnBlur = true, separators = defaultSeparators } = props;
  const generated = useId();
  const id = props.id || 'C' + generated;
  const input = useRef<HTMLInputElement>(null);
  const { t } = useSdI18n();
  const values = useMemo(() => [...new Set((model ?? []).filter((v) => v != null && v !== ''))], [model]);
  const { max, full, validationError, requiredMessage } = useChipLabels('chip', values.length, props);
  const [text, edit] = useState('');
  const [problem, refuse] = useState<string>();
  const [notice, announce] = useState<{ text: string; duplicate?: string }>();
  useEffect(() => {
    if (!notice?.duplicate) return;
    const timeout = setTimeout(() => announce(undefined), 1400);
    return () => clearTimeout(timeout);
  }, [notice]);
  const error = problem && isI18nKey(problem) ? t(problem) : problem;
  const field = useSdFormControl<readonly SdChipValue[]>({
    ...props,
    name: props.name ?? id,
    model: values,
    empty: !values.length,
    validationError: error || validationError,
    requiredMessage,
  });
  const { disabled, readonly, isViewed, required } = field;
  const editable = !disabled && !readonly && !isViewed;
  function focus() {
    input.current?.focus();
  }
  function change(next: SdChipValue[]) {
    if (!editable) return;
    field.markAsDirty();
    props.onModelChange?.(next);
    props.onSdChange?.(next);
  }
  function reset(draft = '') {
    edit(draft);
    refuse(undefined);
    announce(undefined);
  }
  function add(parts: string[]) {
    if (!editable || !addable) return;
    const result = appendChips(values, parts, props);
    if (result.added) change(result.next);
    edit(result.kept);
    refuse(result.error);
    if (parts.length > 1) {
      const notes = [t('core.form.chip.added', { count: result.added })];
      if (result.skipped) notes.push(t('core.form.chip.skipped', { count: result.skipped }));
      if (result.full) notes.push(t('core.form.chip.full', { max }));
      announce({ text: notes.join(' · ') });
    } else if (result.duplicate !== undefined)
      announce({
        text: t('core.form.chip.duplicate', { value: result.duplicate }),
        duplicate: result.duplicate,
      });
    else if (result.full) announce({ text: t('core.form.chip.full', { max }) });
    else announce(undefined);
  }
  function locked() {
    announce({ text: t('core.form.chip.locked') });
  }
  function remove(value: SdChipValue) {
    if (!editable || !values.includes(value)) return;
    if (!mayRemove(value, props.removable)) return locked();
    reset();
    change(values.filter((v) => v !== value));
    focus();
  }
  function clear() {
    if (!editable) return;
    reset();
    const next = values.filter((v) => !mayRemove(v, props.removable));
    if (next.length !== values.length) change(next);
    focus();
  }
  useImperativeHandle(ref, () => ({ formControl: field, focus, add: (raw) => add([raw]), remove, clear }));
  function blur() {
    if (!editable || !addable || !text) return;
    if (!addOnBlur) reset();
    else if (!problem) add([text]);
  }
  const placeholder = full
    ? t('core.form.chip.full', { max })
    : props.placeholder || t('core.form.chip.placeholder');
  return (
    <ChipField
      kind="chip"
      options={props}
      values={values}
      field={field}
      id={id}
      text={String}
      duplicate={notice?.duplicate}
      inputError={error}
      message={notice?.text}
      focus={focus}
      blur={blur}
      remove={remove}
      clear={clear}
      locked={locked}
    >
      {(folded, errorId, last) => (
        <input
          id={id}
          ref={input}
          className="sd-chip-field__editor"
          autoComplete="off"
          name={field.name}
          value={text}
          data-autoid={props.autoId}
          data-count={values.length}
          data-empty={!values.length}
          data-folded={folded || !addable}
          placeholder={addable && !folded ? placeholder : undefined}
          disabled={disabled}
          readOnly={readonly || !addable}
          tabIndex={addable ? 0 : -1}
          aria-label={props['aria-label'] || (!props.label ? placeholder : undefined)}
          aria-invalid={!!errorId}
          aria-describedby={errorId}
          aria-required={required}
          onChange={(e) => {
            if (editable && addable) reset(e.currentTarget.value);
          }}
          onKeyDown={(e) => {
            if (!editable || !addable || e.nativeEvent.isComposing) return;
            if (separators.includes(e.key)) {
              e.preventDefault();
              add([e.currentTarget.value]);
            } else if ((e.key === 'Backspace' || e.key === 'ArrowLeft') && !text && values.length) {
              e.preventDefault();
              last();
            }
          }}
          onPaste={(e) => {
            if (!editable || !addable) return;
            const parts = splitPaste(
              e.clipboardData.getData('text') || e.clipboardData.getData('text/plain'),
              separators,
            );
            if (parts.length > 1) {
              e.preventDefault();
              add(parts);
            }
          }}
        />
      )}
    </ChipField>
  );
}
