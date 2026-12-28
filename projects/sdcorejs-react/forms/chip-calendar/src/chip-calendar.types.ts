import type { Ref, ReactNode } from 'react';
import type { SdFormControl, SdTemporalValueTransform } from '../../models/index.js';
import type { ChipOptions } from '../../chip/src/chip.types.js';

export type SdChipCalendarValue = string | number | Date;
export type SdChipCalendarModel = SdChipCalendarValue[] | null | undefined;
export type SdChipCalendarDate = Date | string | number | null | undefined;
export type SdChipCalendarRemovable = boolean | ((day: string) => boolean);
export interface SdChipCalendarProps extends ChipOptions<string, SdChipCalendarModel> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdChipCalendarRef>;
  /** Noninteractive edit button content, with normalized day keys in model order. */
  renderPreview?: (days: readonly string[]) => ReactNode;
  removable?: SdChipCalendarRemovable | null;
  /** The first day that can be chosen. */
  minDate?: SdChipCalendarDate;
  /** The last day that can be chosen. */
  maxDate?: SdChipCalendarDate;
  startAt?: SdChipCalendarDate;
  dateFilter?: ((date: Date) => boolean) | null;
  displayFormat?: string | null;
  /** The text form of the value, such as `ISOString`. Without it the value has no time zone, such as `2026/12/28`. */
  transform?: SdTemporalValueTransform;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (next: string[]) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (next: string[]) => void;
}
export interface SdChipCalendarRef {
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<SdChipCalendarModel>;
  /** The panel is open. */
  readonly isOpen: boolean;
  /** The `id` of the input element. */
  readonly inputId: string;
  /** The `id` of the panel that the field opens. */
  readonly panelId: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  readonly autoId: string | undefined;
  /** The field shows its value as text now. */
  readonly isViewed: boolean;
  readonly days: readonly string[];
  readonly sortedDays: readonly string[];
  readonly visibleDays: readonly string[];
  readonly hiddenCount: number;
  readonly hasRemovable: boolean;
  isRemovable(day: string): boolean;
  dateClass(cellDate: Date): string;
  readonly full: boolean;
  /** Moves the focus to the field. */
  focus(): void;
  /** Opens the panel. */
  open(): void;
  /** Closes the panel. */
  close(returnFocus?: boolean): void;
  remove(day: string): void;
  /** Empties the field, as its button does. */
  clear(): void;
  /** The picker supplies a local calendar date. Its time of day is ignored. */
  onSelectDate(date: Date | null): void;
}
