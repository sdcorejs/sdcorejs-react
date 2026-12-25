import type { SdForm, SdFormControl } from '../../../../forms/models/index.js';

/** A form that also knows which of its fields belong to one `SdFormRender`. */
export interface OwnFields {
  /** For the fields: they register in the form of the owner. */
  readonly form: SdForm;
  /** The field with this name, unless a field of the owner has taken the name over. */
  control(name: string): SdFormControl | undefined;
}

type Read = Parameters<SdForm['register']>[1];

export function ownFields(form: SdForm): OwnFields {
  const readers = new Map<string, Read[]>();
  const inner = Object.create(form, {
    register: {
      value(name: string, read: Read) {
        const release = form.register(name, read);
        const list = readers.get(name) ?? [];
        readers.set(name, list);
        list.push(read);
        return () => {
          release();
          list.splice(list.lastIndexOf(read), 1);
        };
      },
    },
  }) as SdForm;
  return {
    form: inner,
    control(name) {
      const own = readers.get(name)?.at(-1)?.();
      return own && form.get(name) === own ? own : undefined;
    },
  };
}
