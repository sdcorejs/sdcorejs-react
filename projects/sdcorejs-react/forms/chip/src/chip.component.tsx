import { fieldFlag } from '../../models/src/field-flag.js';
import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { isI18nKey } from '../../../i18n/index.js';
import { sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { useSdFormControl } from '../../models/index.js';
import { chipAutoId, ChipField, mayRemove, useChipLabels, useChipEditor } from './chip-field.js';
import { appendChips, splitPaste, defaultSeparators } from './chip.adapter.js';
import type { SdChipProps, SdChipValue } from './chip.types.js';

/** Controlled list. Separator keys and batch paste produce a single immutable update. */
export function SdChip({ ref, ...props }: SdChipProps) {
  const { model } = props;
  const addable = fieldFlag(props.addable, true);
  const addOnBlur = fieldFlag(props.addOnBlur, true);
  const separators = props.separators ?? defaultSeparators;
  const generated = useId();
  const id = props.id || 'C' + generated;
  const { t } = useSdI18n();
  // Folding and deduplication affect only the UI. Keep every key supplied by the owner on edits.
  const values = useMemo(() => model ?? [], [model]);
  const chips = useMemo(() => [...new Set(values.filter((v) => v != null && v !== ''))], [values]);
  const { max, validationError, requiredMessage } = useChipLabels('chip', values.length, props);
  const full = max > 0 && chips.length >= max;
  const [text, edit] = useState('');
  const [problem, refuse] = useState<string>();
  const sequence = useRef(0);
  const [notice, setNotice] = useState<{ id: number; text: string; duplicate?: SdChipValue }>();
  function announce(message: { text: string; duplicate?: SdChipValue } | undefined) {
    // Reinsert the text inside the persistent live region, even when two attempts have the same result.
    setNotice(message && { ...message, id: ++sequence.current });
  }
  useEffect(() => {
    if (notice?.duplicate === undefined) return;
    const timeout = setTimeout(() => setNotice(undefined), 1400);
    return () => clearTimeout(timeout);
  }, [notice]);
  const error = problem && isI18nKey(problem) ? t(problem) : problem;
  const field = useSdFormControl<readonly SdChipValue[]>({
    ...props,
    name: props.name || id,
    disabled: fieldFlag(props.disabled),
    required: fieldFlag(props.required),
    model: values,
    empty: !values.length,
    validationError,
    requiredMessage,
  });
  const { disabled, readonly, isViewed, required } = field;
  const editable = !disabled && !readonly && !isViewed;
  const {
    editor: input,
    focus,
    preview,
    leave,
  } = useChipEditor<HTMLInputElement>(!!props.renderPreview, disabled || isViewed);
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
    const result = appendChips(values, parts, props, chips.length);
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
        text: t('core.form.chip.duplicate', { value: String(result.duplicate) }),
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
  useImperativeHandle(ref, () => ({
    inputId: id,
    autoId: chipAutoId('chip', props.autoId),
    isViewed,
    chips,
    formControl: field,
    focus,
    add: (raw) => add([raw]),
    remove,
    clear,
  }));
  function blur() {
    leave();
    if (!editable || !addable || !text) return;
    if (!addOnBlur) reset();
    else if (!problem) add([text]);
  }
  const placeholder = full
    ? t('core.form.chip.full', { max })
    : props.placeholder || t('core.form.chip.placeholder');
  // "Press Enter" is no help in a field that nobody can write in.
  const hint = editable && addable;
  return (
    <ChipField
      kind="chip"
      options={props}
      values={chips}
      displayValues={values}
      preview={preview && props.renderPreview ? () => props.renderPreview?.(values) : undefined}
      field={field}
      id={id}
      text={String}
      duplicate={notice?.duplicate}
      inputError={error}
      message={notice && <span key={notice.id}>{notice.text}</span>}
      focus={focus}
      blur={blur}
      remove={remove}
      clear={clear}
      locked={locked}
    >
      {(folded, errorId, last, autoId) => (
        <input
          id={id}
          ref={input}
          className="sd-chip-field__editor sd-input__editor"
          autoComplete="off"
          name={field.name}
          value={text}
          data-autoid={autoId}
          data-disabled={disabled}
          data-required={required}
          data-value={sdSerializeDataValue(values)}
          data-error-message={field.errorMessage}
          data-count={values.length}
          data-empty={!values.length}
          data-folded={folded || !addable}
          placeholder={hint && !folded ? placeholder : undefined}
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
            } else if ((e.key === 'Backspace' || e.key === 'ArrowLeft') && !text && chips.length) {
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
