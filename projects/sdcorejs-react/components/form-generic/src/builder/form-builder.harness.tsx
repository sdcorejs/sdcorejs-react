// For the tests only: the builder with an owner that keeps the schema.
import { useState, type RefObject } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { vi } from 'vitest';
import { SdCoreProvider } from '../../../../core/index.js';
import { SdServicesProvider } from '../../../../services/index.js';
import { SD_FORM_GENERIC_CONFIGURATION } from '../configurations/form-generic.configuration.js';
import type { SdFormGenericConfig } from '../models/form-generic-config.model.js';
import type { SdFormGenericSchema } from '../models/form-generic-schema.model.js';
import { SdFormBuilder, type SdFormBuilderRef } from './form-builder.component.js';

export type Json = Record<string, unknown>;

export const deepFreeze = <T,>(value: T): T => {
  if (value && typeof value === 'object') {
    Object.values(value).forEach((child) => deepFreeze(child));
    Object.freeze(value);
  }
  return value;
};
export const page = (elements: Json[], rest: Json = {}) =>
  ({ pages: [{ id: 'page', elements }], ...rest }) as unknown as SdFormGenericSchema;

/** What gets lost easily between loading and saving: properties of others, presets, a group, a condition, a variable. */
export const seed = () =>
  page(
    [
      {
        id: 'g1',
        type: 'group',
        label: 'Personal',
        icon: 'person',
        color: 'primary',
        collapsible: false,
        consumerFlag: 'kept',
        elements: [
          {
            id: 'a',
            key: 'email',
            type: 'textfield',
            subtype: 'email',
            label: 'Email',
            placeholder: 'name@example.com',
            layout: { span: { desktop: 6 } },
            validation: { required: true },
            consumerData: { nested: [1, 2, { deep: true }] },
          },
          {
            id: 'b',
            key: 'budget',
            type: 'number',
            subtype: 'currency',
            label: 'Budget',
            layout: { span: { desktop: 6 } },
            validation: { min: 0 },
            currency: 'USD',
            precision: 0,
          },
        ],
      },
      {
        id: 'c',
        key: 'note',
        type: 'textarea',
        label: 'Note',
        rules: { visible: { field: 'email', operator: 'NOT_NULL' } },
      },
    ],
    { variables: [{ key: 'userId', label: 'User' }] },
  );

export type Tab = 'General' | 'Data' | 'Rules' | 'Conditions' | 'Layout';

export function build(schema: SdFormGenericSchema | undefined = seed(), config?: SdFormGenericConfig) {
  const ref: RefObject<SdFormBuilderRef | null> = { current: null };
  const emitted: SdFormGenericSchema[] = [];
  let own!: (schema: SdFormGenericSchema | undefined) => void;
  /** What the observer of the size of the builder hears. */
  let resized: (() => void)[] = [];
  let width = 1280;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly heard: () => void) {}
      observe(element: Element) {
        if (!element.classList.contains('sd-form-builder')) return;
        Object.defineProperty(element, 'clientWidth', { configurable: true, get: () => width });
        resized.push(this.heard);
      }
      unobserve() {}
      disconnect() {
        resized = resized.filter((heard) => heard !== this.heard);
      }
    },
  );
  function Owner() {
    const [form, setForm] = useState<SdFormGenericSchema | undefined>(schema);
    own = setForm;
    return (
      <SdFormBuilder
        ref={ref}
        schema={form}
        onSchemaChange={(next) => {
          emitted.push(next);
          setForm(next);
        }}
      />
    );
  }
  const view = render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdServicesProvider>
          <SD_FORM_GENERIC_CONFIGURATION value={config}>
            <Owner />
          </SD_FORM_GENERIC_CONFIGURATION>
        </SdServicesProvider>
      </SdCoreProvider>
    </ConfigProvider>,
  );
  const { container } = view;
  const all = (selector: string) => [...container.querySelectorAll<HTMLElement>(selector)];
  const schemaNow = () => ref.current!.getSchema();
  const region = (name: string) => within(screen.getByRole('region', { name }));
  const inspector = () => region('Attribute');
  const item = (id: string) => container.querySelector<HTMLElement>(`[data-fb-item="${id}"]`)!;
  const card = (id: string) => item(id).querySelector<HTMLElement>('[data-fb-card]')!;
  const walk = (list: Json[]): Json[] =>
    list.flatMap((each) => [each, ...walk((each['elements'] as Json[]) ?? [])]);
  /** An element of the schema, on any page or in a group. */
  const find = (id: string): Json =>
    walk(schemaNow().pages.flatMap(({ elements }) => elements as unknown as Json[])).find(
      (each) => each['id'] === id,
    )!;

  return {
    ...view,
    emitted,
    /** Another schema from the owner. */
    own: (next: SdFormGenericSchema | undefined) => act(async () => own(next)),
    resize: (next: number) =>
      act(async () => {
        width = next;
        for (const heard of resized) heard();
      }),
    schema: schemaNow,
    find,
    /** The ids of the elements of the first page, or of a group. */
    ids(group?: string) {
      const list = group ? find(group)['elements'] : schemaNow().pages[0]!.elements;
      return (list as Json[]).map(({ id }) => id);
    },
    item,
    card,
    /** The rows of the canvas, by the ids of their elements. */
    rows: () =>
      all('[data-fb-container="root"] > [data-fb-row]').map((row) =>
        [...row.children].map((cell) => (cell as HTMLElement).dataset['fbItem']),
      ),
    selected: () => all('[data-fb-card][aria-pressed="true"]').map((each) => each.getAttribute('aria-label')),
    region,
    inspector,
    /** Selects an element and opens a tab of its settings. */
    open(id: string, tab?: Tab) {
      fireEvent.click(card(id));
      if (tab) fireEvent.click(inspector().getByRole('tab', { name: tab }));
    },
    openPage: (name: string | RegExp) =>
      fireEvent.click(
        within(screen.getByRole('group', { name: 'Form pages' })).getByRole('button', { name }),
      ),
    add: (id: string) => fireEvent.click(container.querySelector(`[data-palette-id="${id}"]`)!),
    mode: (name: 'Design' | 'Preview' | 'Schema') => fireEvent.click(screen.getByRole('radio', { name })),
    device: (name: 'Desktop' | 'Tablet' | 'Mobile') => fireEvent.click(screen.getByRole('radio', { name })),
    field: (name: string | RegExp) => inspector().getByRole<HTMLInputElement>('textbox', { name }),
    type(name: string | RegExp, value: string) {
      fireEvent.change(inspector().getByRole('textbox', { name }), { target: { value } });
    },
    flip: (name: string) => fireEvent.click(inspector().getByRole('switch', { name })),
    key: (target: Element, key: string, init: KeyboardEventInit = {}) =>
      fireEvent.keyDown(target, { key, ...init }),
    undo: () => fireEvent.keyDown(all('.sd-form-builder__canvas')[0]!, { key: 'z', ctrlKey: true }),
  };
}
export type Built = ReturnType<typeof build>;

/** Chooses in a select. Its list lies in the body. */
export async function choose(select: HTMLElement, name: string | RegExp) {
  fireEvent.mouseDown(select);
  fireEvent.click(await screen.findByRole('option', { name }));
}
