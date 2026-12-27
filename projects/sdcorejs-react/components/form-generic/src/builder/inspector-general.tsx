// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/inspector), MIT.
import type { SdFormGenericButton } from '../models/form-generic-element.model.js';
import { SD_FORM_GENERIC_RESERVED_ACTION_NAMES } from '../models/form-generic-schema.js';
import { sdNumberSubtype, sdTextSubtype } from '../presets/form-generic-presets.js';
import { sdButtonAppearance } from '../rules/form-generic-button.js';
import { sdFormGenericImageSrc, sdFormGenericLinkHref } from '../rules/form-generic-url.js';
import { SdButton } from '../../../button/index.js';
import { GlyphLock } from '../../../icon/src/lucide.js';
import { Help } from './help.js';
import { Colors, Icons, Num, RequiredText, Text, useItemEditor, Warning } from './inspector-fields.js';
import { Pick } from './pick.js';
import { useBuilderText } from './state/builder-context.js';
import { isButton, isField, isGroup, type BuilderItem } from './state/builder-document.js';
import { shapeOf } from './state/builder-edit.js';
import { ToggleRow } from './toggle-row.js';

const TEXT_KINDS = ['text', 'email', 'phone', 'url', 'password'] as const;
const NUMBER_KINDS = ['integer', 'decimal', 'currency', 'percent'] as const;
const WITH_PLACEHOLDER = [
  ...['textfield', 'textarea', 'number', 'select', 'datetime', 'time', 'chip-string', 'chip-calendar'],
];
/** The choice "Default" of a list, for a property that is absent. */
const NONE = '__none__';

