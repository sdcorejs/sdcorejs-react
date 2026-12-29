import type { Color, Size, MaterialIconFontSet } from '@sdcorejs/utils/models';
import type {
  SdForm,
  SdCustomValidator,
  SdLabelPlacement,
  SdViewedInput,
} from '../../../forms/models/index.js';
export type SdBadgeType = 'tag' | 'round' | 'icon' | 'solid' | 'dot' | 'pair';
/** Compact data contract for table cells and card badges. */
export interface SdBadgeData {
  title?: string | number | null;
  type?: SdBadgeType;
  color?: Color;
  icon?: string | null;
  label?: string | null;
  tooltip?: string | null;
}
export interface SdBadgeProps extends Omit<SdBadgeData, 'type' | 'color'>, Partial<Record<Color, boolean>> {
  type?: SdBadgeType | null;
  color?: Color | null;
  size?: Size | null;
  /** The style of the icon. */
  fontSet?: MaterialIconFontSet | 'lucide' | null;
  description?: string | null;
  pulse?: boolean;
  onClick?: (event: Event) => void;
}
export interface SdBadgePickerValue {
  type: SdBadgeType;
  color: Color;
  icon: string | null;
}
export interface SdBadgeTypeOption {
  value: SdBadgeType;
  labelKey: string;
  descriptionKey: string;
}
const types: SdBadgeType[] = ['icon', 'round', 'tag', 'solid', 'dot', 'pair'];
export const SD_BADGE_TYPE_OPTIONS: readonly SdBadgeTypeOption[] = types.map((value) => ({
  value,
  labelKey: `core.component.badge.type.${value}`,
  descriptionKey: `core.component.badge.type.${value}.description`,
}));
export const SD_BADGE_ICON_PRESET: readonly string[] = [
  'check_circle',
  'cancel',
  'schedule',
  'error',
  'warning',
  'info',
  'sync',
  'flag',
  'star',
  'bolt',
  'lock',
  'visibility',
  'edit_note',
  'label',
  'sell',
  'local_shipping',
  'payments',
  'inventory_2',
  'person',
  'group',
  'task_alt',
  'hourglass_empty',
  'pause_circle',
];
export interface SdBadgePickerProps extends Partial<SdBadgePickerValue> {
  onTypeChange?: (value: SdBadgeType | undefined) => void;
  onColorChange?: (value: Color | undefined) => void;
  onIconChange?: (value: string | null) => void;
  onSdChange?: (value: SdBadgePickerValue) => void;
  types?: readonly SdBadgeType[] | null;
  colors?: readonly Color[] | null;
  icons?: readonly string[] | null;
  previewTitle?: string | null;
  previewDescription?: string | null;
  form?: SdForm;
  name?: string;
  size?: Size | null;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always' | null;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  appearance?: 'outline' | 'fill';
  label?: string | null;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  placeholder?: string | null;
  helperText?: string | null;
  required?: boolean;
  /** Locks it. */
  disabled?: boolean;
  viewed?: SdViewedInput;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  inlineError?: string;
  hideInlineError?: boolean;
  validator?: SdCustomValidator<SdBadgePickerValue>;
}
