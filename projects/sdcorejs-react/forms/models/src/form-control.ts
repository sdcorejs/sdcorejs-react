import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HandleSdCustomValidator, sdViewedInline } from './model-adapters.js';
import { useSdI18n } from '../../../core/index.js';
import { sdIsEmpty } from '../../../utilities/data-state/index.js';

/** Edit by default, show a static value when true or keep the editor inline. */
export type SdViewed = boolean | 'inline';
export type SdViewedInput = SdViewed | '' | null | undefined;
export type SdLabelPlacement = 'float' | 'top';

/** Accept a bare attribute and preserve the special inline mode. */
export function sdViewedTransform(value: SdViewedInput): SdViewed {
  return value === 'inline' ? 'inline' : value === '' || value === true;
}

/** Field appearance inherited from the form when a control has no override. */
export interface ISdFormConfiguration {
  appearance?: 'outline' | 'fill';
}

/** Return an error message or an empty string for success. */
export type SdCustomValidator<T = unknown> = (value: T | null) => string | Promise<string>;

/** Snapshot from the latest committed render. Read invalid for submission and visibleErrorMessage for display. */
export interface SdFormControl<T = unknown> {
  readonly value: T | null | undefined;
  readonly name: string;
  readonly disabled: boolean;
  readonly readonly: boolean;
  readonly required: boolean;
  readonly isInline: boolean;
  readonly isViewed: boolean;
  readonly touched: boolean;
  readonly dirty: boolean;
  readonly invalid: boolean;
  readonly pending: boolean;
  readonly errorMessage: string | undefined;
  readonly visibleErrorMessage: string | undefined;
  markAsTouched(): void;
  markAsUntouched(): void;
  markAsDirty(): void;
  markAsPristine(): void;
  /** Reset interaction state. The consumer owns the model. */
  reset(): void;
  /** Run the current custom validator again without emitting a model change. */
  reValidate(): void;
}

type ReadField = () => SdFormControl;

/** A registry of committed controls for use in submit, reset and validation handlers. */
export interface SdForm extends ISdFormConfiguration {
  readonly value: Readonly<Record<string, unknown>>;
  readonly valid: boolean;
  readonly invalid: boolean;
  readonly pending: boolean;
  get(name: string): SdFormControl | undefined;
  markAllAsTouched(): void;
  reset(): void;
  /** Register a snapshot reader and return its cleanup function. */
  register(name: string, read: ReadField): () => void;
}

function createForm(appearance: ISdFormConfiguration['appearance']): SdForm {
  const registrations = new Map<string, { read: ReadField }[]>();
  const get = (name: string) => registrations.get(name)?.at(-1)?.read();
  const fields = () => Array.from(registrations.keys(), get).filter((field) => field !== undefined);
  return {
    appearance,
    get,
    register(name, read) {
      const group = registrations.get(name) ?? [];
      // One identity per registration, even when two owners share a reader.
      const registration = { read };
      group.push(registration);
      registrations.set(name, group);
      return () => {
        const index = group.indexOf(registration);
        if (index === -1) return;
        group.splice(index, 1);
        if (!group.length) registrations.delete(name);
      };
    },
    get value() {
      return Object.fromEntries(
        fields()
          .filter((field) => !field.disabled)
          .map((field) => [field.name, field.value]),
      );
    },
    get valid() {
      return !this.invalid && !this.pending;
    },
    get invalid() {
      return fields().some((field) => field.invalid);
    },
    get pending() {
      return fields().some((field) => field.pending);
    },
    markAllAsTouched() {
      for (const field of fields()) field.markAsTouched();
    },
    reset() {
      for (const field of fields()) field.reset();
    },
  };
}

/** Own one registry per form. Read its current values inside event handlers. */
export function useSdForm({ appearance }: ISdFormConfiguration = {}): SdForm {
  return useMemo(() => createForm(appearance), [appearance]);
}

