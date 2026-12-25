// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/models/form-generic-element.model), MIT.
import type { Color, Filter } from '@sdcorejs/utils/models';
import type { SdFormGenericValidationMessages } from '../rules/form-generic-validation.js';
import type { SdFormGenericLayout } from './form-generic-field.model.js';
import type { SdFormGenericVisibilityRules } from './form-generic-schema.model.js';

/**
 * An element that is not a field. It sits in a page or a group like a field and has `layout` and `rules`, but
 * no `key`: it is never part of the value, `validate()` or `viewEntities`.
 *
 * Every text is plain text from the designer: no HTML and no dynamic values. Use an `html` field for rich
 * content.
 */
interface SdFormGenericElementBase {
  id: string;
  layout?: SdFormGenericLayout;
  hidden?: boolean;
}

/** The heading level, 3 when absent. */
export type SdFormGenericHeadingLevel = 2 | 3 | 4;

export interface SdFormGenericHeading extends SdFormGenericElementBase {
  type: 'heading';
  text: string;
  level?: SdFormGenericHeadingLevel;
  rules?: SdFormGenericVisibilityRules;
}

/** A paragraph. Line breaks in `text` are kept. */
export interface SdFormGenericParagraph extends SdFormGenericElementBase {
  type: 'paragraph';
  text: string;
  rules?: SdFormGenericVisibilityRules;
}

export interface SdFormGenericQuote extends SdFormGenericElementBase {
  type: 'quote';
  text: string;
  cite?: string;
  rules?: SdFormGenericVisibilityRules;
}

/**
 * An image by URL. `src` is used only when it is safe: http(s) without credentials, a relative path or
 * `data:image/*`. Empty means not set. An empty `alt` marks a decorative image. `width` is in px and never
 * wider than its cell.
 */
export interface SdFormGenericImage extends SdFormGenericElementBase {
  type: 'image';
  src: string;
  alt: string;
  width?: number;
  caption?: string;
  rules?: SdFormGenericVisibilityRules;
}

/**
 * A link. `href` is used only when it is safe: http(s) without credentials, a relative path in the same
 * origin, `mailto:` or `tel:`. Otherwise only the text shows.
 */
export interface SdFormGenericLink extends SdFormGenericElementBase {
  type: 'link';
  text: string;
  href: string;
  /** Opens a new tab, always with `rel="noopener noreferrer"`. */
  newTab?: boolean;
  rules?: SdFormGenericVisibilityRules;
}

export interface SdFormGenericDivider extends SdFormGenericElementBase {
  type: 'divider';
  rules?: SdFormGenericVisibilityRules;
}

export type SdFormGenericNoticeColor = 'info' | 'success' | 'warning' | 'error';

/** A notice (`SdInform`). `color` is `info` when absent. */
export interface SdFormGenericNotice extends SdFormGenericElementBase {
  type: 'notice';
  text: string;
  title?: string;
  color?: SdFormGenericNoticeColor;
  rules?: SdFormGenericVisibilityRules;
}

export type SdFormGenericStatic =
  | SdFormGenericHeading
  | SdFormGenericParagraph
  | SdFormGenericQuote
  | SdFormGenericImage
  | SdFormGenericLink
  | SdFormGenericDivider
  | SdFormGenericNotice;

export type SdFormGenericStaticType = SdFormGenericStatic['type'];

/**
 * `submit` runs `validate()` and reports the action only when the form is valid. `reset` returns to the value
 * the owner loaded last. `custom` reports its `name` at once, or like submit with `validate: true`.
 */
export type SdFormGenericButtonAction = 'submit' | 'reset' | 'custom';

/** The kind of `SdButton`. */
export type SdFormGenericButtonVariant = 'fill' | 'light' | 'outline' | 'text';

export type SdFormGenericButtonAlign = 'start' | 'center' | 'end' | 'stretch';

/** The conditions of a button: shown and disabled. */
export interface SdFormGenericButtonRules extends SdFormGenericVisibilityRules {
  disabled?: Filter;
}

/** A button. The form calls no API: the owner acts on `onAction`. */
export interface SdFormGenericButton extends SdFormGenericElementBase {
  type: 'button';
  label: string;
  /** An icon name, shown before the label. */
  icon?: string;
  action: SdFormGenericButtonAction;
  /** Required for `custom`: the action that is reported. It cannot be `submit` or `reset`. */
  name?: string;
  /** Only for `custom`: `true` validates first, like submit. */
  validate?: boolean;
  /** When absent: `fill` for submit, `light` for reset and custom. */
  variant?: SdFormGenericButtonVariant;
  /** When absent: `primary` for submit, `secondary` for reset and custom. */
  color?: Color;
  /** When absent: `start`. `stretch` fills the cell. */
  align?: SdFormGenericButtonAlign;
  disabled?: boolean;
  /** View mode hides every button, except one with this flag (such as "Print"). */
  showWhenViewed?: boolean;
  rules?: SdFormGenericButtonRules;
}

/** What `onAction` of `SdFormRender` receives. */
export interface SdFormGenericAction {
  /** `submit`, `reset`, or the `name` of a custom button. */
  action: 'submit' | 'reset' | (string & {});
  /** `null` when `submit()` or `reset()` was called from code. */
  buttonId: string | null;
  /** The value when the action ran. It has no upload results yet: call `upload()` before saving. */
  value: Readonly<Record<string, unknown>>;
  /** The form-level messages when the action validated, `null` otherwise. */
  messages: SdFormGenericValidationMessages | null;
}

/** The result of `submit()`. */
export interface SdFormGenericSubmitResult {
  valid: boolean;
  messages: SdFormGenericValidationMessages;
  value: Readonly<Record<string, unknown>>;
}
