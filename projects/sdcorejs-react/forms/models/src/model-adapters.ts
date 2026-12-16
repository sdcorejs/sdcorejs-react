import type { SdCustomValidator, SdFormControl, SdViewed } from './form-control.js';

/** Visible validation state and value at the time of the read. */
export interface SdFormControlSnapshot<T> {
  readonly value: T | undefined;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly touched: boolean;
}

type ControlState<T> = Pick<SdFormControl, 'disabled' | 'invalid' | 'touched' | 'dirty'> & {
  readonly value: T | undefined;
};

/** For display and automation. Use the control's raw invalid flag for submission. */
export function sdFormControlState<T = unknown>(
  control: ControlState<T> | null | undefined,
): SdFormControlSnapshot<T> {
  if (!control) return { value: undefined, disabled: false, invalid: false, touched: false };
  const { value, disabled, touched, dirty, invalid } = control;
  return { value, disabled, touched, invalid: invalid && (touched || dirty) };
}

export interface SdViewedInlineApi {
  readonly isInline: boolean;
  readonly isViewed: boolean;
  enterInlineEdit(): void;
}

/** Resolve one render's viewing policy. Only enabled inline controls open from the text face. */
export function sdViewedInline(viewed: SdViewed, open?: () => void, disabled = false): SdViewedInlineApi {
  const isInline = viewed === 'inline' && !disabled;
  return {
    isInline,
    isViewed: viewed === true || (viewed === 'inline' && disabled),
    enterInlineEdit() {
      if (isInline) open?.();
    },
  };
}

type ValueControl<T> = { readonly value: T | null | undefined };

/** The field owns the inline message. This validator only marks its presence. */
export const SdInlineErrorValidator: (control?: ValueControl<unknown>) => { inlineError: true } = () => ({
  inlineError: true,
});

/** Adapt a message callback to a validation result. Rejections are handled by the caller. */
export function HandleSdCustomValidator<T = unknown>(validate: SdCustomValidator<T> | null | undefined) {
  return async ({ value }: ValueControl<T>): Promise<{ customValidator: string } | null> => {
    if (typeof validate !== 'function') return null;
    const message = await validate(value === 0 ? value : value || null);
    return message ? { customValidator: message } : null;
  };
}
