import { afterEach, expect, it, vi } from 'vitest';
import { serviceOf } from '../../configurations/form-generic.configuration.js';
import type { SdFormGenericCatalog } from '../../models/form-generic-config.model.js';
import type { SdFormGenericPageElement } from '../../models/form-generic-schema.model.js';
import { builderQueryFields, CATALOG_VALUES_TIMEOUT, loadCatalogValues } from './builder-query.js';

const labels = { yes: 'Yes', no: 'No', variablePrefix: '[Variable] ' };
const of = (elements: unknown[]) => elements as SdFormGenericPageElement[];
const chosen = (key: string, catalog: string, type = 'select') => ({
  id: key,
  key,
  type,
  options: { source: 'catalog', catalog },
});
const catalog = (id: string, load: SdFormGenericCatalog['load']): SdFormGenericCatalog => ({
  id,
  label: id,
  load,
});
afterEach(() => vi.useRealTimers());

it('offers every field with a value, also those in groups, and the variables', () => {
  const elements = of([
    { id: 'h', type: 'heading', text: 'Title' },
    { id: 'html', key: 'html', type: 'html' },
    { id: 'files', key: 'files', type: 'upload' },
    { id: 'none', type: 'textfield', label: 'Without key' },
    {
      id: 'g',
      type: 'group',
      elements: [
        { id: 'a', key: 'age', type: 'number', label: 'Age' },
        { id: 'c', key: 'ok', type: 'checkbox', label: 'OK' },
      ],
    },
    { id: 'd', key: 'day', type: 'datetime' },
    { id: 'dt', key: 'at', type: 'datetime', subtype: 'datetime' },
    {
      id: 's',
      key: 'size',
      type: 'radio',
      options: { source: 'static', items: [{ value: 's', label: 'S' }] },
    },
    chosen('city', 'cities'),
  ]);
  expect(
    builderQueryFields(elements, [{ key: 'user', label: 'User' }, { key: 'x' }] as never, labels),
  ).toEqual([
    { key: 'age', label: 'Age', type: 'number' },
    { key: 'ok', label: 'OK', type: 'boolean', trueLabel: 'Yes', falseLabel: 'No' },
    { key: 'day', label: 'day', type: 'date' },
    { key: 'at', label: 'at', type: 'datetime' },
    { key: 'size', label: 'size', type: 'values', values: [{ value: 's', display: 'S' }] },
    { key: 'city', label: 'city', type: 'string' },
    { key: 'user', label: '[Variable] User', type: 'string' },
    { key: 'x', label: '[Variable] x', type: 'string' },
  ]);
});

it('loads each catalog once, and gives its values to every field that uses it', async () => {
  const load = vi.fn(async () => [{ value: 'hn', label: 'Ha Noi' }]);
  const service = serviceOf({ catalogs: [catalog('cities', load)] });
  const elements = of([chosen('from', 'cities'), chosen('to', 'cities', 'radio'), chosen('z', 'unknown')]);
  const values = await loadCatalogValues(service, elements);
  expect(load).toHaveBeenCalledOnce();
  expect([...values!.keys()]).toEqual(['from', 'to']);
  expect(builderQueryFields(elements, [], labels, values!)).toEqual([
    { key: 'from', label: 'from', type: 'values', values: [{ value: 'hn', display: 'Ha Noi' }] },
    { key: 'to', label: 'to', type: 'values', values: [{ value: 'hn', display: 'Ha Noi' }] },
    { key: 'z', label: 'z', type: 'string' },
  ]);
  expect(loadCatalogValues(service, of([chosen('z', 'unknown')]))).toBeNull();
});

it('does not wait for a catalog that never answers, fails or answers with something else', async () => {
  vi.useFakeTimers();
  const service = serviceOf({
    catalogs: [
      catalog('good', async () => [{ value: '1', label: 'One' }]),
      catalog('slow', () => new Promise(() => {})),
      catalog('broken', () => Promise.reject(new Error('offline'))),
      catalog('odd', async () => ({ data: [] }) as never),
      catalog('mixed', async () => [null, { value: '2', label: 'Two' }] as never),
    ],
  });
  const names = ['good', 'slow', 'broken', 'odd', 'mixed'];
  const values = loadCatalogValues(service, of(names.map((name) => chosen(name, name))))!;
  await vi.advanceTimersByTimeAsync(CATALOG_VALUES_TIMEOUT);
  expect([...(await values)]).toEqual([
    ['good', [{ value: '1', display: 'One' }]],
    ['mixed', [{ value: '2', display: 'Two' }]],
  ]);
});
