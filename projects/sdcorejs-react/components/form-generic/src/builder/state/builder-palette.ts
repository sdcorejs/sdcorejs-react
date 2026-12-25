// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/state/builder-palette), MIT.
import { SD_DATA_TYPE_ICON } from '../../../../../modules/icon/index.js';
import type { SdFormGenericButton, SdFormGenericStatic } from '../../models/form-generic-element.model.js';
import type { SdFormGenericField, SdFormGenericLayout } from '../../models/form-generic-field.model.js';
import type { SdFormGenericGroup } from '../../models/form-generic-schema.model.js';
import { type BuilderItem, createId, isStatic, randomKey } from './builder-document.js';
import { escapeHtml } from './builder-html.js';

/** The parts of the palette. `static` is "Static" and `action` is "Buttons". */
export type PaletteCategory =
  'basic' | 'number' | 'choice' | 'datetime' | 'advanced' | 'static' | 'action' | 'layout';

export const PALETTE_CATEGORIES: readonly PaletteCategory[] = [
  'basic',
  'number',
  'choice',
  'datetime',
  'advanced',
  'static',
  'action',
  'layout',
];

/** Translates a key. The builder passes it in. */
export type PaletteTranslate = (key: string, params?: Record<string, string | number>) => string;

export interface PaletteCreateContext {
  /** The keys in use. A new key is none of them. */
  readonly takenKeys: ReadonlySet<string>;
  readonly t: PaletteTranslate;
}

/** One entry. It has an id of its own, because several entries make a `textfield` or a `number`. */
export interface PaletteItem {
  readonly id: string;
  readonly category: PaletteCategory;
  /** The name of an icon. */
  readonly icon: string;
  /** The key of its name. */
  readonly labelKey: string;
  /** More words for the search. They are not translated. */
  readonly keywords: readonly string[];
  /** The type it makes. To show only, not to tell entries apart. */
  readonly type: BuilderItem['type'];
  readonly create: (context: PaletteCreateContext) => BuilderItem;
}

const LABEL = (preset: string) => `core.component.form-builder.preset.${preset}`;
const PLACEHOLDER = (preset: string) => `core.component.form-builder.preset.${preset}.placeholder`;

/** The layout of a new field: the whole row on every device. */
const newLayout = (): SdFormGenericLayout => ({ span: { desktop: 12 } });

const field = (
  context: PaletteCreateContext,
  preset: string,
  shape: Record<string, unknown>,
  options: { placeholder?: boolean } = {},
): SdFormGenericField =>
  ({
    id: createId(),
    key: randomKey(preset, context.takenKeys),
    label: context.t(LABEL(preset)),
    ...(options.placeholder ? { placeholder: context.t(PLACEHOLDER(preset)) } : {}),
    layout: newLayout(),
    ...shape,
  }) as unknown as SdFormGenericField;

/** A new static element: no key, the whole row, and a text in the language of the builder. */
const staticElement = (shape: Record<string, unknown>): SdFormGenericStatic =>
  ({ id: createId(), layout: newLayout(), ...shape }) as unknown as SdFormGenericStatic;

const sampleOptions = (context: PaletteCreateContext) => ({
  source: 'static' as const,
  items: [
    { value: 'option_1', label: context.t('core.component.form-builder.preset.option', { index: 1 }) },
    { value: 'option_2', label: context.t('core.component.form-builder.preset.option', { index: 2 }) },
  ],
});

/**
 * The entries of the palette. A preset uses the type of the schema (`textfield` or `number` with a `subtype`), so there is
 * no component of its own for it.
 */
