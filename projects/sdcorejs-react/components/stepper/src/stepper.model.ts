import type { ReactNode, Ref } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import type { FieldFlag } from '../../../forms/models/src/field-flag.js';

export type SdStepState = 'pending' | 'active' | 'completed' | 'error' | (string & {});
/** The part of a form or field that gates a linear stepper. A useSdForm result can be passed as it is. */
export interface SdStepControl {
  readonly invalid: boolean;
  readonly pending?: boolean;
}
/** One step, declared as a direct child of SdStepper. */
export interface SdStepProps {
  label: string;
  /** Named icon or custom node in place of the step number. */
  icon?: ReactNode;
  /** A linear stepper can pass this step without completing it. */
  optional?: FieldFlag;
  /** Allow going back to the step. Defaults to true. */
  editable?: FieldFlag;
  stepControl?: SdStepControl | null;
  /** Overrides the computed state. The error state also shows errorMessage. */
  state?: SdStepState;
  errorMessage?: string;
  onSelectChange?: () => void;
  children?: ReactNode;
}
export interface SdStepperSelectionEvent {
  readonly selectedIndex: number;
  readonly previouslySelectedIndex: number;
}
export interface SdStepperRef {
  readonly selectedIndex: number;
  next(): void;
  previous(): void;
  /** Return to the first step and forget which steps were visited. Form values belong to the owner. */
  reset(): void;
  /** Select a step. The linear and editable rules apply, like a click on its header. */
  goTo(index: number): void;
}
export interface SdStepperProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdStepperRef>;
  /** Controlled selection. Omit it to let the stepper keep its own, starting at the first step. */
  selectedIndex?: number;
  onSelectedIndexChange?: (index: number) => void;
  /** A step opens only when every earlier step is valid, visited or optional. */
  linear?: FieldFlag;
  /** Mount every body at once, so that a form over several steps can check all its fields. */
  eager?: FieldFlag;
  orientation?: 'horizontal' | 'vertical';
  labelPosition?: 'end' | 'bottom';
  headerPosition?: 'top' | 'bottom';
  color?: Color;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  onSelectionChange?: (event: SdStepperSelectionEvent) => void;
  children?: ReactNode;
}
