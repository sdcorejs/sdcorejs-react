import { expect, it, vi } from 'vitest';
import type {
  SdFormGenericCatalogContext,
  SdFormGenericCatalogItem,
  SdFormGenericHtmlDefinition,
} from '../models/form-generic-config.model.js';
import type { SdFormGenericField } from '../models/form-generic-field.model.js';
import type { SdFormGenericSchema } from '../models/form-generic-schema.model.js';
import { FormRenderCatalog } from '../render/form-render-catalog.js';
import { sdHyperlink } from '../rules/form-generic-hyperlink.js';
import { FormGenericService } from './form-generic.service.js';
import { createFormRenderService } from './form-render.service.js';

const context: SdFormGenericCatalogContext = {
  field: { id: 'f', key: 'district', type: 'select', label: 'District' } as SdFormGenericField,
  value: { city: '79' },
  variables: {},
};

it('has nothing without a configuration', async () => {
  const service = new FormGenericService({});
  expect([service.catalogs, service.templates, service.validators]).toEqual([[], [], []]);
  expect(service.catalog('cities')).toBeUndefined();
  expect(service.catalog(null)).toBeUndefined();
  expect(await service.htmlDefinitions()).toEqual([]);
  expect(await service.htmlContent('missing')).toBe('');
});

it('asks for the html definitions once, and again after a failure', async () => {
  const definitions: SdFormGenericHtmlDefinition[] = [
    { type: 'static', id: 'intro', label: 'Intro', content: 'Hi' },
  ];
  for (const load of [vi.fn(() => definitions), vi.fn(async () => definitions)]) {
    const service = new FormGenericService({ htmlDefinitions: load });
    expect(await service.htmlDefinition('intro')).toBe(definitions[0]);
    expect(await service.htmlDefinitions()).toEqual(definitions);
    expect(load).toHaveBeenCalledTimes(1);
  }
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const broken = vi.fn(async () => definitions).mockRejectedValueOnce(new Error('offline'));
  const service = new FormGenericService({ htmlDefinitions: broken });
  expect(await service.htmlDefinitions()).toEqual([]);
  expect(await service.htmlDefinitions()).toEqual(definitions);
  expect(log).toHaveBeenCalledTimes(1);
});

it('gives the content of an html definition, and nothing when its request fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const content = vi.fn(async (params: Record<string, unknown>) => `<p>${String(params['id'])}</p>`);
  const service = new FormGenericService({
    htmlDefinitions: [
      { type: 'static', id: 'static', label: 'Static', content: '<b>x</b>' },
      { type: 'query', id: 'query', label: 'Query', params: [{ name: 'id', label: 'Id' }], content },
      {
        type: 'query',
        id: 'broken',
        label: 'Broken',
        params: [],
        content: () => Promise.reject(new Error('boom')),
      },
    ],
  });
  expect(await service.htmlContent('static')).toBe('<b>x</b>');
  expect(await service.htmlContent('query', { id: 7 })).toBe('<p>7</p>');
  expect(await service.htmlContent('broken')).toBe('');
});

it('loads a catalog once for the same parameters in one form, and again after a failure', async () => {
  const load = vi.fn<(params: Record<string, unknown>) => Promise<SdFormGenericCatalogItem[]>>(
    async (params) => [{ value: String(params['id']), label: 'A' }],
  );
  const search = vi.fn(async () => [{ value: 's', label: 'Found' }]);
  const labels = vi.fn(async () => [{ value: '1', label: 'One' }]);
  const source = new FormGenericService({
    catalogs: [
      { id: 'plain', label: 'Plain', load },
      { id: 'full', label: 'Full', load, search, labels },
    ],
  });
  const catalog = new FormRenderCatalog(source);
  expect(await catalog.load('plain', { id: 1 }, context)).toEqual([{ value: '1', label: 'A' }]);
  await catalog.load('plain', { id: 1 }, context);
  expect(load.mock.calls).toEqual([[{ id: 1 }, context]]);
  await catalog.load('plain', { id: 2 }, context);
  await new FormRenderCatalog(source).load('plain', { id: 1 }, context);
  expect(load).toHaveBeenCalledTimes(3);
  load.mockRejectedValueOnce(new Error('offline'));
  await expect(catalog.load('plain', { id: 3 }, context)).rejects.toThrow('offline');
  expect(await catalog.load('plain', { id: 3 }, context)).toHaveLength(1);

  expect(await catalog.search('full', 'q', { id: 1 }, context)).toEqual([{ value: 's', label: 'Found' }]);
  expect(search).toHaveBeenCalledWith('q', { id: 1 }, context);
  expect(await catalog.labels('full', ['1'], {}, context)).toEqual({ 1: 'One' });
  expect(await catalog.labels('plain', ['1'], { id: 1 }, context)).toEqual({ 1: 'A' });
});

