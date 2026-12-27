import '@testing-library/jest-dom/vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { button, open, schemaOf, type Setup } from '../generic.harness.js';
import { reorderColumns } from '../components/configuration-list.js';
import type { SdGenericProperty, SdGenericSchema } from '../models/index.js';
// The screen comes with an import of its own, which a slow computer would count as time of the first test.
import './generic-configuration.page.js';

const LIST = '/generic/tms/order';
const URL = LIST + '/configuration';
const PROPERTIES: SdGenericProperty[] = [
  { key: 'id', label: 'Id', dataType: 'string', system: true },
  { key: 'code', label: 'Code', dataType: 'string' },
  { key: 'tags', label: 'Tags', dataType: 'string', multiple: true },
  { key: 'amount', label: 'Amount', dataType: 'number' },
  { key: 'status', label: 'Status', dataType: 'enum', enums: [{ value: 'NEW', label: 'New' }] },
  {
    key: 'customer',
    label: 'Customer',
    dataType: 'relation',
    relation: { entity: 'customer', display: '${name}', searchFields: ['name'] },
  },
];

const saved = (view: ReturnType<typeof open>) =>
  view.store.set.mock.lastCall as unknown as [string, SdGenericSchema] | undefined;
const show = async (extra: Partial<SdGenericSchema> = {}, setup: Setup = {}) => {
  const view = open(URL, { schema: schemaOf(extra, PROPERTIES), stored: null, ...setup });
  await screen.findByRole('tab', { name: 'General' }, { timeout: 20_000 });
  return view;
};
const tab = async (name: string) => {
  fireEvent.click(screen.getByRole('tab', { name }));
  return screen.findByRole('tabpanel', { name });
};
const row = (area: HTMLElement, name: string) => within(area).getByRole('group', { name });
const type = (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};
const save = async (view: ReturnType<typeof open>) => {
  fireEvent.click(await button('Save'));
  await waitFor(() => expect(view.visited).toEqual([LIST]));
  return saved(view)![1];
};
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 320)));

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe('the configuration of an entity', () => {
  it('saves its changes and goes back to the list', async () => {
    const view = await show();
    expect(screen.getByRole('heading', { level: 1, name: 'Configure Order' })).toHaveFocus();
    const general = await tab('General');
    type(within(general).getAllByRole('textbox', { name: 'Label' })[0]!, 'Sales order');
    expect(screen.getByRole('heading', { level: 1, name: 'Configure Sales order' })).toBeVisible();
    expect((await save(view)).general.label).toBe('Sales order');
    expect(saved(view)![0]).toBe('order');
    expect(await screen.findByText('Configuration saved.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Sales order' })).toBeVisible();
  });

  it('keeps them in the browser when the backend has no store', async () => {
    const view = open(URL, { schema: schemaOf({}, PROPERTIES) });
    await screen.findByRole('tab', { name: 'General' }, { timeout: 20_000 });
    type(screen.getAllByRole('textbox', { name: 'Label' })[0]!, 'Sales order');
    fireEvent.click(await button('Save'));
    await waitFor(() => expect(view.visited).toEqual([LIST]));
    const stored = localStorage.getItem('sd-generic:configuration:tms.order')!;
    expect(JSON.parse(stored).general.label).toBe('Sales order');
  });

  it('names what is wrong and saves nothing, until it is right', async () => {
    const view = await show({ import: { upsertKey: 'code' } });
    const area = await tab('Import');
    fireEvent.click(within(area).getByRole('checkbox', { name: 'Code' }));
    fireEvent.click(await button('Save'));
    const problem = await screen.findByText(/^import\.upsertKey: /);
    expect(problem).toBeInTheDocument();
    expect(view.store.set).not.toHaveBeenCalled();
    fireEvent.click(within(area).getByRole('checkbox', { name: 'Code' }));
    expect(screen.queryByText(/^import\.upsertKey: /)).toBeNull();
    await pause();
    expect((await save(view)).import?.upsertKey).toBe('code');
  });

  it('starts over for another entity', async () => {
    const view = await show();
    type(screen.getAllByRole('textbox', { name: 'Label' })[0]!, 'Unsaved');
    view.adapter.schema.mockResolvedValue({ ...schemaOf({}, PROPERTIES), entity: 'trip' });
    await view.go('/generic/tms/trip');
    await view.go('/generic/tms/trip/configuration');
    // The user has no permission for the other entity.
    expect(await screen.findByText('Access denied')).toBeVisible();
    await view.go(URL);
    expect(await screen.findByRole('heading', { level: 1, name: 'Configure Order' })).toBeVisible();
  });

  it('keeps a heading when there is no schema', async () => {
    open(URL, { prepare: ({ schema }) => schema.mockRejectedValue(new Error('schema down')) });
    expect(await screen.findByText('schema down', undefined, { timeout: 20_000 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Configure order' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('says what the backend added and removed since the last save', async () => {
    const old = schemaOf({}, [
      ...PROPERTIES.filter(({ key }) => key !== 'amount'),
      { key: 'gone', label: 'Gone', dataType: 'string' },
    ]);
    await show({}, { stored: old });
    expect(screen.getByText('No longer in the backend schema: gone')).toBeInTheDocument();
    expect(screen.getByText('New in the backend schema: amount')).toBeInTheDocument();
  });
});

describe('the tab General', () => {
  it('shows what a property is, and changes what may change', async () => {
    const view = await show();
    const code = row(await tab('General'), 'Code');
    expect(within(code).getByRole('img', { name: 'Text' })).toBeInTheDocument();
    expect(within(code).getByText('code')).toBeInTheDocument();
    type(within(code).getByRole('textbox', { name: 'Label' }), 'Number');
    type(within(code).getByRole('textbox', { name: 'Default value' }), 'SO-');
    fireEvent.click(within(code).getByRole('checkbox', { name: 'Required' }));
    fireEvent.click(within(code).getByRole('checkbox', { name: 'Updatable' }));
    const amount = row(screen.getByRole('tabpanel'), 'Amount');
    type(within(amount).getByRole('textbox', { name: 'Default value' }), '3');
    const id = row(screen.getByRole('tabpanel'), 'Id');
    expect(within(id).queryByRole('checkbox', { name: 'Insertable' })).toBeNull();
    const { properties } = (await save(view)).general;
    expect(properties[1]).toMatchObject({
      key: 'code',
      label: 'Number',
      defaultValue: 'SO-',
      validation: { required: true },
      updatable: false,
    });
    expect(properties[3]).toMatchObject({ key: 'amount', defaultValue: 3 });
  });

  it('forgets a default value that is empty again', async () => {
    const view = await show(
      {},
      {
        schema: schemaOf({}, [{ ...PROPERTIES[1]!, defaultValue: 'SO-' }]),
      },
    );
    const code = row(await tab('General'), 'Code');
    type(within(code).getByRole('textbox', { name: 'Default value' }), '');
    type(within(code).getByRole('textbox', { name: 'Label' }), 'Number');
    expect((await save(view)).general.properties[0]).not.toHaveProperty('defaultValue');
  });

  it('cannot open what the backend closed', async () => {
    await show({}, { schema: schemaOf({}, [{ ...PROPERTIES[1]!, insertable: false }]) });
    const code = row(await tab('General'), 'Code');
    expect(within(code).getByRole('checkbox', { name: 'Insertable' })).toBeDisabled();
    expect(within(code).getByRole('checkbox', { name: 'Updatable' })).toBeEnabled();
  });

  it('changes the options of a choice and the display of a relation', async () => {
    const view = await show();
    const area = await tab('General');
    const option = row(row(area, 'Status'), 'NEW');
    type(within(option).getByRole('textbox', { name: 'Option label' }), 'Just in');
    type(within(option).getByRole('textbox', { name: 'Color' }), 'primary');
    const customer = row(area, 'Customer');
    type(within(customer).getByRole('textbox', { name: 'Display template' }), '#${id}');
    const search = within(customer).getByRole('textbox', { name: 'Search fields' });
    // A comma at the end does not vanish while the user goes on.
    fireEvent.change(search, { target: { value: 'name,' } });
    expect(search).toHaveValue('name,');
    fireEvent.change(search, { target: { value: 'name, phone ,' } });
    expect(search).toHaveValue('name, phone ,');
    const { properties } = (await save(view)).general;
    expect(properties[4]!.enums).toEqual([{ value: 'NEW', label: 'Just in', color: 'primary' }]);
    expect(properties[5]!.relation).toMatchObject({ display: '#${id}', searchFields: ['name', 'phone'] });
  });
});

describe('the tab List', () => {
  const order = (area: HTMLElement) =>
    [...area.querySelectorAll('[data-reorder]')].map((element) => element.getAttribute('data-reorder'));

  it('moves columns with its buttons and says where they are', async () => {
    const view = await show({
      list: { columns: [{ key: 'code' }, { key: 'amount' }, { key: 'tags' }] },
    });
    const area = await tab('List');
    expect(order(area)).toEqual(['code', 'amount', 'tags']);
    expect(within(area).getByRole('button', { name: 'Move Code up' })).toBeDisabled();
    expect(within(area).getByRole('button', { name: 'Move Tags down' })).toBeDisabled();
    fireEvent.click(within(area).getByRole('button', { name: 'Move Code down' }));
    expect(order(area)).toEqual(['amount', 'code', 'tags']);
    expect(within(area).getByRole('status')).toHaveTextContent('Moved Code to position 2.');
    expect((await save(view)).list?.columns?.map(({ key }) => key)).toEqual(['amount', 'code', 'tags']);
  });

  it('leaves a column without a property where it is, among the others', () => {
    const columns = [{ key: 'a' }, { key: 'gone' }, { key: 'b', width: 90 }, { key: 'c' }];
    expect(reorderColumns(columns, ['b', 'c', 'a'])).toEqual([
      { key: 'b', width: 90 },
      { key: 'gone' },
      { key: 'c' },
      { key: 'a' },
    ]);
  });

  it('moves a column with the keyboard on its handle', async () => {
    await show({ list: { columns: [{ key: 'code' }, { key: 'amount' }, { key: 'tags' }] } });
    const area = await tab('List');
    const grip = within(area).getByRole('button', { name: 'Drag to move Code' });
    grip.focus();
    fireEvent.keyDown(grip, { key: ' ' });
    fireEvent.keyDown(grip, { key: 'ArrowDown' });
    fireEvent.keyDown(grip, { key: 'ArrowDown' });
    expect(order(area)).toEqual(['amount', 'tags', 'code']);
    fireEvent.keyDown(grip, { key: 'Escape' });
    expect(order(area)).toEqual(['code', 'amount', 'tags']);
    fireEvent.keyDown(grip, { key: ' ' });
    fireEvent.keyDown(grip, { key: 'ArrowDown' });
    fireEvent.keyDown(grip, { key: ' ' });
    expect(order(area)).toEqual(['amount', 'code', 'tags']);
    expect(within(area).getByRole('status')).toHaveTextContent('Moved Code to position 2.');
  });

  it('adds a column at the end, takes one out, and sets what a column does', async () => {
    const view = await show({ list: { columns: [{ key: 'code' }, { key: 'amount' }] } });
    const area = await tab('List');
    expect(within(row(area, 'Tags')).queryByRole('button')).toBeNull();
    fireEvent.click(within(row(area, 'Tags')).getByRole('checkbox', { name: 'Tags' }));
    fireEvent.click(within(row(area, 'Code')).getByRole('checkbox', { name: 'Code' }));
    const amount = row(area, 'Amount');
    fireEvent.click(within(amount).getByRole('checkbox', { name: 'Show by default' }));
    fireEvent.click(within(amount).getByRole('checkbox', { name: 'Sortable' }));
    fireEvent.click(within(amount).getByRole('checkbox', { name: 'Filterable' }));
    type(within(amount).getByRole('textbox', { name: 'Width' }), '120');
    const list = (await save(view)).list!;
    expect(list.columns).toEqual([
      { key: 'amount', visible: false, sortable: false, filterable: false, width: 120 },
      { key: 'tags' },
    ]);
  });

  it('keeps the size of a page while its field is empty', async () => {
    const view = await show();
    const area = await tab('List');
    const size = within(area).getByRole('textbox', { name: 'Page size' });
    expect(size).toHaveValue('20');
    fireEvent.change(size, { target: { value: '' } });
    expect(size).toHaveValue('');
    fireEvent.blur(size);
    expect(size).toHaveValue('20');
    fireEvent.change(size, { target: { value: '50' } });
    fireEvent.blur(size);
    type(within(area).getByRole('textbox', { name: 'Title' }), 'All orders');
    fireEvent.click(within(area).getByRole('checkbox', { name: 'Allow export' }));
    expect((await save(view)).list).toMatchObject({ pageSize: 50, title: 'All orders', export: true });
  });
});

describe('the tab Form', () => {
  const missing = (area: HTMLElement) =>
    within(area)
      .queryAllByRole('button', { name: /^Add (Id|Code|Tags|Amount|Status|Customer)$/ })
      .map((item) => item.textContent?.trim());
  const detail = {
    form: { pages: [{ id: 'main', elements: [{ id: 'a', key: 'code', type: 'textfield', label: 'Code' }] }] },
  } as unknown as SdGenericSchema['detail'];

  it('places a property that the form does not have yet', async () => {
    const view = await show({ detail });
    const area = await tab('Form');
    expect(missing(area)).toEqual(['Add Id', 'Add Tags', 'Add Amount', 'Add Status', 'Add Customer']);
    fireEvent.click(within(area).getByRole('button', { name: 'Add Amount' }));
    expect(missing(area)).toEqual(['Add Id', 'Add Tags', 'Add Status', 'Add Customer']);
    type(within(area).getAllByRole('textbox', { name: 'Title' })[0]!, 'Order ${code}');
    const next = (await save(view)).detail!;
    expect(next.title).toBe('Order ${code}');
    expect(next.form!.pages[0]!.elements).toMatchObject([
      { key: 'code' },
      { key: 'amount', type: 'number', label: 'Amount' },
    ]);
  });

  it('lets create and update follow the detail, or have a form of their own', async () => {
    const view = await show({ detail });
    const area = await tab('Form');
    fireEvent.click(within(area).getByRole('radio', { name: 'Create' }));
    const same = within(area).getByRole('checkbox', { name: 'Same as detail' });
    expect(same).toBeChecked();
    expect(missing(area)).toEqual([]);
    fireEvent.click(same);
    expect(missing(area)).toEqual(['Add Tags', 'Add Amount', 'Add Status', 'Add Customer']);
    fireEvent.click(within(area).getByRole('button', { name: 'Add Tags' }));
    fireEvent.click(within(area).getByRole('radio', { name: 'Update' }));
    expect(within(area).getByRole('checkbox', { name: 'Same as detail' })).toBeChecked();
    const next = await save(view);
    expect(next.create!.form!.pages[0]!.elements).toHaveLength(2);
    expect(next.detail!.form!.pages[0]!.elements).toHaveLength(1);
    expect(next.update?.form).toBeUndefined();
  });
});

describe('the tab Import', () => {
  it('chooses the columns, the key of existing records and how a relation is found', async () => {
    const view = await show();
    const area = await tab('Import');
    expect(within(area).getByRole('checkbox', { name: 'Tags' })).toBeChecked();
    fireEvent.click(within(area).getByRole('checkbox', { name: 'Tags' }));
    const match = within(row(area, 'Customer')).getByRole('textbox', { name: 'Match field' });
    fireEvent.change(match, { target: { value: 'phone ' } });
    expect(match).toHaveValue('phone ');
    fireEvent.blur(match);
    fireEvent.mouseDown(within(area).getByRole('combobox', { name: /Upsert key/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Code' }));
    const next = (await save(view)).import!;
    expect(next.upsertKey).toBe('code');
    expect(next.columns).toEqual([
      { key: 'code' },
      { key: 'amount' },
      { key: 'status' },
      { key: 'customer', matchField: 'phone' },
    ]);
  });

  it('names a property without a label by its key', async () => {
    await show({}, { schema: schemaOf({}, [{ key: 'ref', label: '', dataType: 'string' }]) });
    const area = await tab('Import');
    expect(within(row(area, 'ref')).getByRole('checkbox', { name: 'ref' })).toBeChecked();
  });
});
