import type { FieldFlag } from '../../models/src/field-flag.js';
import type { Ref } from 'react';
import type { SdDateProps, SdDateRef, SdDateModelValue } from '../../date/index.js';

/** Instants and local calendar values can both be supplied by the parent. */
export type SdDatetimeModelValue = SdDateModelValue;
export interface SdDatetimeRef extends Pick<
  SdDateRef,
  'formControl' | 'focus' | 'focusInputElement' | 'open' | 'blur' | 'clear' | 'isOpen' | 'panelId' | 'inputId'
> {
  /** Dismiss the picker without committing its selection. */
  close(): void;
  /** Opens the editor of a field with `viewed="inline"`. */
  enterInlineEdit(): void;
}
export interface SdDatetimeProps extends Omit<
  SdDateProps,
  'dateFilter' | 'operators' | 'operator' | 'onOperatorChange' | 'ref'
> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdDatetimeRef>;
  /** Include seconds in the editor, picker and committed wire value. Defaults to false. */
  showSeconds?: FieldFlag;
}
