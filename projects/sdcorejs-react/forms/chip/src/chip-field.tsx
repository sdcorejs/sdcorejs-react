import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Tooltip } from 'antd';
import { CloseOutlined, ExclamationCircleFilled, LockOutlined } from '@ant-design/icons';
import { useSdI18n } from '../../../core/index.js';
import type { SdFormControl } from '../../models/index.js';
import { FieldLabel } from '../../label/src/label.component.js';
import { safeViewLink } from '../../input/src/input.adapter.js';
import type { ChipOptions, SdChipValue } from './chip.types.js';

type ChipKind = 'chip' | 'chip-calendar';
type ChipFlag = ChipOptions<never, never>['disabled'];
export function chipFlag(value: ChipFlag, fallback = false) {
  return value === undefined ? fallback : value != null && value !== false && value !== 'false';
}
export function chipAutoId(kind: ChipKind, suffix?: string | null) {
  return suffix ? 'forms-' + kind + '-' + suffix : undefined;
}

export function useChipLabels(
  kind: ChipKind,
  count: number,
  props: Pick<ChipOptions<never, never>, 'minCount' | 'maxCount' | 'min' | 'max'>,
) {
  const { t } = useSdI18n();
  const min = props.minCount ?? props.min ?? 0;
  const max = props.maxCount ?? props.max ?? 0;
  const validationError =
    count > 0 && count < min
      ? t(`core.form.${kind}.minlength`, { min })
      : max > 0 && count > max
        ? t(`core.form.${kind}.maxlength`, { max })
        : undefined;
  return {
    max,
    full: max > 0 && count >= max,
    validationError,
    requiredMessage: t(`core.form.${kind}.required`),
  };
}
export function mayRemove<V>(value: V, removable?: boolean | ((item: V) => boolean) | null) {
  return typeof removable === 'function' ? removable(value) : removable !== false;
}

/** Focus after the custom button gives way to the control, without a delayed callback on a stale node. */
export function useChipEditor<T extends HTMLElement>(custom: boolean, blocked: boolean) {
  const editor = useRef<T>(null);
  const [editing, setEditing] = useState(false);
  const pointer = useRef<'idle' | 'pressed' | 'leaving'>('idle');
  if (editing && (blocked || !custom)) setEditing(false);
  useLayoutEffect(() => {
    const node = editor.current;
    if (!editing || !node) return;
    node.focus();
    // A shorter preview can move the next button between press and release.
    // Commit on blur as usual, but wait until release before swapping the editor out.
    const doc = node.ownerDocument;
    const press = () => {
      if (pointer.current === 'idle') pointer.current = 'pressed';
    };
    const release = () => {
      if (pointer.current === 'leaving') setEditing(false);
      pointer.current = 'idle';
    };
    // A touch tap can dispatch compatibility mouse events and focus *after* pointerup.
    doc.addEventListener('mousedown', press, true);
    doc.addEventListener('mouseup', release, true);
    doc.addEventListener('pointerdown', press, true);
    doc.addEventListener('pointerup', release, true);
    doc.addEventListener('pointercancel', release, true);
    doc.defaultView?.addEventListener('blur', release);
    return () => {
      pointer.current = 'idle';
      doc.removeEventListener('mousedown', press, true);
      doc.removeEventListener('mouseup', release, true);
      doc.removeEventListener('pointerdown', press, true);
      doc.removeEventListener('pointerup', release, true);
      doc.removeEventListener('pointercancel', release, true);
      doc.defaultView?.removeEventListener('blur', release);
    };
  }, [editing]);
  return {
    editor,
    preview: custom && !editing,
    focus() {
      if (blocked) return;
      if (custom) setEditing(true);
      editor.current?.focus();
    },
    leave() {
      if (pointer.current === 'idle') setEditing(false);
      else pointer.current = 'leaving';
    },
  };
}