export const SD_FORM_BUILDER_PALETTE: readonly PaletteItem[] = [
  {
    id: 'text',
    category: 'basic',
    icon: SD_DATA_TYPE_ICON.string,
    labelKey: LABEL('text'),
    keywords: ['textfield', 'text', 'input'],
    type: 'textfield',
    create: (c) => field(c, 'text', { type: 'textfield', subtype: 'text' }),
  },
  {
    id: 'email',
    category: 'basic',
    icon: SD_DATA_TYPE_ICON.email,
    labelKey: LABEL('email'),
    keywords: ['textfield', 'email', 'mail'],
    type: 'textfield',
    create: (c) => field(c, 'email', { type: 'textfield', subtype: 'email' }, { placeholder: true }),
  },
  {
    id: 'phone',
    category: 'basic',
    icon: SD_DATA_TYPE_ICON.phone,
    labelKey: LABEL('phone'),
    keywords: ['textfield', 'phone', 'tel'],
    type: 'textfield',
    create: (c) => field(c, 'phone', { type: 'textfield', subtype: 'phone' }, { placeholder: true }),
  },
  {
    id: 'url',
    category: 'basic',
    icon: SD_DATA_TYPE_ICON.url,
    labelKey: LABEL('url'),
    keywords: ['textfield', 'url', 'link', 'website'],
    type: 'textfield',
    create: (c) => field(c, 'url', { type: 'textfield', subtype: 'url' }, { placeholder: true }),
  },
  {
    id: 'password',
    category: 'basic',
    icon: SD_DATA_TYPE_ICON.password,
    labelKey: LABEL('password'),
    keywords: ['textfield', 'password'],
    type: 'textfield',
    create: (c) => field(c, 'password', { type: 'textfield', subtype: 'password' }),
  },
  {
    id: 'textarea',
    category: 'basic',
    icon: SD_DATA_TYPE_ICON.text,
    labelKey: LABEL('textarea'),
    keywords: ['textarea', 'multiline'],
    type: 'textarea',
    create: (c) => field(c, 'textarea', { type: 'textarea' }),
  },
  {
    id: 'integer',
    category: 'number',
    icon: SD_DATA_TYPE_ICON.integer,
    labelKey: LABEL('integer'),
    keywords: ['number', 'integer'],
    type: 'number',
    create: (c) => field(c, 'integer', { type: 'number', subtype: 'integer' }),
  },
  {
    id: 'decimal',
    category: 'number',
    icon: SD_DATA_TYPE_ICON.decimal,
    labelKey: LABEL('decimal'),
    keywords: ['number', 'decimal', 'float'],
    type: 'number',
    create: (c) => field(c, 'decimal', { type: 'number', subtype: 'decimal', precision: 2 }),
  },
  {
    id: 'currency',
    category: 'number',
    icon: SD_DATA_TYPE_ICON.currency,
    labelKey: LABEL('currency'),
    keywords: ['number', 'currency', 'money', 'amount'],
    type: 'number',
    create: (c) =>
      field(c, 'currency', {
        type: 'number',
        subtype: 'currency',
        validation: { min: 0 },
        currency: 'VND',
        precision: 0,
      }),
  },
  {
    id: 'percent',
    category: 'number',
    icon: SD_DATA_TYPE_ICON.percent,
    labelKey: LABEL('percent'),
    keywords: ['number', 'percent', 'rate'],
    type: 'number',
    create: (c) =>
      field(c, 'percent', {
        type: 'number',
        subtype: 'percent',
        validation: { min: 0, max: 100 },
        precision: 2,
      }),
  },
  {
    id: 'select',
    category: 'choice',
    icon: SD_DATA_TYPE_ICON.enum,
    labelKey: LABEL('select'),
    keywords: ['select', 'dropdown'],
    type: 'select',
    create: (c) => field(c, 'select', { type: 'select', options: sampleOptions(c), multiple: false }),
  },
  {
    id: 'multiselect',
    category: 'choice',
    icon: SD_DATA_TYPE_ICON['enum-multiple'],
    labelKey: LABEL('multiselect'),
    keywords: ['select', 'multiple'],
    type: 'select',
    create: (c) => field(c, 'multiselect', { type: 'select', options: sampleOptions(c), multiple: true }),
  },
  {
    id: 'radio',
    category: 'choice',
    icon: 'radio_button_checked',
    labelKey: LABEL('radio'),
    keywords: ['radio', 'option'],
    type: 'radio',
    create: (c) => field(c, 'radio', { type: 'radio', options: sampleOptions(c), direction: 'row' }),
  },
  {
    id: 'checkbox',
    category: 'choice',
    icon: SD_DATA_TYPE_ICON.boolean,
    labelKey: LABEL('checkbox'),
    keywords: ['checkbox', 'boolean', 'agree'],
    type: 'checkbox',
    create: (c) => field(c, 'checkbox', { type: 'checkbox' }),
  },
  {
    id: 'date',
    category: 'datetime',
    icon: SD_DATA_TYPE_ICON.date,
    labelKey: LABEL('date'),
    keywords: ['datetime', 'date'],
    type: 'datetime',
    create: (c) => field(c, 'date', { type: 'datetime', subtype: 'date' }),
  },
  {
    id: 'datetime',
    category: 'datetime',
    icon: SD_DATA_TYPE_ICON.datetime,
    labelKey: LABEL('datetime'),
    keywords: ['datetime', 'time'],
    type: 'datetime',
    create: (c) => field(c, 'datetime', { type: 'datetime', subtype: 'datetime' }),
  },
  {
    id: 'time',
    category: 'datetime',
    icon: SD_DATA_TYPE_ICON.time,
    labelKey: LABEL('time'),
    keywords: ['time', 'hour', 'clock'],
    type: 'time',
    create: (c) => field(c, 'time', { type: 'time' }),
  },
  {
    id: 'chip-string',
    category: 'advanced',
    icon: SD_DATA_TYPE_ICON['string-multiple'],
    labelKey: LABEL('chip-string'),
    keywords: ['chip', 'tags'],
    type: 'chip-string',
    create: (c) => field(c, 'chip-string', { type: 'chip-string' }),
  },
  {
    id: 'chip-calendar',
    category: 'advanced',
    icon: SD_DATA_TYPE_ICON['date-multiple'],
    labelKey: LABEL('chip-calendar'),
    keywords: ['chip', 'dates'],
    type: 'chip-calendar',
    create: (c) => field(c, 'chip-calendar', { type: 'chip-calendar' }),
  },
  {
    id: 'upload',
    category: 'advanced',
    icon: SD_DATA_TYPE_ICON.file,
    labelKey: LABEL('upload'),
    keywords: ['upload', 'file', 'image'],
    type: 'upload',
    create: (c) => field(c, 'upload', { type: 'upload', accept: 'file', source: 'ALL' }),
  },
  {
    id: 'json',
    category: 'advanced',
    icon: SD_DATA_TYPE_ICON.json,
    labelKey: LABEL('json'),
    keywords: ['json', 'object', 'code'],
    type: 'json',
    create: (c) => field(c, 'json', { type: 'json' }),
  },
  {
    id: 'heading',
    category: 'static',
    icon: 'title',
    labelKey: LABEL('heading'),
    keywords: ['heading', 'title', 'h2', 'h3'],
    type: 'heading',
    create: (c) => staticElement({ type: 'heading', text: c.t(`${LABEL('heading')}.text`) }),
  },
  {
    id: 'paragraph',
    category: 'static',
    icon: 'notes',
    labelKey: LABEL('paragraph'),
    keywords: ['paragraph', 'text', 'description'],
    type: 'paragraph',
    create: (c) => staticElement({ type: 'paragraph', text: c.t(`${LABEL('paragraph')}.text`) }),
  },
  {
    id: 'quote',
    category: 'static',
    icon: 'format_quote',
    labelKey: LABEL('quote'),
    keywords: ['quote', 'blockquote', 'cite'],
    type: 'quote',
    create: (c) => staticElement({ type: 'quote', text: c.t(`${LABEL('quote')}.text`) }),
  },
  {
    id: 'image',
    category: 'static',
    icon: 'image',
    labelKey: LABEL('image'),
    keywords: ['image', 'picture', 'logo'],
    type: 'image',
    // No URL yet — an empty src is "not set" (nothing rendered, no warning) until the designer types one.
    create: () => staticElement({ type: 'image', src: '', alt: '' }),
  },
  {
    id: 'link',
    category: 'static',
    icon: 'link',
    labelKey: LABEL('link'),
    keywords: ['link', 'url', 'href'],
    type: 'link',
    create: (c) => staticElement({ type: 'link', text: c.t(`${LABEL('link')}.text`), href: '' }),
  },
  {
    id: 'divider',
    category: 'static',
    icon: 'horizontal_rule',
    labelKey: LABEL('divider'),
    keywords: ['divider', 'separator', 'line', 'hr'],
    type: 'divider',
    create: () => staticElement({ type: 'divider' }),
  },
  {
    id: 'notice',
    category: 'static',
    icon: 'info',
    labelKey: LABEL('notice'),
    keywords: ['notice', 'alert', 'info', 'warning'],
    type: 'notice',
    create: (c) => staticElement({ type: 'notice', text: c.t(`${LABEL('notice')}.text`), color: 'info' }),
  },
  {
    id: 'button',
    category: 'action',
    icon: 'smart_button',
    labelKey: LABEL('button'),
    keywords: ['button', 'submit', 'reset', 'action'],
    type: 'button',
    create: (c) =>
      ({
        id: createId(),
        type: 'button',
        label: c.t(`${LABEL('button')}.label`),
        action: 'submit',
        layout: { span: { desktop: 3, mobile: 12 } },
      }) as SdFormGenericButton,
  },
  {
    id: 'group',
    category: 'layout',
    icon: 'category',
    labelKey: LABEL('group'),
    keywords: ['group', 'section'],
    type: 'group',
    create: (c) =>
      ({
        id: createId(),
        type: 'group',
        label: c.t(LABEL('group')),
        icon: 'category',
        color: 'primary',
        collapsible: false,
        elements: [],
      }) as SdFormGenericGroup,
  },
  {
    id: 'html',
    category: 'layout',
    icon: 'article',
    labelKey: LABEL('html'),
    keywords: ['html', 'content', 'text'],
    type: 'html',
    create: (c) =>
      ({
        id: createId(),
        type: 'html',
        label: c.t(LABEL('html')),
        content: `<p>${escapeHtml(c.t('core.component.form-builder.preset.html.content'))}</p>`,
        layout: newLayout(),
      }) as SdFormGenericField,
  },
];

