// For the tests only: the generic screens of one backend, with an address of their own.
import { StrictMode, useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { vi } from 'vitest';
import { SdCoreProvider, SdNavigationProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/index.js';
import { SdPermissionProvider } from '../../permission/index.js';
import type {
  SdGenericAdapter,
  SdGenericDisplay,
  SdGenericEntityConfiguration,
  SdGenericProperty,
  SdGenericRecord,
  SdGenericSchema,
} from './models/index.js';
import { SdGenericProvider } from './registry/generic.provider.js';
import { SdGenericRoutes, type SdGenericRoutesProps } from './routes/generic-routes.component.js';

export const PROPERTIES: SdGenericProperty[] = [
  { key: 'id', label: 'Id', dataType: 'string', system: true },
  { key: 'code', label: 'Code', dataType: 'string', validation: { required: true } },
  { key: 'amount', label: 'Amount', dataType: 'number' },
];

export const schemaOf = (
  extra: Partial<SdGenericSchema> = {},
  properties: SdGenericProperty[] = PROPERTIES,
): SdGenericSchema => ({
  version: 1,
  module: 'tms',
  entity: 'order',
  general: { label: 'Order', properties: structuredClone(properties) },
  ...extra,
});

export const codeOf = (action: string) => `TMS_ORDER_C_GENERIC_${action.toUpperCase()}`;
export const ALL_CODES = ['list', 'detail', 'create', 'update', 'delete', 'import', 'configuration'].map(
  codeOf,
);

export const createAdapter = (schema: SdGenericSchema, rows: SdGenericRecord[]) => ({
  module: 'tms',
  schema: vi.fn<SdGenericAdapter['schema']>(async () => structuredClone(schema)),
  query: vi.fn<SdGenericAdapter['query']>(async () => ({ items: rows, total: rows.length })),
  detail: vi.fn<SdGenericAdapter['detail']>(async (_entity, id) => ({
    ...rows.find((row) => row['id'] === id),
  })),
  create: vi.fn<SdGenericAdapter['create']>(async (_entity, data) => ({ id: 'new', ...data })),
  update: vi.fn<SdGenericAdapter['update']>(async (_entity, id, data) => ({ id, ...data })),
  delete: vi.fn<SdGenericAdapter['delete']>(async () => undefined),
});
export type TestAdapter = ReturnType<typeof createAdapter> & Partial<SdGenericAdapter>;

export interface Setup {
  schema?: SdGenericSchema;
  rows?: SdGenericRecord[];
  /** The stored configuration. The adapter gets a store as soon as this is given. */
  stored?: unknown;
  entity?: Partial<SdGenericEntityConfiguration>;
  display?: SdGenericDisplay;
  codes?: readonly string[] | (() => Promise<string[]>);
  permission?: boolean;
  /** Changes the adapter before the first screen asks it. */
  prepare?: (adapter: TestAdapter) => void;
  routes?: SdGenericRoutesProps;
  strict?: boolean;
}

/** Opens an address, and answers with the backend, the visited addresses and a way to go elsewhere. */
export function open(url: string, setup: Setup = {}) {
  const adapter: TestAdapter = createAdapter(
    setup.schema ?? schemaOf(),
    setup.rows ?? [
      { id: '1', code: 'SO1', amount: 5 },
      { id: '2', code: 'SO2', amount: 7 },
    ],
  );
  if (setup.display) adapter.display = () => setup.display!;
  let stored = (setup.stored ?? null) as SdGenericSchema | null;
  const store = {
    get: vi.fn(async () => stored),
    set: vi.fn(async (_entity: string, next: SdGenericSchema) => {
      stored = next;
    }),
  };
  if ('stored' in setup) adapter.schemaStore = store;
  setup.prepare?.(adapter);
  const configuration = { adapters: [adapter as SdGenericAdapter], permission: setup.permission };
  const entities = setup.entity ? [{ module: 'tms', entity: 'order', ...setup.entity }] : [];
  const codes = setup.codes ?? ALL_CODES;
  const source = { loadPermissions: typeof codes === 'function' ? codes : async () => [...codes] };
  const visited: string[] = [];
  let set!: (url: string) => void;
  function App() {
    const [address, setAddress] = useState(url);
    set = setAddress;
    // An application often writes settings and functions inline, so they are new ones at each address.
    return (
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdServicesProvider>
          <SdPermissionProvider configuration={source}>
            <SdGenericProvider configuration={configuration} entities={entities}>
              <SdNavigationProvider
                url={address}
                onNavigate={(next) => {
                  visited.push(next);
                  setAddress(next);
                }}
                createHref={(next) => '#' + next}
              >
                <SdGenericRoutes {...setup.routes} />
              </SdNavigationProvider>
            </SdGenericProvider>
          </SdPermissionProvider>
        </SdServicesProvider>
      </SdCoreProvider>
    );
  }
  const tree = (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App />
    </ConfigProvider>
  );
  const view = render(setup.strict ? <StrictMode>{tree}</StrictMode> : tree);
  return {
    ...view,
    adapter,
    store,
    visited,
    /** Another address, as the back button of the browser gives it. */
    go: (next: string) => act(async () => set(next)),
  };
}

/** What opens a record in the table. */
export const recordLink = (name: string) => screen.findByRole('button', { name });
export const button = (name: string | RegExp) => screen.findByRole('button', { name });