const schema = {
  pages: [
    {
      id: 'p',
      elements: [
        { id: 's', type: 'heading', text: 'Title' },
        { id: 'f1', key: 'name', type: 'textfield', label: 'Name' },
        { id: 'f2', key: 'secret', type: 'textfield', subtype: 'password', label: 'Password' },
        {
          id: 'f3',
          key: 'status',
          type: 'radio',
          label: 'Status',
          options: { source: 'static', items: [{ value: 'a', label: 'Active' }] },
        },
        {
          id: 'f4',
          key: 'city',
          type: 'select',
          label: 'City',
          options: { source: 'catalog', catalog: 'cities' },
        },
        {
          id: 'f5',
          key: 'district',
          type: 'select',
          label: 'District',
          options: {
            source: 'catalog',
            catalog: 'districts',
            params: [{ name: 'cityId', value: { field: 'city' } }],
          },
        },
        {
          id: 'g',
          type: 'group',
          label: 'G',
          elements: [
            { id: 'f6', key: 'price', type: 'number', subtype: 'currency', label: 'Price' },
            { id: 'b', type: 'button', label: 'Send', action: 'submit' },
          ],
        },
        { id: 'f7', key: 'files', type: 'upload', label: 'Files' },
        { id: 'h', type: 'html', content: '<b>x</b>' },
      ],
    },
  ],
} as unknown as SdFormGenericSchema;

it('gives the text of every field of every entity, and asks each catalog once', async () => {
  const cities = vi.fn(async () => [
    { value: '79', label: 'Ho Chi Minh' },
    { value: '1', label: 'Ha Noi' },
  ]);
  const labels = vi.fn(async () => [{ value: '760', label: 'District 1' }]);
  const source = new FormGenericService({
    catalogs: [
      { id: 'cities', label: 'Cities', load: cities },
      { id: 'districts', label: 'Districts', load: async () => [], labels },
    ],
  });
  const lan = {
    name: 'Lan',
    secret: 'x',
    status: 'a',
    city: '79',
    district: '760',
    price: 1500000,
    files: [{}],
  };
  const [first, second, third] = await createFormRenderService(source).viewEntities(schema, [
    lan,
    lan,
    { city: '1' },
  ]);
  expect(first).toEqual({
    name: 'Lan',
    secret: '••••••••',
    status: 'Active',
    city: 'Ho Chi Minh',
    district: 'District 1',
    price: '1,500,000 VND',
  });
  expect(second).toEqual(first);
  expect([third?.['city'], third?.['name']]).toEqual(['Ha Noi', '--']);
  expect(cities).toHaveBeenCalledTimes(1);
  expect(labels.mock.calls).toEqual([[['760'], { cityId: '79' }]]);
  const [vietnamese] = await createFormRenderService(source, '1.234.567,89').viewEntities(schema, [lan]);
  expect(vietnamese?.['price']).toBe('1.500.000 VND');
});

it('puts encoded values in a link', () => {
  expect(
    sdHyperlink('/users/${id}?q=${q}&c=${org.code}', { id: 'a/b', q: 'x&y', org: { code: 'A 1' } }),
  ).toBe('/users/a%2Fb?q=x%26y&c=A%201');
  expect(sdHyperlink('/p/${v}/${missing}', { v: "$&$'" })).toBe("/p/%24%26%24'/");
  expect(sdHyperlink('${url}', { url: 'https://evil.example/x' })).toBe('https%3A%2F%2Fevil.example%2Fx');
  expect(sdHyperlink('/p/${v}', { v: 'a\uD800' })).toBe('/p/a%EF%BF%BD');
  expect(sdHyperlink(undefined, {})).toBe('');
});
