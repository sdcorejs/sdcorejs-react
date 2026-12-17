import type { ReactNode } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import type { SdRadioValue } from '../../forms/radio/index.js';
import type { SdSelectValue } from '../../forms/select/index.js';

/** Options of every question. */
export interface SdConfirmOption {
  title?: ReactNode;
  /** Icon name or node. Defaults to a match for the question and the color of the accept button. */
  icon?: ReactNode;
  iconShape?: 'square' | 'circle' | 'none';
  yesTitle?: string;
  noTitle?: string;
  yesButtonColor?: Color;
  noButtonColor?: Color;
  /** Dialog width. The sheet uses the full width. Defaults to 440 pixels. */
  width?: string;
  /** Defaults to a sheet below the tablet breakpoint and a dialog above it. */
  view?: 'dialog' | 'bottom-sheet';
  /** Cancel with Escape or a click outside. Defaults to false. */
  enableBackdropClose?: boolean;
  /** @deprecated Use enableBackdropClose, which has the opposite meaning. */
  disableBackdropClose?: boolean;
  /** Cancel on Back, Forward and a hash change. Defaults to true. Turn it off in a navigation guard. */
  closeOnNavigation?: boolean;
}
export interface SdConfirmInputOption extends SdConfirmOption {
  label?: string;
  placeholder?: string;
  required?: boolean;
  /** Defaults to 255. */
  maxlength?: number;
  defaultValue?: string;
}
export interface SdConfirmRadioOption<T extends object = object> extends SdConfirmOption {
  items: readonly T[];
  valueField: string;
  displayField: string;
  /** Defaults to row. */
  display?: 'row' | 'column';
  required?: boolean;
  defaultValue?: SdRadioValue;
}
export interface SdConfirmSelectOption<T extends object = object> extends SdConfirmOption {
  items: readonly T[];
  valueField: string;
  displayField: string;
  placeholder?: string;
  multiple?: boolean;
  required?: boolean;
  defaultValue?: SdSelectValue;
}
export interface SdConfirmDateOption extends SdConfirmOption {
  placeholder?: string;
  required?: boolean;
  defaultValue?: string | Date;
  min?: string | Date;
  max?: string | Date;
}
export interface SdConfirmDatetimeOption extends SdConfirmDateOption {
  showSeconds?: boolean;
}

/** The field of a question, with the options it reads. */
export type ConfirmField =
  | { readonly kind: 'input'; readonly option: SdConfirmInputOption }
  | { readonly kind: 'radio'; readonly option: SdConfirmRadioOption }
  | { readonly kind: 'select'; readonly option: SdConfirmSelectOption }
  | { readonly kind: 'date'; readonly option: SdConfirmDateOption }
  | { readonly kind: 'datetime'; readonly option: SdConfirmDatetimeOption };
export interface ConfirmRequest {
  readonly id: number;
  readonly message: ReactNode;
  readonly option: SdConfirmOption;
  readonly field?: ConfirmField;
  accept(value: unknown): void;
  cancel(): void;
  /** The question could not be shown. */
  fail(error: unknown): void;
}
