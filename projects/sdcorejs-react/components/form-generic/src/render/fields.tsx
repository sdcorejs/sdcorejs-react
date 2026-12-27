// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-render/components/item), MIT.
import { StringUtilities } from '@sdcorejs/utils/fns';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSdConfiguration, useSdI18n } from '../../../../core/index.js';
import { SdCheckbox } from '../../../../forms/checkbox/index.js';
import { SdChip } from '../../../../forms/chip/index.js';
import { SdChipCalendar } from '../../../../forms/chip-calendar/index.js';
import { SdDate } from '../../../../forms/date/index.js';
import { SdDatetime } from '../../../../forms/datetime/index.js';
import { SdInput } from '../../../../forms/input/index.js';
import { SdInputNumber } from '../../../../forms/input-number/index.js';
import type { SdSearch } from '../../../../forms/models/index.js';
import { SdRadio } from '../../../../forms/radio/index.js';
import { SdSelect } from '../../../../forms/select/index.js';
import { SdTextarea } from '../../../../forms/textarea/index.js';
import { SdTime } from '../../../../forms/time/index.js';
import type { I18nKey } from '../../../../i18n/index.js';
import { sdSafeHtml } from '../../../../pipes/index.js';
import { useSdDateTime, type SdDateTimeService } from '../../../../services/date-time/index.js';
import { sdIsExternalHttpUrl } from '../../../../utilities/extensions/index.js';
import { SdUploadFile, type SdUploadFileKey, type SdUploadFileRef } from '../../../upload-file/index.js';
import { SdView } from '../../../view/index.js';
import type {
  SdFormGenericCatalogItem,
  SdFormGenericHtmlDefinition,
} from '../models/form-generic-config.model.js';
import type {
  SdFormGenericCheckbox,
  SdFormGenericChipCalendar,
  SdFormGenericChipString,
  SdFormGenericDatetime,
  SdFormGenericField,
  SdFormGenericHtml,
  SdFormGenericNumber,
  SdFormGenericRadio,
  SdFormGenericSelect,
  SdFormGenericTextarea,
  SdFormGenericTextfield,
  SdFormGenericTime,
  SdFormGenericUpload,
} from '../models/form-generic-field.model.js';
import {
  SD_FORM_GENERIC_PASSWORD_MASK,
  sdIsValidPattern,
  sdNumberPrecision,
  sdNumberSubtype,
  sdNumberSuffix,
  sdTextInputSpec,
  sdTextPresetValidates,
  sdTextSubtype,
  sdValidateNumberPreset,
  sdValidateTextPreset,
  type SdFormGenericPresetError,
} from '../presets/form-generic-presets.js';
import { SD_FORM_GENERIC_DEFAULT_PRECISION, sdDisplayValue } from '../rules/form-generic-display.js';
import { sdIsTimeValue } from '../rules/form-generic-validation.js';
import { sdCatalogKey, sdFillPatch } from '../rules/form-generic-values.js';
import { useField, useFieldContext, type FieldProps } from './field-context.js';
import { JsonField } from './json-field.js';
import { sameValue, useKept } from './same-value.js';

type Nullable<T> = T | null | undefined;

/** A stable validator for a kind of text or number. A new function would start the validation again. */
function usePreset<T extends SdFormGenericField>(
  field: T,
  check: (field: T, value: unknown) => SdFormGenericPresetError | null,
) {
  const { t } = useSdI18n();
  return useCallback(
    (value: unknown) => {
      const error = check(field, value);
      return error ? t(error.key as I18nKey, error.params) : '';
    },
    [check, field, t],
  );
}

function TextField({ field, value, viewed, ...state }: FieldProps<SdFormGenericTextfield>) {
  const { common, set, labelPlacement } = useField({ field, ...state });
  const preset = usePreset(field, sdValidateTextPreset);
  const spec = sdTextInputSpec(field);
  const text = value as Nullable<string>;
  const { validation } = field;
  const pattern = validation?.pattern?.value;
  // Not even the length of a password shows in view mode.
  if (viewed && sdTextSubtype(field) === 'password')
    return <SdView label={common.label} display={text ? SD_FORM_GENERIC_PASSWORD_MASK : null} />;
  const link = typeof text === 'string' ? text.trim() : '';
  return (
    <SdInput
      {...common}
      {...spec}
      labelPlacement={labelPlacement}
      helperText={field.helperText}
      placeholder={field.placeholder}
      model={text}
      onModelChange={set}
      validator={!viewed && sdTextPresetValidates(field) ? preset : undefined}
      minlength={viewed ? undefined : validation?.minLength}
      maxlength={viewed ? undefined : validation?.maxLength}
      pattern={!viewed && pattern && sdIsValidPattern(pattern) ? pattern : undefined}
      patternErrorMessage={validation?.pattern?.message}
      hyperlink={sdTextSubtype(field) === 'url' && sdIsExternalHttpUrl(link) ? link : undefined}
      viewed={viewed}
    />
  );
}

