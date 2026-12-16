import type { Ref, ReactNode } from 'react';
import type { SdFormControl, SdTemporalValueTransform } from '../../models/index.js';
import type { ChipOptions } from '../../chip/src/chip.types.js';

export type SdChipCalendarValue = string | number | Date;
export type SdChipCalendarModel = SdChipCalendarValue[] | null | undefined;
export type SdChipCalendarDate = Date | string | number | null | undefined;
export type SdChipCalendarRemovable = boolean | ((day: string) => boolean);
export interface SdChipCalendarProps extends ChipOptions<string, SdChipCalendarModel> {
  ref?: Ref<SdChipCalendarRef>;
  /** Noninteractive edit button content, with normalized day keys in model order. */
  renderPreview?: (days: readonly string[]) => ReactNode;
  removable?: SdChipCalendarRemovable | null;
  minDate?: SdChipCalendarDate;
  maxDate?: SdChipCalendarDate;
  startAt?: SdChipCalendarDate;
  dateFilter?: ((date: Date) => boolean) | null;
  displayFormat?: string | null;
  transform?: SdTemporalValueTransform;
  onModelChange?: (next: string[]) => void;
  onSdChange?: (next: string[]) => void;
}
export interface SdChipCalendarRef {
  readonly formControl: SdFormControl<SdChipCalendarModel>;
  readonly isOpen: boolean;
  readonly inputId: string;
  readonly panelId: string;
  readonly autoId: string | undefined;
  readonly isViewed: boolean;
  readonly days: readonly string[];
  readonly sortedDays: readonly string[];
  readonly visibleDays: readonly string[];
  readonly hiddenCount: number;
  readonly hasRemovable: boolean;
  isRemovable(day: string): boolean;
  dateClass(cellDate: Date): string;
  readonly full: boolean;
  focus(): void;
  open(): void;
  close(returnFocus?: boolean): void;
  remove(day: string): void;
  clear(): void;
  /** The picker supplies a local calendar date. Its time of day is ignored. */
  onSelectDate(date: Date | null): void;
}
