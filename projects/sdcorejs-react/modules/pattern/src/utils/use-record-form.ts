// Adapted from SDCoreJS Angular v19 at 085d4788d (the save flow of modules/pattern/features), MIT.
import { useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { useSdForm, type SdForm } from '../../../../forms/models/index.js';
import { useSdNotify } from '../../../../services/notify/index.js';
import { useSdUnsavedChanges } from '../../../../services/unsaved-changes/index.js';
import { apiErrorMessage } from './api-error.js';
import { focusFirstInvalid } from './focus-first-invalid.js';
import { useDraft, type Draft } from './use-draft.js';
import { useFormApiErrors } from './use-form-api-errors.js';

export interface RecordFormOptions<T, R> {
  /** Names the form in the question about unsaved changes. */
  readonly id: string;
  readonly initial: T | (() => T);
  /** What decides whether the user changed something. Defaults to all values. */
  readonly compare?: (value: T) => unknown;
  /** Another reason not to save yet, already told to the user. */
  readonly check?: (value: T) => boolean;
  readonly save: (value: T) => Promise<R>;
  /** The record is saved. Leaving the page here asks nothing. */
  readonly onSaved: (result: R) => void;
  /** Message of a failure without an error on a field, when the API sends none. */
  readonly failure?: string;
}

export interface RecordForm<T> {
  /** For the `form` property of the fields. */
  readonly form: SdForm;
  readonly draft: Draft<T>;
  /** Errors of the API by field, for `inlineError`. */
  readonly errors: Readonly<Record<string, string>>;
  /** Forgets the errors of the API, for example after a row is removed. */
  readonly clearErrors: () => void;
  /** Fields that stopped the last attempt to save. */
  readonly wrong: readonly string[];
  /** The element around the fields. The first wrong field inside gets the focus. */
  readonly host: RefObject<HTMLDivElement | null>;
  readonly saving: boolean;
  readonly submit: () => Promise<void>;
}

/**
 * The form of a record: its values, the question before unsaved changes are lost, and saving. A failed save keeps what
 * the user typed. An error of the API shows on its field, or as a message when the form has no such field.
 */
export function useRecordForm<T extends object, R>({
  id,
  initial,
  compare,
  check,
  save,
  onSaved,
  failure = 'Không thể lưu. Dữ liệu đã nhập vẫn được giữ.',
}: RecordFormOptions<T, R>): RecordForm<T> {
  const form = useSdForm();
  const notify = useSdNotify();
  const draft = useDraft(initial, compare);
  const api = useFormApiErrors(draft.value);
  const host = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [wrong, setWrong] = useState<readonly string[]>([]);
  useSdUnsavedChanges({ id, isDirty: draft.dirty });

  async function submit() {
    if (busy.current) return;
    const { value } = draft;
    if (form.invalid) {
      // The errors have to be on the screen before the focus moves to the first one.
      flushSync(() => {
        form.markAllAsTouched();
        setWrong(Object.keys(value).filter((name) => form.get(name)?.invalid));
      });
      focusFirstInvalid(host.current);
      return;
    }
    if (check && !check(value)) return;
    busy.current = true;
    setSaving(true);
    try {
      const result = await save(value);
      draft.saved(value);
      onSaved(result);
    } catch (error) {
      const fields = flushSync(() => {
        const found = api.set(error);
        setWrong(found);
        return found;
      });
      if (fields.length) focusFirstInvalid(host.current);
      else notify.error(apiErrorMessage(error, failure));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return { form, draft, errors: api.errors, clearErrors: api.clear, wrong, host, saving, submit };
}