export interface SdFormControlOptions<T> {
  /** The value. The parent owns it and passes the new one after `onModelChange`. */
  model?: T | null;
  /** The form from `useSdForm()` that reads and checks the field. The field needs a `name` in it. */
  form?: SdForm | null;
  /** The key of the field in `form.value`. */
  name?: string | null;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: boolean;
  /** Shows the value in the field without editing. It stays in `form.value`. */
  readonly?: boolean;
  /** `true` shows the value as text. `inline` shows text that becomes a field when it is pressed. */
  viewed?: SdViewedInput;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: boolean;
  /** Control-specific emptiness such as an unselected radio group. */
  empty?: boolean;
  requiredMessage?: string;
  /** Synchronous length, pattern or control-specific failure. */
  validationError?: string;
  /** An error from outside, such as from the server. The field is not valid as long as it is set. */
  inlineError?: string | null;
  /** Your own rule. Return a message, or an empty string when the value is good. It can be asynchronous. */
  validator?: SdCustomValidator<T>;
  /**
   * The error belongs to text that may still become a value, such as `08:`. It counts for the form at once, but it
   * shows only after `markAsTouched()`: when the field was left or the form was submitted. An `inlineError` or the
   * message of a `validator` does not wait.
   */
  unfinished?: boolean;
  /** Called by `reset()`. The editor drops text that never became a value. */
  onReset?: () => void;
}

interface Validation<T> {
  validate: ReturnType<typeof HandleSdCustomValidator<T>>;
  value: T | null | undefined;
  revision: number;
}

interface Resolution<T> {
  job: Validation<T>;
  message?: string;
  failed?: boolean;
}

/** Coordinate registration and validation while leaving values and change events to the editor. */
export function useSdFormControl<T>(options: SdFormControlOptions<T>): SdFormControl<T> {
  return useFormControlState(options, false);
}

/** A no-data condition disables model validation and submission but keeps the inline trigger mounted. */
export function useFormControlState<T>(options: SdFormControlOptions<T>, locked: boolean): SdFormControl<T> {
  const { t } = useSdI18n();
  const generatedName = useId();
  const { model, form, required = false, readonly = false } = options;
  const disabled = !!options.disabled || locked;
  const name = options.name ?? generatedName;
  const { isInline, isViewed } = sdViewedInline(
    sdViewedTransform(options.viewed),
    undefined,
    options.disabled,
  );
  const [touched, setTouched] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [writing, setWriting] = useState(false);
  const [revision, setRevision] = useState(0);
  const [resolution, setResolution] = useState<Resolution<T>>();
  const missing = required && (options.empty ?? sdIsEmpty(model));
  // A message of the application does not depend on how far the text is, so it never waits.
  const waits = writing && !!options.unfinished && (missing || !!options.validationError);
  const syncError = disabled
    ? undefined
    : missing
      ? options.requiredMessage || t('core.form.input.required')
      : options.validationError || options.inlineError || undefined;
  const validator = disabled || syncError ? undefined : options.validator;
  const job = useMemo<Validation<T> | undefined>(() => {
    if (!validator) return;
    return { validate: HandleSdCustomValidator(validator), value: model, revision };
  }, [validator, model, revision]);

  useEffect(() => {
    if (!job) return;
    let active = true;
    async function validate(current: Validation<T>) {
      try {
        const error = await current.validate(current);
        if (active) setResolution({ job: current, message: error?.customValidator });
      } catch {
        if (active) setResolution({ job: current, failed: true });
      }
    }
    void validate(job);
    return () => {
      active = false;
    };
  }, [job]);

  const settled = job && resolution?.job === job ? resolution : undefined;
  // A validator written in the JSX is another function at each render. Its last answer for the same value stays until
  // the new one is there, so that a message does not blink.
  const result =
    settled ??
    (job &&
    resolution &&
    Object.is(resolution.job.value, job.value) &&
    resolution.job.revision === job.revision
      ? resolution
      : undefined);
  const errorMessage =
    syncError ||
    (result?.failed
      ? t('core.component.form-generic.validation.failed', { id: name })
      : result?.message || undefined);
  const control: SdFormControl<T> = {
    value: model,
    name,
    disabled,
    readonly,
    required,
    isInline,
    isViewed,
    touched,
    dirty,
    invalid: !!errorMessage,
    pending: !!job && !settled,
    errorMessage,
    visibleErrorMessage: (touched || dirty) && !waits ? errorMessage : undefined,
    markAsTouched() {
      setTouched(true);
      setWriting(false);
    },
    markAsUntouched: () => setTouched(false),
    markAsDirty() {
      setDirty(true);
      setWriting(true);
    },
    markAsPristine: () => setDirty(false),
    reset() {
      setTouched(false);
      setDirty(false);
      setWriting(false);
      options.onReset?.();
    },
    reValidate: () => setRevision((previous) => previous + 1),
  };

  // Registration identity must survive ordinary rerenders, including updates to a displaced field.
  const committed = useRef(control);
  useLayoutEffect(() => {
    committed.current = control;
  });
  useLayoutEffect(() => {
    if (name && form) return form.register(name, () => committed.current);
  }, [form, name]);
  return control;
}