function ChipText({ title, focused }: { title: string; focused: boolean }) {
  const text = useRef<HTMLSpanElement>(null);
  const [hover, setHover] = useState(false);
  const [cut, setCut] = useState(false);
  const active = hover || focused;
  // Only measure the active chip. Narrow containers may clip text well before the 240px cap.
  useLayoutEffect(() => {
    const node = text.current;
    if (!active || !node) return;
    const measure = () => setCut(node.scrollWidth > node.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [title, active]);
  return (
    <Tooltip
      getPopupContainer={(node) => node.closest<HTMLElement>('.sd-chip-field') ?? node.ownerDocument.body}
      title={title}
      open={active && cut}
      trigger={[]}
    >
      <span
        ref={text}
        className="sd-chip-field__text"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        {title}
      </span>
    </Tooltip>
  );
}

interface FieldProps<V extends SdChipValue, M> {
  kind: ChipKind;
  options: ChipOptions<V, M>;
  field: SdFormControl<M>;
  values: readonly V[];
  displayValues?: readonly V[];
  preview?: () => ReactNode;
  hasDraft?: boolean;
  id: string;
  text: (v: V) => string;
  duplicate?: V;
  inputError?: string;
  focus: () => void;
  blur?: () => void;
  remove: (v: V) => void;
  clear: () => void;
  locked?: () => void;
  children: (
    folded: boolean,
    errorId: string | undefined,
    last: () => void,
    autoId: string | undefined,
  ) => ReactNode;
  message?: ReactNode;
  calendar?: {
    open: boolean;
    show: () => void;
    name: (v: V) => string;
    toggle: ReactNode;
    panel: ReactNode;
  };
}
export function ChipField<V extends SdChipValue, M>({
  kind,
  options,
  field,
  id,
  values,
  displayValues = values,
  preview,
  hasDraft,
  text,
  duplicate,
  inputError,
  remove,
  clear,
  focus,
  blur,
  locked,
  children,
  message,
  calendar,
}: FieldProps<V, M>) {
  const { t } = useSdI18n();
  const [within, setWithin] = useState(false);
  const [focusedChip, setFocusedChip] = useState<V>();
  const moreButton = useRef<HTMLButtonElement>(null);
  const autoId = chipAutoId(kind, options.autoId);
  const { label, removable, maxVisible } = options;
  const hideInlineError = chipFlag(options.hideInlineError);
  const clearable = chipFlag(options.clearable);
  const { required, disabled, readonly, isInline, isViewed } = field;
  const editable = !disabled && !readonly && !isViewed;
  const error = inputError || (field.touched ? field.errorMessage : undefined);
  const max = options.maxCount ?? options.max ?? 0;
  if (isViewed) {
    const url = safeViewLink(options.hyperlink);
    const content = displayValues.map((v) => text(v) || '--').join(', ') || '--';
    return (
      <div className="sd-input">
        {options.renderLabel
          ? options.renderLabel(label ?? undefined)
          : label && <span className="sd-input__label">{label}</span>}
        {options.renderView ? (
          options.renderView(values)
        ) : preview ? (
          preview()
        ) : url ? (
          <a href={url}>{content}</a>
        ) : (
          <span>{content}</span>
        )}
      </div>
    );
  }
  const top = options.labelPlacement === 'top';
  const floating = !!label && !top && !isInline;
  const raised = options.floatLabel === 'always' || !!values.length || !!hasDraft;
  const expanded = calendar?.open ?? within;
  const shown = expanded || maxVisible == null || maxVisible < 0 ? values : values.slice(0, maxVisible);
  const more = values.length - shown.length;
  const lockedLabel = t(`core.form.${kind}.locked`);
  const canClear = editable && clearable && !required && values.some((v) => mayRemove(v, removable));
  const allowClear = calendar ? canClear : editable && clearable && !required;
  const errorId = error ? id + '-error' : undefined;
  const clearLabel = t(`core.form.${kind}.clear`);
  const last = () => {
    const target = document.getElementById(id + '-chip-' + (shown.length - 1));
    target?.focus();
  };
  return (
    <div
      className="sd-input sd-chip-field"
      data-size={options.size ?? 'md'}
      data-inline={isInline}
      data-invalid={!!error}
      onFocus={(event) => {
        // Keep the overflow trigger mounted until keyboard activation moves focus to the editor.
        if (!preview && !moreButton.current?.contains(event.target)) setWithin(true);
      }}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget) || calendar?.open) return;
        setWithin(false);
        field.markAsTouched();
        if (!preview) blur?.();
      }}
    >
      {top &&
        (options.renderLabel ? (
          <label className="sd-input__label" htmlFor={preview ? undefined : id}>
            {options.renderLabel(label ?? undefined)}
          </label>
        ) : (
          label &&
          (preview ? (
            <span className="sd-input__label">{label}</span>
          ) : (
            <FieldLabel label={label} required={required} id={id} top />
          ))
        ))}
      {preview ? (
        <button type="button" className="sd-chip-field__preview" disabled={disabled} onClick={focus}>
          {preview()}
        </button>
      ) : (
        <>
          <div className="sd-input__field" data-floating={floating} data-raised={raised}>
            {!top && label && <FieldLabel label={label} required={required} id={id} top={false} />}
            <div
              className="sd-chip-field__row"
              data-open={calendar?.open}
              onClick={
                calendar && editable
                  ? (event) => {
                      if (
                        event.target instanceof Element &&
                        !event.target.closest('button, .sd-chip-field__item')
                      )
                        calendar.show();
                    }
                  : undefined
              }
              data-appearance={options.appearance ?? options.form?.appearance ?? 'outline'}
            >
              <div className="sd-chip-field__items">
                {shown.map((v, i) => {
                  const allowed = mayRemove(v, removable);
                  const title = text(v);
                  const accessible = calendar?.name(v) ?? title;
                  const removeLabel =
                    kind === 'chip'
                      ? t('core.form.chip.remove', { value: title })
                      : t('core.form.chip-calendar.remove', { date: accessible });
                  return (
                    <span
                      key={typeof v + '-' + v}
                      role="group"
                      aria-label={allowed ? accessible : accessible + ', ' + lockedLabel}
                      id={id + '-chip-' + i}
                      className="sd-chip-field__item"
                      data-locked={!allowed}
                      data-duplicate={v === duplicate}
                      tabIndex={-1}
                      onFocus={(e) => {
                        if (e.target === e.currentTarget) setFocusedChip(v);
                      }}
                      onBlur={() => setFocusedChip(undefined)}
                      onClick={(e) => {
                        if (e.target instanceof Element && !e.target.closest('button')) focus();
                      }}
                      onKeyDown={(e) => {
                        if (!editable) return;
                        if (e.key === 'Delete' || e.key === 'Backspace') {
                          e.preventDefault();
                          if (allowed) remove(v);
                          else locked?.();
                        }
                        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                          e.preventDefault();
                          const n = i + (e.key === 'ArrowLeft' ? -1 : 1);
                          if (n >= shown.length) focus();
                          else if (n >= 0)
                            e.currentTarget.ownerDocument.getElementById(id + '-chip-' + n)?.focus();
                        }
                      }}
                    >
                      <ChipText title={title} focused={focusedChip === v} />
                      {editable &&
                        (allowed ? (
                          <button
                            type="button"
                            aria-label={removeLabel}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => remove(v)}
                          >
                            <CloseOutlined aria-hidden="true" />
                          </button>
                        ) : (
                          <span title={lockedLabel}>
                            <LockOutlined aria-hidden="true" />
                          </span>
                        ))}
                    </span>
                  );
                })}
                {!!more && (
                  <button
                    type="button"
                    className="sd-chip-field__more"
                    ref={moreButton}
                    data-autoid={autoId ? autoId + '-more' : undefined}
                    disabled={disabled}
                    aria-label={t(`core.form.${kind}.more`, { count: more })}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={calendar?.show ?? focus}
                  >
                    +{more}
                  </button>
                )}
                {children(!!more, errorId, last, autoId)}
              </div>
              {hideInlineError && error && (
                <span className="sd-input__error" aria-hidden="true" title={error}>
                  <ExclamationCircleFilled />
                </span>
              )}
              {allowClear && (
                <button
                  type="button"
                  className="sd-input__clear"
                  aria-label={clearLabel}
                  data-autoid={autoId ? autoId + '-clear' : undefined}
                  title={clearLabel}
                  disabled={!canClear}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={clear}
                >
                  <CloseOutlined aria-hidden="true" />
                </button>
              )}
              {calendar?.toggle}
            </div>
          </div>
          <div className="sd-input__details">
            {error && (
              <span
                id={errorId}
                role="alert"
                className={hideInlineError ? 'sd-input__hidden' : 'sd-input__error'}
              >
                {error}
              </span>
            )}
            {!calendar && max > 0 && (
              <span className="sd-input__counter" data-full={values.length >= max}>
                {values.length}/{max}
              </span>
            )}
          </div>
        </>
      )}
      {calendar?.panel}
      <span className="sd-input__hidden" role="status">
        {message}
      </span>
    </div>
  );
}
