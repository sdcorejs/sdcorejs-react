import { createContext, use } from 'react';
import type { SdForm, SdLabelPlacement } from '../../../../forms/models/index.js';
import type { SdFormGenericField } from '../models/form-generic-field.model.js';
import type { FormGenericService } from '../services/form-generic.service.js';
import type { FormRenderCatalog } from './form-render-catalog.js';

type Values = Readonly<Record<string, unknown>>;

/** What the fields of one `SdFormRender` share. It stays the same object while the value changes. */
export interface FieldContextValue {
  readonly form: SdForm;
  readonly catalog: FormRenderCatalog;
  readonly service: FormGenericService;
  readonly labelPlacement: SdLabelPlacement;
  /** The newest value and variables, for a callback. */
  read(): { value: Values; variables: Values };
  /** Writes a part of the value. The form reports a new object. */
  patch(part: Values): void;
  /** For `upload()` of the form. Returns how to take it away. */
  addUpload(field: string, upload: () => Promise<unknown>): () => void;
}

export const FieldContext = createContext<FieldContextValue | null>(null);

export function useFieldContext(): FieldContextValue {
  const context = use(FieldContext);
  if (!context) throw new Error('A field of a generic form needs SdFormRender.');
  return context;
}

/** One field with everything it shows, so that it renders again only when one of these changes. */
export interface FieldProps<T extends SdFormGenericField = SdFormGenericField> {
  field: T;
  value: unknown;
  viewed: boolean;
  disabled: boolean;
  /** Not in view mode: nobody can fill in the field there. */
  required: boolean;
  /** The link of the field in view mode, with its values. */
  link: string | undefined;
  /** The parameters of its catalog, html query or upload, with their values. */
  params: Record<string, unknown>;
}

/** What every field of the library gets. */
export function useField<T extends SdFormGenericField & { key: string; label: string }>({
  field,
  disabled,
  required,
}: Pick<FieldProps<T>, 'field' | 'disabled' | 'required'>) {
  const { form, patch, labelPlacement } = useFieldContext();
  const { key } = field;
  return {
    set: (value: unknown) => patch({ [key]: value }),
    labelPlacement,
    common: { form, name: key, autoId: key, label: field.label || key, disabled, required },
  };
}
