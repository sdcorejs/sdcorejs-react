import type { Ref } from 'react';
import type { SdForm, SdLabelPlacement } from '../../../../forms/models/index.js';
import type { SdFormGenericBreakpoint } from '../configurations/form-generic-breakpoints.js';
import type { SdFormGenericAction, SdFormGenericSubmitResult } from '../models/form-generic-element.model.js';
import type { SdFormGenericSchema } from '../models/form-generic-schema.model.js';
import type { SdFormGenericValidationResult } from '../rules/form-generic-validation.js';

export interface SdFormRenderRef {
  /** The registry of the fields: `form` of the owner, or the own one. */
  readonly form: SdForm;
  /** The page on show. Null when the form has none. */
  readonly activePageId: string | null;
  /** A move to a later step waits for the checks of the steps before it. */
  readonly navigationPending: boolean;
  /** The layout in use, from the width of the form or from `breakpoint`. */
  readonly level: SdFormGenericBreakpoint;
  /**
   * Shows the errors of all fields, waits for their checks and then runs the checks of the whole form. Opens the first
   * page with an invalid field and moves the focus to it. Only an error makes the form invalid, not a warning.
   */
  validate(): Promise<SdFormGenericValidationResult>;
  /** Like a submit button: validates, and reports the action `submit` when the form is valid. */
  submit(): Promise<SdFormGenericSubmitResult>;
  /** Like a reset button: goes back to the value that the owner gave last. Does nothing during a submit. */
  reset(): void;
  /**
   * Sends the files that wait in upload fields. Save the value it returns: the state of the page changes with the next
   * render only. Rejects when a file did not arrive.
   */
  upload(): Promise<Record<string, unknown>>;
  /** Opens a page. Linear steps check the steps before it first. */
  requestPage(pageId: string): Promise<void>;
  previous(): void;
  next(): void;
}

export interface SdFormRenderProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdFormRenderRef>;
  /** What to show, as the owner stores it. It is never changed. */
  schema: SdFormGenericSchema;
  /** Controlled value by field key. Omit it to let the form keep its own. */
  value?: Readonly<Record<string, unknown>> | null;
  /** Gets a new object for each change, and one more when default values were added. */
  onValueChange?: (value: Record<string, unknown>) => void;
  /** A registry of the owner, to read the state of the fields or to add fields beside the form. */
  form?: SdForm | null;
  /** Values for conditions, parameters and links that are not fields. */
  variables?: Readonly<Record<string, unknown>> | null;
  /** Shows the values as text. */
  viewed?: boolean;
  /** Forces a layout. By default the width of the form decides, not the width of the screen. */
  breakpoint?: SdFormGenericBreakpoint | null;
  labelPlacement?: SdLabelPlacement;
  /** Shows only the fields with these keys. */
  keys?: readonly string[] | null;
  /** The page to show. Linear steps can refuse it: `onActivePageIdChange` then gives the page that stays. */
  activePageId?: string | null;
  onActivePageIdChange?: (pageId: string | null) => void;
  /** A button of the form, `submit()` or `reset()`. The form itself calls no API. */
  onAction?: (action: SdFormGenericAction) => void;
}
