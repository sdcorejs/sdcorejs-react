import type { Ref } from 'react';
import type { SdDateProps, SdDateRef, SdDateModelValue } from '../../date/index.js';

/** Instants and local calendar values can both be supplied by the parent. */
export type SdDatetimeModelValue = SdDateModelValue;
export interface SdDatetimeRef extends SdDateRef {
  /** Dismiss the picker without committing its selection. */
  close(): void;
}
export interface SdDatetimeProps extends Omit<
  SdDateProps,
  'dateFilter' | 'operators' | 'operator' | 'onOperatorChange' | 'ref'
> {
  ref?: Ref<SdDatetimeRef>;
  /** Include seconds in the editor, picker and committed wire value. Defaults to false. */
  showSeconds?: boolean;
}
