import { useId, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { fieldFlag, type FieldFlag } from '../../models/src/field-flag.js';
import { useSdFormControl, type SdFormControl } from '../../models/index.js';
import { FieldLabel } from '../../label/src/label.component.js';
import { sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { safeViewLink } from '../../input/src/input.adapter.js';
import { sdNormalizeTime } from '../../time/src/time-value.js';
import { TimeEditor, minuteStep, type TimeProps, type EditorRef } from '../../time/src/time-editor.js';
import { sdValidateTimeRange, type SdTimeRangeValue } from './time-range-value.js';

export type SdTimeRangeModelValue = SdTimeRangeValue | null | undefined;
export interface SdTimeRangeProps extends TimeProps<SdTimeRangeModelValue> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdTimeRangeRef>;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  fromPlaceholder?: string;
  toPlaceholder?: string;
  allowOpenEnded?: FieldFlag;
}
export interface SdTimeRangeRef {
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<SdTimeRangeModelValue>;
  /** Empties the field, as its button does. */
  clear(): void;
  /** Moves the focus to the field. */
  focus(): void;
}

type Endpoint = 'from' | 'to';
function useEndpoint(model: string | null | undefined) {
  const [draft, edit] = useState<{ base: typeof model; text: string }>();
  if (draft && draft.base !== model) edit(undefined);
  return {
    text: draft && draft.base === model ? draft.text : (sdNormalizeTime(model) ?? model ?? ''),
    stage: (text?: string) => edit(text === undefined ? undefined : { base: model, text }),
  };
}

export function SdTimeRange({ ref, ...props }: SdTimeRangeProps) {
  const { model, label, helperText, min, max } = props;
  const allowOpenEnded = fieldFlag(props.allowOpenEnded);
  const autoId = props.autoId ? 'forms-time-range-' + props.autoId : undefined;
  const { t } = useSdI18n();
  const id = 'R' + useId();
  const editor = useRef<EditorRef>(null);
  const from = useEndpoint(model?.from);
  const to = useEndpoint(model?.to);
  const ends = { from, to };
  const step = minuteStep(props.step);
  const code = sdValidateTimeRange({ from: from.text, to: to.text }, { min, max, step, allowOpenEnded });
  const reason =
    code &&
    (
      {
        fromMin: 'min',
        toMin: 'min',
        fromMax: 'max',
        toMax: 'max',
        fromStep: 'step',
        toStep: 'step',
        fromTime: 'invalid',
        toTime: 'invalid',
        range: 'range',
        incomplete: 'incomplete',
        required: 'required',
      } as const
    )[code];
  // One end is empty or no time yet: the user is on the way to the other one.
  const partial = reason === 'invalid' || reason === 'incomplete' || reason === 'required';
  const field = useSdFormControl<SdTimeRangeModelValue>({
    ...props,
    name: props.name ?? id,
    disabled: fieldFlag(props.disabled),
    readonly: fieldFlag(props.readonly),
    required: fieldFlag(props.required),
    empty: !from.text.trim() || !to.text.trim(),
    requiredMessage: t('core.form.time-range.required'),
    validationError: reason
      ? t(`core.form.time-range.${reason}`, {
          min: min ?? '',
          max: max ?? '',
          step,
        })
      : undefined,
    unfinished: partial,
    onReset: () => {
      from.stage();
      to.stage();
    },
  });
  const editable = !field.disabled && !field.readonly && !field.isViewed;
  const error = field.visibleErrorMessage;
  const merge = (side: Endpoint, value: string | null): SdTimeRangeValue => ({
    from: model?.from ?? null,
    to: model?.to ?? null,
    [side]: value,
  });
  function publish(next: SdTimeRangeValue) {
    if (next.from === (model?.from ?? null) && next.to === (model?.to ?? null)) return;
    props.onModelChange?.(next);
    props.onSdChange?.(next);
  }
  function commit(side: Endpoint, text: string) {
    if (!editable) return;
    field.markAsDirty();
    const value = sdNormalizeTime(text);
    if (!value && text.trim()) {
      ends[side].stage(text);
      return;
    }
    ends[side].stage();
    publish(merge(side, value));
  }
  useImperativeHandle(ref, () => ({
    formControl: field,
    focus: () => editor.current?.focus(),
    clear() {
      if (!editable || (!from.text && !to.text && !model?.from && !model?.to)) return;
      field.markAsTouched();
      field.markAsDirty();
      from.stage();
      to.stage();
      publish({ from: null, to: null });
    },
  }));
  const href = safeViewLink(props.hyperlink);
  const summary = from.text || to.text ? `${from.text} → ${to.text}` : '--';
  const names = { from: t('core.form.time-range.from'), to: t('core.form.time-range.to') };
  const title = props['aria-label'] || label;
  const group = title || names.from + ' / ' + names.to;
  return (
    <fieldset
      className="sd-time"
      aria-label={group}
      data-autoid={autoId}
      data-disabled={field.disabled}
      data-invalid={!!field.visibleErrorMessage}
      data-empty={!from.text && !to.text}
      data-value={sdSerializeDataValue(model)}
      data-required={field.required}
      data-error-message={field.errorMessage}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) field.markAsTouched();
      }}
    >
      {label && (
        <legend className="sd-field-legend">
          {field.isViewed && props.renderLabel ? props.renderLabel(label) : label}
          {field.required && (
            <span className="sd-label__required" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </legend>
      )}
      {field.isViewed ? (
        props.renderView ? (
          props.renderView(model, summary)
        ) : href ? (
          <a href={href}>{summary}</a>
        ) : (
          <span>{summary}</span>
        )
      ) : (
        <div className="sd-time__pair">
          {(['from', 'to'] as const).map((side) => (
            <div key={side} className="sd-input" data-size={props.size ?? 'md'} data-inline={field.isInline}>
              <FieldLabel id={id + side} label={names[side]} required={false} />
              <TimeEditor
                {...props}
                ref={side === 'from' ? editor : undefined}
                id={id + side}
                name={field.name + '-' + side}
                label={title ? title + ': ' + names[side] : names[side]}
                placeholder={side === 'from' ? props.fromPlaceholder : props.toPlaceholder}
                autoId={autoId ? autoId + '-' + side : undefined}
                value={ends[side].text}
                step={step}
                inline={field.isInline}
                appearance={props.appearance ?? props.form?.appearance}
                clearable={fieldFlag(props.clearable, true)}
                required={field.required}
                invalid={!!field.visibleErrorMessage}
                message={field.errorMessage}
                disabled={field.disabled}
                readonly={field.readonly}
                error={error}
                description={error || helperText ? id + '-note' : undefined}
                onInput={(text) => commit(side, text)}
                onFinish={field.markAsTouched}
                onBlur={(completed) => {
                  // Text that is no time shows its error here. A missing end waits until both ends were left.
                  if (!completed && ends[side].text && !sdNormalizeTime(ends[side].text))
                    field.markAsTouched();
                  props.onSdBlur?.(completed ? merge(side, completed) : model);
                }}
              />
            </div>
          ))}
        </div>
      )}
      {!field.isViewed && (error || helperText) && (
        <div className="sd-input__details">
          <span
            id={id + '-note'}
            role={error ? 'alert' : undefined}
            className={
              error ? (fieldFlag(props.hideInlineError) ? 'sd-input__hidden' : 'sd-input__error') : undefined
            }
          >
            {error || helperText}
          </span>
        </div>
      )}
    </fieldset>
  );
}
