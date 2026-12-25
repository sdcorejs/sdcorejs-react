// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/inspector), MIT.
import { useState } from 'react';
import { SdTime } from '../../../../forms/time/index.js';
import { useSdDateTime } from '../../../../services/date-time/index.js';
import { GlyphShieldCheck } from '../../../icon/src/lucide.js';
import { sdIsValidPattern, sdNumberSubtype, sdTextSubtype } from '../presets/form-generic-presets.js';
import { sdNumberPrecision } from '../rules/form-generic-display.js';
import { sdIsTimeValue } from '../rules/form-generic-validation.js';
import { Help } from './help.js';
import { Conditions, Num, Section, Text, useItemEditor } from './inspector-fields.js';
import { Pick } from './pick.js';
import { useBuilderText } from './state/builder-context.js';
import { isButton, isField, isGroup, type BuilderItem } from './state/builder-document.js';
import { shapeOf } from './state/builder-edit.js';
import { ToggleRow } from './toggle-row.js';

const NONE = '__none__';

/** The checks that belong to the kind of a text. */
function TextRules({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { type, validation } = shapeOf(item);
  const { setValidation, setPattern } = useItemEditor(item.id);
  const [open, setOpen] = useState(!!validation?.pattern);
  const kind = type === 'textfield' ? sdTextSubtype(item as Parameters<typeof sdTextSubtype>[0]) : 'text';
  const { value: pattern, message } = validation?.pattern ?? {};
  return (
    <>
      {(kind === 'email' || kind === 'url' || kind === 'phone') && (
        <Help icon={<GlyphShieldCheck />}>{tx(`rule.${kind}`)}</Help>
      )}
      {kind === 'phone' && (
        <Pick
          label={tx('phone-country')}
          items={[
            { value: NONE, display: tx('phone-country.any') },
            { value: 'VN', display: tx('phone-country.vn') },
          ]}
          model={validation?.phoneCountry ?? NONE}
          onPick={(country) => setValidation('phoneCountry', country === 'VN' ? country : null)}
        />
      )}
      <div className="sd-form-builder__pair">
        <Num
          type="positive"
          precision={0}
          label={tx('minlength')}
          model={validation?.minLength}
          onChange={(value) => setValidation('minLength', value, true)}
        />
        <Num
          type="positive"
          precision={0}
          label={tx('maxlength')}
          model={validation?.maxLength}
          onChange={(value) => setValidation('maxLength', value, true)}
        />
      </div>
      {type === 'textfield' && kind !== 'password' && (
        <details
          className="sd-form-builder__details"
          open={open}
          onToggle={(event) => setOpen(event.currentTarget.open)}
        >
          <summary>{tx('rule.advanced-pattern')}</summary>
          <Text
            label={tx('pattern')}
            model={pattern}
            // The form ignores an expression that does not compile.
            error={pattern && !sdIsValidPattern(pattern) ? tx('pattern.invalid') : ''}
            onChange={(text) => setPattern('value', text)}
          />
          <Text
            label={tx('pattern-message')}
            model={message}
            onChange={(text) => setPattern('message', text)}
          />
        </details>
      )}
    </>
  );
}

function NumberRules({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { validation, currency } = shapeOf(item);
  const { set, setValidation } = useItemEditor(item.id);
  const kind = sdNumberSubtype(item as Parameters<typeof sdNumberSubtype>[0]);
  return (
    <>
      <div className="sd-form-builder__pair">
        <Num
          label={tx('min')}
          model={validation?.min}
          onChange={(value) => setValidation('min', value, true)}
        />
        <Num
          label={tx('max')}
          model={validation?.max}
          onChange={(value) => setValidation('max', value, true)}
        />
      </div>
      {(kind === 'decimal' || kind === 'currency' || kind === 'percent') && (
        <Num
          type="positive"
          precision={0}
          min={0}
          max={10}
          label={tx('precision')}
          model={sdNumberPrecision(item as Parameters<typeof sdNumberPrecision>[0])}
          onChange={(value) => set('precision', value ?? undefined, true)}
        />
      )}
      {kind === 'currency' && (
        <Text
          label={tx('currency')}
          model={currency || 'VND'}
          onChange={(text) => set('currency', text, true)}
        />
      )}
      {(kind === 'percent' || kind === 'integer') && <Help>{tx(`rule.${kind}`)}</Help>}
    </>
  );
}

function DateRules({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const dates = useSdDateTime();
  const { validation } = shapeOf(item);
  const { setValidation } = useItemEditor(item.id);
  const choices = (current: unknown) => {
    const items = [
      { value: NONE, display: tx('default-none') },
      { value: 'today', display: tx('date-today') },
    ];
    // A schema can hold a date, and the form applies it. It shows, so it can be seen and removed.
    if (typeof current === 'string' && current && current !== 'today') {
      // `Date` reads a date without time as UTC, which is the day before in the west.
      const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(current) ?? [];
      const display = year ? `${day}/${month}/${year}` : dates.toFormat(current, 'dd/MM/yyyy') || current;
      items.push({ value: current, display });
    }
    return items;
  };
  return (
    <div className="sd-form-builder__pair">
      {(['min', 'max'] as const).map((side) => {
        const current = validation?.[side];
        return (
          <Pick
            key={side}
            label={tx(side)}
            items={choices(current)}
            model={typeof current === 'string' && current ? current : NONE}
            onPick={(value) => setValidation(side, value === NONE ? null : value)}
          />
        );
      })}
    </div>
  );
}

function TimeRules({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { validation } = shapeOf(item);
  const { setValidation } = useItemEditor(item.id);
  return (
    <div className="sd-form-builder__pair">
      {(['min', 'max'] as const).map((side) => {
        const current: unknown = validation?.[side];
        return (
          <SdTime
            key={side}
            size="sm"
            clearable
            label={tx(side)}
            model={sdIsTimeValue(current) ? current : null}
            onModelChange={(value) => setValidation(side, value || null, true)}
          />
        );
      })}
    </div>
  );
}

function UploadRules({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { accept, maxFiles, maxSizeMb, extensions } = shapeOf(item);
  const { set, setExtensions } = useItemEditor(item.id);
  const saved = extensions?.join(', ') ?? '';
  /** What is being typed. The list has no place for a comma at the end. */
  const [draft, setDraft] = useState<{ base: string; text: string }>();
  if (draft && draft.base !== saved) setDraft(undefined);
  return (
    <>
      <div className="sd-form-builder__pair">
        <Num
          type="positive"
          precision={0}
          label={tx('max-files')}
          model={maxFiles}
          onChange={(value) => set('maxFiles', value, true)}
        />
        <Num
          type="positive"
          label={tx('size-mb')}
          model={maxSizeMb}
          onChange={(value) => set('maxSizeMb', value, true)}
        />
      </div>
      {accept !== 'image' && (
        <Text
          label={tx('format-example')}
          model={draft?.base === saved ? draft.text : saved}
          onChange={(text) => {
            const next = text
              .split(',')
              .map((part) => part.trim())
              .filter(Boolean)
              .join(', ');
            setDraft({ base: next, text });
            setExtensions(text);
          }}
        />
      )}
    </>
  );
}

function Limits({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { validation } = shapeOf(item);
  const { setValidation } = useItemEditor(item.id);
  switch (item.type) {
    case 'textfield':
    case 'textarea':
      return <TextRules item={item} />;
    case 'number':
      return <NumberRules item={item} />;
    case 'datetime':
      return <DateRules item={item} />;
    case 'time':
      return <TimeRules item={item} />;
    case 'upload':
      return <UploadRules item={item} />;
    case 'chip-string':
    case 'chip-calendar':
      return (
        <Num
          type="positive"
          precision={0}
          label={tx('max-items')}
          model={validation?.maxItems}
          onChange={(value) => setValidation('maxItems', value, true)}
        />
      );
    default:
      return null;
  }
}

/** The limits of a field, its fixed state, and the conditions that change it while the form is used. */
export function Rules({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { hidden, disabled, viewed, showWhenViewed, rules, validation } = shapeOf(item);
  const { setFlag, setRule } = useItemEditor(item.id);
  const button = isButton(item);
  const field = isField(item) && item.type !== 'html';
  return (
    <>
      <Limits item={item} />
      <Section title={tx('state')}>
        {(field || button) && (
          <ToggleRow label={tx('disabled')} model={!!disabled} onChange={(on) => setFlag('disabled', on)} />
        )}
        {field && (
          <ToggleRow
            label={tx('read-only-mode')}
            hint={tx('read-only-mode.hint')}
            model={!!viewed}
            onChange={(on) => setFlag('viewed', on)}
          />
        )}
        {button && (
          <ToggleRow
            label={tx('button.show-when-viewed')}
            hint={tx('button.show-when-viewed.hint')}
            model={!!showWhenViewed}
            onChange={(on) => setFlag('showWhenViewed', on)}
          />
        )}
        <ToggleRow label={tx('hide')} model={!!hidden} onChange={(on) => setFlag('hidden', on)} />
        {isField(item) && !!hidden && <Help>{tx('hidden-note')}</Help>}
        {isGroup(item) && <Help>{tx('group-rules-note')}</Help>}
      </Section>
      <Section title={tx('conditions')}>
        <Conditions
          names={[
            'visible',
            'hidden',
            ...((field || button) && !disabled ? (['disabled'] as const) : []),
            ...(field && item.type !== 'checkbox' && !validation?.required ? (['required'] as const) : []),
          ]}
          rules={rules}
          onChange={setRule}
        />
      </Section>
    </>
  );
}