/** The icon of an element, of its preset when it has one. */
export const itemIcon = (item: BuilderItem): string => {
  if (item.type === 'group') return item.icon || 'category';
  const presetId = paletteIdOf(item);
  return SD_FORM_BUILDER_PALETTE.find((entry) => entry.id === presetId)?.icon ?? 'help';
};

/** What the builder calls an element: its label, its key, or the text of a static one. */
export function itemLabel(item: BuilderItem, t: PaletteTranslate): string {
  const { label, key, text, alt, caption } = item as unknown as Record<string, unknown>;
  if (label) return String(label);
  if (key) return String(key);
  if (!isStatic(item)) return t('core.component.form-builder.untitled');
  const line = [text, alt, caption]
    .find((words): words is string => typeof words === 'string' && !!words.trim())
    ?.replace(/\s+/g, ' ')
    .trim();
  if (!line) return t(itemTypeLabelKey(item));
  return line.length > 60 ? line.slice(0, 59) + '…' : line;
}

/** The entry that fits an element, for the name and the icon of its kind. */
export const paletteIdOf = (item: BuilderItem): string => {
  switch (item.type) {
    case 'textfield':
      return item.subtype && item.subtype !== 'text' ? item.subtype : 'text';
    case 'number':
      return item.subtype ?? 'number';
    case 'select':
      return item.multiple ? 'multiselect' : 'select';
    case 'datetime':
      return item.subtype === 'datetime' ? 'datetime' : 'date';
    default:
      return item.type;
  }
};

/** The key of the name of its kind, such as "Email". */
export const itemTypeLabelKey = (item: BuilderItem): string => {
  const presetId = paletteIdOf(item);
  if (presetId === 'number') return 'core.component.form-builder.preset.number';
  // An element type this version does not know (added by a later phase) has no preset label.
  if (!SD_FORM_BUILDER_PALETTE.some((entry) => entry.id === presetId))
    return 'core.component.form-builder.unsupported';
  return LABEL(presetId);
};
