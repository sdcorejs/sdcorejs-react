// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/inspector), MIT.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { SdInput } from '../../../../forms/input/index.js';
import { SdInputNumber, type SdInputNumberProps } from '../../../../forms/input-number/index.js';
import { useSdForm, type SdForm } from '../../../../forms/models/index.js';
import { SdTextarea } from '../../../../forms/textarea/index.js';
import { glyph } from '../../../icon/src/glyph.js';
import type { SdFormGenericRules } from '../models/form-generic-field.model.js';
import { Expression } from './expression.js';
import { useBuilder, useBuilderText } from './state/builder-context.js';
import { itemEditor } from './state/builder-edit.js';

export function useItemEditor(id: string) {
  const { store } = useBuilder();
  return itemEditor(store, id);
}

/** A text on one line, or on more with `rows`. */
export function Text({
  label,
  model,
  rows,
  error,
  form,
  onChange,
}: {
  label: string;
  model: string | null | undefined;
  rows?: number;
  /** Shows when the field was used, or when `form` marks it so. */
  error?: string;
  form?: SdForm;
  onChange: (text: string) => void;
}) {
  const props = {
    size: 'sm',
    label,
    form,
    model: model ?? null,
    inlineError: error || undefined,
    onModelChange: (text: string | null | undefined) => onChange(text ?? ''),
  } as const;
  return rows ? <SdTextarea {...props} rows={rows} /> : <SdInput {...props} />;
}

/**
 * A text that the element cannot do without. One with an error stays here and the schema keeps the last good text. It goes
 * when the schema gets another text, such as with undo.
 */
export function RequiredText({
  model,
  check,
  onChange,
  ...props
}: {
  label: string;
  model: string | undefined;
  rows?: number;
  /** The error of a text, or an empty text. */
  check: (text: string) => string;
  onChange: (text: string) => void;
}) {
  const base = typeof model === 'string' ? model : '';
  const [draft, setDraft] = useState<{ base: string; text: string }>();
  if (draft && draft.base !== base) setDraft(undefined);
  const text = draft?.base === base ? draft.text : base;
  const form = useSdForm();
  const wrongFromStart = useRef(!!check(base));
  // The form came with this text, so its error does not wait until the user was here.
  useEffect(() => {
    if (wrongFromStart.current) form.markAllAsTouched();
  }, [form]);
  return (
    <Text
      {...props}
      form={form}
      model={text}
      error={check(text)}
      onChange={(next) => {
        const wrong = !!check(next);
        setDraft(wrong ? { base, text: next } : undefined);
        if (!wrong) onChange(next);
      }}
    />
  );
}

export function Num({
  model,
  onChange,
  ...props
}: Pick<SdInputNumberProps, 'label' | 'type' | 'precision' | 'min' | 'max'> & {
  /** Another kind of value, such as a date, shows as empty. */
  model: unknown;
  onChange: (value: number | null) => void;
}) {
  return (
    <SdInputNumber
      size="sm"
      {...props}
      model={typeof model === 'number' && Number.isFinite(model) ? model : null}
      onModelChange={(value) => onChange(typeof value === 'number' && Number.isFinite(value) ? value : null)}
    />
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="sd-form-builder__section" role="group" aria-labelledby={id}>
      <div id={id} className="sd-form-builder__section-title" role="heading" aria-level={3}>
        {title}
      </div>
      {children}
    </div>
  );
}

/** Something the user should change. `children` can hold the button that does it. */
export function Warning({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="sd-form-builder__warning" role="alert">
      <span>{text}</span>
      {children}
    </div>
  );
}

function Swatches({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="sd-form-builder__field" role="group" aria-labelledby={id}>
      <div id={id} className="sd-form-builder__label">
        {label}
      </div>
      <div className="sd-form-builder__swatches">{children}</div>
    </div>
  );
}

/** The icons that groups and pages often need: general, people, places, money, files, system. */
const ICONS = [
  ...['category', 'folder', 'inventory_2', 'view_quilt', 'info', 'star', 'flag'],
  ...['person', 'badge', 'contact_phone', 'groups', 'family_restroom', 'school', 'work'],
  ...['home', 'location_on', 'apartment', 'business', 'directions_car', 'local_shipping'],
  ...['shopping_cart', 'payments', 'account_balance', 'credit_card', 'receipt_long'],
  ...['event', 'schedule', 'description', 'assignment', 'fact_check', 'attach_file'],
  ...['medical_services', 'settings', 'security', 'verified_user'],
];
/** Picks an icon. Picking the current one again removes it. */
export function Icons({
  label,
  model,
  onChange,
}: {
  label: string;
  model: string | undefined;
  onChange: (icon: string | undefined) => void;
}) {
  return (
    <Swatches label={label}>
      {ICONS.map((icon) => (
        <button
          key={icon}
          type="button"
          className="sd-form-builder__icon"
          aria-label={icon.replaceAll('_', ' ')}
          aria-pressed={model === icon}
          onClick={() => onChange(model === icon ? undefined : icon)}
        >
          {glyph(icon)}
        </button>
      ))}
    </Swatches>
  );
}

export const COLORS = ['primary', 'secondary', 'info', 'success', 'warning', 'error'] as const;
export function Colors({
  label,
  colors = COLORS,
  model,
  onChange,
}: {
  label: string;
  colors?: readonly string[];
  model: string;
  onChange: (color: string) => void;
}) {
  return (
    <Swatches label={label}>
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          className="sd-form-builder__color"
          data-color={color}
          aria-label={color}
          aria-pressed={model === color}
          onClick={() => onChange(color)}
        />
      ))}
    </Swatches>
  );
}

/** One box for each condition in `names`. */
export function Conditions({
  names,
  rules,
  onChange,
}: {
  names: readonly (keyof SdFormGenericRules)[];
  rules: SdFormGenericRules | undefined;
  onChange: (name: keyof SdFormGenericRules, filter: SdFormGenericRules[keyof SdFormGenericRules]) => void;
}) {
  const { tx } = useBuilderText();
  return names.map((name) => (
    <Expression
      key={name}
      label={tx(`${name}-when`)}
      filter={rules?.[name]}
      onChange={(filter) => onChange(name, filter)}
    />
  ));
}
