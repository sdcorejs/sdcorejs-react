// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/rules/form-generic-button), MIT.
import type { Color } from '@sdcorejs/utils/models';
import type {
  SdFormGenericButton,
  SdFormGenericButtonAlign,
  SdFormGenericButtonVariant,
} from '../models/form-generic-element.model.js';
import { sdNonFieldIssues } from '../models/form-generic-schema.js';

// One mapping from a schema button to sd-button inputs and to the action it runs — the renderer and the
// builder canvas show the same button, and the action pipeline reads the same intent.

/** The props of `SdButton` for a button of the schema. */
export interface SdFormGenericButtonAppearance {
  type: SdFormGenericButtonVariant;
  color: Color;
  align: SdFormGenericButtonAlign;
  /** `align: 'stretch'`: fills the cell. */
  block: boolean;
  prefixIcon: string | null;
}

/** What a button does: the reported name, and whether `validate()` runs first. */
export interface SdFormGenericButtonIntent {
  kind: 'submit' | 'reset' | 'custom';
  action: string;
  validates: boolean;
}

const VARIANTS: ReadonlySet<string> = new Set(['fill', 'light', 'outline', 'text']);
const ALIGNS: ReadonlySet<string> = new Set(['start', 'center', 'end', 'stretch']);

/**
 * The defaults: submit is fill and primary, reset and custom are light and secondary, all at the start.
 */
export const sdButtonAppearance = (button: SdFormGenericButton): SdFormGenericButtonAppearance => {
  const submit = button.action === 'submit';
  const align = ALIGNS.has(button.align as string) ? (button.align as SdFormGenericButtonAlign) : 'start';
  const icon = typeof button.icon === 'string' ? button.icon.trim() : '';
  return {
    type: VARIANTS.has(button.variant as string)
      ? (button.variant as SdFormGenericButtonVariant)
      : submit
        ? 'fill'
        : 'light',
    color: button.color || (submit ? 'primary' : 'secondary'),
    align,
    block: align === 'stretch',
    prefixIcon: icon || null,
  };
};

/** What the button does, or `null` when it breaks the grammar and is not rendered. */
export const sdButtonIntent = (button: SdFormGenericButton): SdFormGenericButtonIntent | null => {
  if (sdNonFieldIssues(button).length) return null;
  if (button.action === 'submit') return { kind: 'submit', action: 'submit', validates: true };
  if (button.action === 'reset') return { kind: 'reset', action: 'reset', validates: false };
  return { kind: 'custom', action: (button.name as string).trim(), validates: button.validate === true };
};
