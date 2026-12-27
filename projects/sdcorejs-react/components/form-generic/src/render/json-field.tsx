// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-render/components/item/components/json), MIT.
import { useId, useState } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { useSdFormControl } from '../../../../forms/models/index.js';
import { SdCodeEditor } from '../../../code-editor/index.js';
import type { SdFormGenericJson } from '../models/form-generic-field.model.js';
import { sdParseJsonText } from '../rules/form-generic-validation.js';
import { useField, type FieldProps } from './field-context.js';

const textOf = (value: unknown) =>
  value === undefined || value === null ? '' : (JSON.stringify(value) ?? '');

/** JSON as text. The form checks the text, and the value of the form holds what it says. */
export function JsonField({ field, value, viewed, disabled, required }: FieldProps<SdFormGenericJson>) {
  const { t } = useSdI18n();
  const id = useId();
  const { set, common } = useField({ field, disabled, required });
  const given = textOf(value);
  // The text as typed, for the value it was typed over or gave. View mode shows the value.
  const [typed, edit] = useState<{ given: string; text: string }>();
  const draft = !viewed && typed?.given === given ? typed.text : undefined;
  const text = draft ?? given;
  const broken = !sdParseJsonText(text).valid;
  const control = useSdFormControl<string>({
    form: common.form,
    name: common.name,
    model: text,
    disabled,
    viewed,
    required,
    empty: !text.trim(),
    requiredMessage: t('core.form.input.required'),
    validationError: broken && !viewed ? t('core.component.form-generic.json.invalid') : undefined,
  });
  const error = viewed ? undefined : control.visibleErrorMessage;
  function change(next: string) {
    const parsed = sdParseJsonText(next);
    control.markAsTouched();
    edit({ given: parsed.valid ? textOf(parsed.value) : given, text: next });
    if (parsed.valid) set(parsed.value);
  }
  return (
    <div
      className="sd-form-render__json"
      role="group"
      data-autoid={'form-generic-json-' + field.key}
      aria-labelledby={id + 'label'}
      aria-describedby={error ? id + 'error' : field.helperText ? id + 'helper' : undefined}
    >
      <span className="sd-form-render__label" id={id + 'label'}>
        {common.label}
        {required && (
          <span className="sd-form-render__required" aria-hidden="true">
            {' *'}
          </span>
        )}
      </span>
      <SdCodeEditor
        language="json"
        maxHeight="320px"
        model={draft ?? (typeof value === 'string' ? given : value)}
        ariaLabel={common.label}
        describedBy={error ? id + 'error' : field.helperText ? id + 'helper' : undefined}
        invalid={!!error}
        required={required}
        viewed={viewed || disabled}
        onTextChange={change}
      />
      {error ? (
        <span className="sd-form-render__error" role="alert" id={id + 'error'}>
          {error}
        </span>
      ) : (
        field.helperText && (
          <span className="sd-form-render__helper" id={id + 'helper'}>
            {field.helperText}
          </span>
        )
      )}
    </div>
  );
}
