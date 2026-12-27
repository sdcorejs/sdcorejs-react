// For the tests only: a form with an owner that keeps what it gets.
import { useState, type RefObject } from 'react';
import { act, render, screen } from '@testing-library/react';
import { SdCoreProvider, type ISdCoreConfiguration } from '../../../../core/index.js';
import { SdServicesProvider } from '../../../../services/index.js';
import { SdUploadFileProvider, type ISdUploadFileConfiguration } from '../../../upload-file/index.js';
import { SD_FORM_GENERIC_CONFIGURATION } from '../configurations/form-generic.configuration.js';
import type { SdFormGenericConfig } from '../models/form-generic-config.model.js';
import type { SdFormGenericAction } from '../models/form-generic-element.model.js';
import type { SdFormGenericSchema } from '../models/form-generic-schema.model.js';
import { SdFormRender } from './form-render.component.js';
import type { SdFormRenderProps, SdFormRenderRef } from './form-render.model.js';

export type Json = Record<string, unknown>;

export const text = (key: string, extra: Json = {}): Json => ({
  id: 'f-' + key,
  key,
  type: 'textfield',
  label: key.toUpperCase(),
  ...extra,
});
export const schemaOf = (elements: Json[], extra: Json = {}) =>
  ({ pages: [{ id: 'p', elements }], ...extra }) as unknown as SdFormGenericSchema;
export const required = { validation: { required: true } };

export interface Setup {
  config?: SdFormGenericConfig;
  core?: ISdCoreConfiguration;
  upload?: ISdUploadFileConfiguration['upload'];
  /** The owner keeps its value and page as they are. */
  stubborn?: boolean;
}

export function show(
  schema: SdFormGenericSchema,
  given: Partial<SdFormRenderProps> = {},
  { config, core, stubborn, upload = async () => [] }: Setup = {},
) {
  const ref: RefObject<SdFormRenderRef | null> = { current: null };
  const values: Json[] = [];
  const pages: (string | null)[] = [];
  const actions: SdFormGenericAction[] = [];
  let set!: (props: Partial<SdFormRenderProps>) => void;
  let owned: Partial<SdFormRenderProps> = {};
  function Owner() {
    const [props, setProps] = useState<Partial<SdFormRenderProps>>({
      schema,
      value: {},
      activePageId: null,
      ...given,
    });
    owned = props;
    set = (next) => setProps((last) => ({ ...last, ...next }));
    return (
      <SdFormRender
        schema={schema}
        {...props}
        ref={ref}
        onValueChange={(value) => {
          values.push(value);
          if (!stubborn) set({ value });
        }}
        onActivePageIdChange={(activePageId) => {
          pages.push(activePageId);
          if (!stubborn) set({ activePageId });
        }}
        onAction={(action) => actions.push(action)}
      />
    );
  }
  const view = render(
    <SdCoreProvider configuration={{ language: 'en', ...core }}>
      <SdServicesProvider>
        <SD_FORM_GENERIC_CONFIGURATION value={config}>
          <SdUploadFileProvider configuration={{ upload }}>
            <Owner />
          </SdUploadFileProvider>
        </SD_FORM_GENERIC_CONFIGURATION>
      </SdServicesProvider>
    </SdCoreProvider>,
  );
  return {
    ...view,
    values,
    pages,
    actions,
    get form() {
      return ref.current!;
    },
    get value() {
      return owned.value as Json;
    },
    get page() {
      return owned.activePageId;
    },
    /** New props from the owner. */
    set: (props: Partial<SdFormRenderProps>) => act(async () => set(props)),
    /** Runs something and waits for what it returns. */
    run: async <T,>(work: () => T | Promise<T>): Promise<T> => {
      let result!: T;
      await act(async () => {
        result = await work();
      });
      return result;
    },
    control: (key: string) => ref.current!.form.get(key),
    ids: () =>
      [...view.container.querySelectorAll<HTMLElement>('[data-element-id]')].map(
        (cell) => cell.dataset['elementId'],
      ),
    /** The ids of each row of the first grid. */
    rows() {
      const rows: string[][] = [];
      const grid = view.container.querySelector('.sd-form-render__grid');
      for (const cell of grid?.children ?? []) {
        const { style, dataset } = cell as HTMLElement;
        (rows[Number(style.gridRow) - 1] ??= []).push(dataset['elementId']!);
      }
      return rows;
    },
  };
}
export const field = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
export const button = (name: string | RegExp) => screen.getByRole('button', { name });
/** `SdButton` ignores a second click that comes too soon. */
export const pause = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 310)));