function TextareaField({ field, value, viewed, ...state }: FieldProps<SdFormGenericTextarea>) {
  const { common, set, labelPlacement } = useField({ field, ...state });
  return (
    <SdTextarea
      {...common}
      labelPlacement={labelPlacement}
      helperText={field.helperText}
      placeholder={field.placeholder}
      model={value as Nullable<string>}
      onModelChange={set}
      minlength={viewed ? undefined : field.validation?.minLength}
      maxlength={viewed ? undefined : field.validation?.maxLength}
      viewed={viewed}
    />
  );
}

/** The value as text, for fields whose own view mode shows less than the generic form. */
function ValueView({ field, value }: { field: SdFormGenericField; value: unknown }) {
  const { format } = useSdConfiguration();
  const dateTime = useSdDateTime();
  const display = sdDisplayValue(field, value, {
    numberFormat: format.number,
    dateFormat: (input, pattern) => dateTime.toFormat(input, pattern),
  });
  return <SdView label={field.label || field.key} display={display} />;
}

const numberOf = (value: unknown) => (typeof value === 'number' ? value : undefined);

function NumberField({ field, value, viewed, ...state }: FieldProps<SdFormGenericNumber>) {
  const { common, set, labelPlacement } = useField({ field, ...state });
  const preset = usePreset(field, sdValidateNumberPreset);
  if (viewed) return <ValueView field={field} value={value} />;
  const precision = sdNumberPrecision(field) ?? SD_FORM_GENERIC_DEFAULT_PRECISION;
  const min = numberOf(field.validation?.min);
  const known = !!sdNumberSubtype(field);
  // The keyboard of a phone has no minus sign for numbers, so only use it when none is needed.
  const keyboard = known && min !== undefined && min >= 0;
  return (
    <SdInputNumber
      {...common}
      labelPlacement={labelPlacement}
      helperText={field.helperText}
      placeholder={field.placeholder}
      inputmode={keyboard ? (precision === 0 ? 'numeric' : 'decimal') : undefined}
      model={value as Nullable<number>}
      onModelChange={set}
      precision={precision}
      validator={known ? preset : undefined}
      min={min}
      max={numberOf(field.validation?.max)}
      suffix={sdNumberSuffix(field)}
    />
  );
}

/** The items of a catalog without search. The last ones stay until the new ones arrive. */
function useCatalogItems(
  field: SdFormGenericSelect | SdFormGenericRadio,
  id: string | undefined,
  params: Record<string, unknown>,
): readonly SdFormGenericCatalogItem[] {
  const { catalog, read } = useFieldContext();
  const [items, setItems] = useState<readonly SdFormGenericCatalogItem[]>([]);
  useEffect(() => {
    if (!id) return;
    let current = true;
    catalog.load(id, params, { field, ...read() }).then(
      (loaded) => current && setItems(loaded),
      () => current && setItems([]),
    );
    return () => {
      current = false;
    };
  }, [catalog, field, id, params, read]);
  return items;
}

function SelectField({ field, value, viewed, link, params, ...state }: FieldProps<SdFormGenericSelect>) {
  const { common, labelPlacement } = useField({ field, ...state });
  const { catalog, patch, read } = useFieldContext();
  const { options } = field;
  const id = options?.source === 'catalog' ? options.catalog : undefined;
  const search = !!id && !!catalog.catalog(id)?.search;
  const loaded = useCatalogItems(field, search ? undefined : id, params);
  // Items by value, as loaded or found, so that a choice can fill other fields.
  const seen = useRef(new Map<string, SdFormGenericCatalogItem>());
  const find = useCallback<SdSearch<SdFormGenericCatalogItem>>(
    async (request) => {
      if (!id) return [];
      const context = { field, ...read() };
      if (request.type === 'VALUE') {
        const values = [request.value]
          .flat()
          .filter((item) => item !== undefined && item !== null && item !== '')
          .map(String);
        const labels = await catalog.labels(id, values, params, context);
        return values.flatMap((item) => {
          const label = labels[item];
          return label === undefined ? [] : [seen.current.get(item) ?? { value: item, label }];
        });
      }
      const items = await catalog.search(id, request.searchText ?? '', params, context);
      for (const item of items) seen.current.set(item.value, item);
      return items;
    },
    [catalog, field, id, params, read],
  );
  const fixed = options?.source === 'static' ? options.items : undefined;
  return (
    <SdSelect<SdFormGenericCatalogItem>
      {...common}
      labelPlacement={labelPlacement}
      helperText={field.helperText}
      placeholder={field.placeholder}
      items={search ? find : id ? loaded : (fixed ?? [])}
      cacheChecksum={id && sdCatalogKey(id, params)}
      valueField="value"
      displayField="label"
      disabledField="disabled"
      multiple={!!field.multiple}
      model={value as string | string[] | null | undefined}
      onModelChange={(next) => {
        const fill = options?.source === 'catalog' && !field.multiple ? options.fill : undefined;
        const chosen = next === null || next === '' ? undefined : String(next);
        const item =
          chosen === undefined
            ? null
            : (loaded.find((candidate) => candidate.value === chosen) ?? seen.current.get(chosen));
        patch({ [field.key]: next, ...(fill?.length ? sdFillPatch(fill, item) : undefined) });
      }}
      hyperlink={link}
      viewed={viewed}
    />
  );
}