function GroupGeneral({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { label, icon, color } = shapeOf(item);
  const { set, setText } = useItemEditor(item.id);
  return (
    <>
      <Text label={tx('display-label')} model={label} onChange={(text) => setText('label', text)} />
      <Icons label={tx('group-icon')} model={icon} onChange={(next) => set('icon', next ?? null)} />
      <Colors
        label={tx('group-accent-color')}
        model={color || 'primary'}
        onChange={(next) => set('color', next)}
      />
    </>
  );
}

function HtmlGeneral({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { definition, content } = shapeOf(item);
  const { set } = useItemEditor(item.id);
  return (
    <>
      {!definition && (
        <Text
          rows={8}
          label={tx('content')}
          model={content}
          onChange={(text) => set('content', text, true)}
        />
      )}
      <Help>{tx('html-info')}</Help>
    </>
  );
}

function FieldGeneral({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { type, label, helperText, placeholder, subtype, defaultValue, validation } = shapeOf(item);
  const { set, setText, setValidation, setTextSubtype, setNumberSubtype } = useItemEditor(item.id);
  const textKind = type === 'textfield' ? sdTextSubtype(item as Parameters<typeof sdTextSubtype>[0]) : null;
  return (
    <>
      <Text label={tx('display-label')} model={label} onChange={(text) => setText('label', text)} />
      <Text
        rows={2}
        label={tx('helper-text')}
        model={helperText}
        onChange={(text) => set('helperText', text, true)}
      />
      {WITH_PLACEHOLDER.includes(type) && (
        <Text
          label={tx('placeholder')}
          model={placeholder}
          onChange={(text) => set('placeholder', text, true)}
        />
      )}
      {textKind && (
        <Pick
          label={tx('input-kind')}
          items={TEXT_KINDS.map((value) => ({ value, display: tx(`preset.${value}`) }))}
          model={textKind}
          onPick={(kind) => {
            if (kind) setTextSubtype(kind);
          }}
        />
      )}
      {type === 'number' && (
        <Pick
          label={tx('number-kind')}
          items={[
            { value: 'number', display: tx('kind.number-default') },
            ...NUMBER_KINDS.map((value) => ({ value, display: tx(`preset.${value}`) })),
          ]}
          model={sdNumberSubtype(item as Parameters<typeof sdNumberSubtype>[0]) ?? 'number'}
          onPick={(kind) => {
            if (kind) setNumberSubtype(kind);
          }}
        />
      )}
      {type === 'datetime' && (
        <Pick
          label={tx('format')}
          items={[
            { value: 'date', display: 'dd/MM/yyyy' },
            { value: 'datetime', display: 'dd/MM/yyyy HH:mm' },
          ]}
          model={subtype || 'date'}
          onPick={(kind) => {
            if (kind) set('subtype', kind);
          }}
        />
      )}
      {/* A checkbox cannot be required, so do not offer what the form will not do. */}
      {type !== 'checkbox' && (
        <ToggleRow
          label={tx('required')}
          model={!!validation?.required}
          onChange={(on) => setValidation('required', on || null)}
        />
      )}
      {textKind === 'password' && <Help icon={<GlyphLock />}>{tx('password-note')}</Help>}
      {textKind === 'password' && defaultValue != null && (
        <Warning text={tx('password-default-warning')}>
          <SdButton
            type="text"
            color="error"
            size="sm"
            title={tx('remove-default')}
            onClick={() => set('defaultValue', null)}
          />
        </Warning>
      )}
    </>
  );
}

function StaticGeneral({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { type, text, level, cite, src, alt, width, caption, href, newTab, title, color } = shapeOf(item);
  const { set, setText, setFlag } = useItemEditor(item.id);
  const content = (rows?: number) => (
    <RequiredText
      label={tx('content')}
      rows={rows}
      model={text}
      check={(next) => (next.trim() ? '' : tx('text.required'))}
      onChange={(next) => setText('text', next)}
    />
  );
  /** The form makes no link and shows no picture for such an address. */
  const refused = (address: string | undefined, allowed: (value: unknown) => string | null) =>
    !!address?.trim() && allowed(address) === null;

  switch (type) {
    case 'heading':
      return (
        <>
          {content()}
          <Pick
            label={tx('heading.level')}
            items={[2, 3, 4].map((value) => ({ value, display: 'H' + value }))}
            model={level ?? 3}
            onPick={(next) => {
              if (next) set('level', next);
            }}
          />
        </>
      );
    case 'image':
      return (
        <>
          <Text label={tx('image.src')} model={src} onChange={(next) => setText('src', next)} />
          <Text label={tx('image.alt')} model={alt} onChange={(next) => setText('alt', next)} />
          <Num
            type="positive"
            precision={0}
            label={tx('image.width')}
            model={width}
            onChange={(next) => set('width', next, true)}
          />
          <Text label={tx('image.caption')} model={caption} onChange={(next) => set('caption', next, true)} />
          {refused(src, sdFormGenericImageSrc) && <Warning text={tx('image.unsafe')} />}
        </>
      );
    case 'link':
      return (
        <>
          {content()}
          <Text label={tx('link.href')} model={href} onChange={(next) => setText('href', next)} />
          <ToggleRow label={tx('link.new-tab')} model={!!newTab} onChange={(on) => setFlag('newTab', on)} />
          {refused(href, sdFormGenericLinkHref) && <Warning text={tx('link.unsafe')} />}
        </>
      );
    case 'divider':
      return <Help>{tx('divider.note')}</Help>;
    case 'notice':
      return (
        <>
          <Colors
            label={tx('color')}
            colors={['info', 'success', 'warning', 'error']}
            model={color || 'info'}
            onChange={(next) => set('color', next)}
          />
          <Text label={tx('notice.title')} model={title} onChange={(next) => set('title', next, true)} />
          {content(3)}
        </>
      );
    default:
      return (
        <>
          {content(4)}
          {type === 'quote' && (
            <Text label={tx('quote.cite')} model={cite} onChange={(next) => set('cite', next, true)} />
          )}
        </>
      );
  }
}

function ButtonGeneral({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { label, action, name, validate, icon, variant } = shapeOf(item);
  const { set, setText, setFlag, setAction } = useItemEditor(item.id);
  const look = sdButtonAppearance(item as SdFormGenericButton);
  return (
    <>
      <RequiredText
        label={tx('display-label')}
        model={label}
        check={(text) => (text.trim() ? '' : tx('text.required'))}
        onChange={(text) => setText('label', text)}
      />
      <Pick
        label={tx('button.action')}
        items={(['submit', 'reset', 'custom'] as const).map((value) => ({
          value,
          display: tx(`button.action.${value}`),
        }))}
        model={action as 'submit'}
        onPick={(next) => {
          if (next && next !== action) setAction(next);
        }}
      />
      {action === 'custom' && (
        <>
          <RequiredText
            label={tx('button.name')}
            model={name}
            check={(text) =>
              !text.trim()
                ? tx('button.name-missing')
                : SD_FORM_GENERIC_RESERVED_ACTION_NAMES.has(text.trim())
                  ? tx('button.name-reserved')
                  : ''
            }
            onChange={(text) => setText('name', text)}
          />
          <ToggleRow
            label={tx('button.validate')}
            model={!!validate}
            onChange={(on) => setFlag('validate', on)}
          />
        </>
      )}
      <Text label={tx('button.icon')} model={icon} onChange={(text) => set('icon', text, true)} />
      <Pick
        label={tx('button.variant')}
        items={[
          { value: NONE, display: tx('default') },
          ...(['fill', 'light', 'outline', 'text'] as const).map((value) => ({
            value,
            display: tx(`button.variant.${value}`),
          })),
        ]}
        model={variant || NONE}
        onPick={(next) => set('variant', next === NONE ? null : next)}
      />
      <Colors label={tx('color')} model={look.color} onChange={(next) => set('color', next)} />
      <Pick
        label={tx('button.align')}
        items={(['start', 'center', 'end', 'stretch'] as const).map((value) => ({
          value,
          display: tx(`button.align.${value}`),
        }))}
        model={look.align}
        onPick={(next) => set('align', next)}
      />
    </>
  );
}

/** What an element says and which kind it is. */
export function General({ item }: { item: BuilderItem }) {
  if (isGroup(item)) return <GroupGeneral item={item} />;
  if (isButton(item)) return <ButtonGeneral item={item} />;
  if (!isField(item)) return <StaticGeneral item={item} />;
  return item.type === 'html' ? <HtmlGeneral item={item} /> : <FieldGeneral item={item} />;
}