function RadioField({ field, value, viewed, link, params, ...state }: FieldProps<SdFormGenericRadio>) {
  const { common } = useField({ field, ...state });
  const { patch } = useFieldContext();
  const { options } = field;
  const loaded = useCatalogItems(field, options?.source === 'catalog' ? options.catalog : undefined, params);
  return (
    <SdRadio
      {...common}
      items={options?.source === 'catalog' ? loaded : (options?.items ?? [])}
      valueField="value"
      displayField="label"
      display={field.direction ?? 'row'}
      model={value as Nullable<string>}
      onModelChange={(next) => {
        const fill = options?.source === 'catalog' ? options.fill : undefined;
        const item = loaded.find((candidate) => candidate.value === next);
        patch({ [field.key]: next, ...(fill?.length ? sdFillPatch(fill, item) : undefined) });
      }}
      hyperlink={link}
      viewed={viewed}
    />
  );
}

function CheckboxField({ field, value, viewed, disabled }: FieldProps<SdFormGenericCheckbox>) {
  const { common, set } = useField({ field, disabled, required: false });
  return (
    <SdCheckbox
      form={common.form}
      name={common.name}
      autoId={common.autoId}
      label={common.label}
      disabled={disabled}
      model={value}
      onModelChange={set}
      viewed={viewed}
    />
  );
}

/**
 * A limit of a date. `'today'` is a word that `SdDate` knows. For a date with a time it means the start or the end of
 * today: the present moment would forbid the rest of the day.
 */
function boundary(
  value: unknown,
  subtype: 'date' | 'datetime',
  edge: 'begin' | 'end',
  dateTime: SdDateTimeService,
): string | undefined {
  if (value === 'today') return subtype === 'date' ? 'TODAY' : dateTime[edge](Date.now())?.toISOString();
  return typeof value === 'string' && value !== '' ? value : undefined;
}

function DatetimeField({ field, value, viewed, ...state }: FieldProps<SdFormGenericDatetime>) {
  const { common, set, labelPlacement } = useField({ field, ...state });
  const dateTime = useSdDateTime();
  const subtype = field.subtype === 'datetime' ? 'datetime' : 'date';
  const Editor = subtype === 'date' ? SdDate : SdDatetime;
  return (
    <Editor
      {...common}
      labelPlacement={labelPlacement}
      helperText={field.helperText}
      placeholder={field.placeholder}
      model={value as Nullable<string>}
      onModelChange={set}
      min={viewed ? undefined : boundary(field.validation?.min, subtype, 'begin', dateTime)}
      max={viewed ? undefined : boundary(field.validation?.max, subtype, 'end', dateTime)}
      viewed={viewed}
    />
  );
}

function ChipField({ field, value, viewed, ...state }: FieldProps<SdFormGenericChipString>) {
  const { common, set, labelPlacement } = useField({ field, ...state });
  if (viewed) return <ValueView field={field} value={value} />;
  return (
    <SdChip
      {...common}
      labelPlacement={labelPlacement}
      placeholder={field.placeholder}
      model={value as Nullable<string[]>}
      onModelChange={set}
      maxCount={field.validation?.maxItems}
    />
  );
}

function ChipCalendarField({ field, value, viewed, ...state }: FieldProps<SdFormGenericChipCalendar>) {
  const { common, set, labelPlacement } = useField({ field, ...state });
  if (viewed) return <ValueView field={field} value={value} />;
  return (
    <SdChipCalendar
      {...common}
      labelPlacement={labelPlacement}
      placeholder={field.placeholder}
      model={value as Nullable<string[]>}
      onModelChange={set}
      maxCount={field.validation?.maxItems}
    />
  );
}

const timeOf = (value: unknown) => (sdIsTimeValue(value) ? value : undefined);

function TimeField({ field, value, viewed, ...state }: FieldProps<SdFormGenericTime>) {
  const { common, set } = useField({ field, ...state });
  return (
    <SdTime
      {...common}
      helperText={field.helperText}
      placeholder={field.placeholder}
      model={value as Nullable<string>}
      onModelChange={set}
      min={viewed ? undefined : timeOf(field.validation?.min)}
      max={viewed ? undefined : timeOf(field.validation?.max)}
      viewed={viewed}
    />
  );
}

function UploadField({ field, value, viewed, params, ...state }: FieldProps<SdFormGenericUpload>) {
  const { common, set } = useField({ field, ...state });
  const { addUpload } = useFieldContext();
  const upload = useRef<SdUploadFileRef>(null);
  const { key } = field;
  useEffect(() => addUpload(key, async () => upload.current?.upload()), [addUpload, key]);
  return (
    <SdUploadFile
      {...common}
      ref={upload}
      type={field.accept}
      model={value as Nullable<readonly SdUploadFileKey[]>}
      onModelChange={set}
      helperText={viewed ? undefined : field.helperText}
      max={field.maxFiles}
      maxSize={field.maxSizeMb}
      extensions={field.extensions}
      args={params}
      align="left"
      disabled={viewed || common.disabled}
      previewWidth="50px"
      previewHeight="50px"
    />
  );
}

function HtmlField({ field, params }: FieldProps<SdFormGenericHtml>) {
  const { service } = useFieldContext();
  const id = field.definition;
  const [definition, setDefinition] = useState<SdFormGenericHtmlDefinition>();
  const [queried, setQueried] = useState('');
  useEffect(() => {
    if (!id) return;
    let current = true;
    void service.htmlDefinition(id).then((found) => current && setDefinition(found));
    return () => {
      current = false;
    };
  }, [id, service]);
  const known = definition && definition.id === id ? definition : undefined;
  const query = known?.type === 'query' ? known.id : undefined;
  useEffect(() => {
    if (!query) return;
    let current = true;
    void service.htmlContent(query, params).then((text) => current && setQueried(text));
    return () => {
      current = false;
    };
  }, [params, query, service]);
  const html = useMemo(() => {
    const content = !id ? field.content : known?.type === 'static' ? known.content : query ? queried : '';
    if (!content) return undefined;
    const variables: Record<string, string> = {};
    for (const variable of known?.variables ?? [])
      if (variable.value !== undefined) variables[variable.key] = variable.value;
    return sdSafeHtml(StringUtilities.templateToDisplay(content, { ...variables, ...field.variables }));
  }, [field.content, field.variables, id, known, queried, query]);
  return <div className="sd-form-render__html" dangerouslySetInnerHTML={html} />;
}

function Field({ field, ...props }: FieldProps) {
  switch (field.type) {
    case 'textfield':
      return <TextField field={field} {...props} />;
    case 'textarea':
      return <TextareaField field={field} {...props} />;
    case 'number':
      return <NumberField field={field} {...props} />;
    case 'select':
      return <SelectField field={field} {...props} />;
    case 'radio':
      return <RadioField field={field} {...props} />;
    case 'checkbox':
      return <CheckboxField field={field} {...props} />;
    case 'datetime':
      return <DatetimeField field={field} {...props} />;
    case 'chip-string':
      return <ChipField field={field} {...props} />;
    case 'chip-calendar':
      return <ChipCalendarField field={field} {...props} />;
    case 'time':
      return <TimeField field={field} {...props} />;
    case 'json':
      return <JsonField field={field} {...props} />;
    case 'upload':
      return <UploadField field={field} {...props} />;
    case 'html':
      return <HtmlField field={field} {...props} />;
  }
}

/** One field of the form. Renders again only when something of its own changed. */
export const FieldItem = memo(
  function FieldItem({ params, ...props }: FieldProps) {
    // The same parameters stay the same object, so a catalog loads again only for new ones.
    return <Field {...props} params={useKept(params)} />;
  },
  (left, right) =>
    left.field === right.field &&
    Object.is(left.value, right.value) &&
    left.viewed === right.viewed &&
    left.disabled === right.disabled &&
    left.required === right.required &&
    left.link === right.link &&
    sameValue(left.params, right.params),
);
