import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SdFormGenericConfig } from '../models/form-generic-config.model.js';
import { build, choose, page, seed, type Built, type Json } from './form-builder.harness.js';

afterEach(() => vi.unstubAllGlobals());

const pause = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 310)));
const dialog = async (name?: string) =>
  within(await screen.findByRole('dialog', name ? { name } : undefined, { timeout: 4000 }));
/** The question over a dialog that is open. Ant Design gives both the same id in tests, so their names are no help. */
const question = async () => {
  await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(2));
  return within(screen.getAllByRole('dialog')[1]!);
};
const gone = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
const box = ({ inspector }: Built, name: string) => inspector().getByRole('group', { name });
const headings = ({ inspector }: Built) =>
  inspector()
    .getAllByRole('heading', { level: 3 })
    .map((each) => each.textContent);

// Texts, colours and switches

it('shows what an element is, and only the tabs that say something about it', () => {
  const { open, inspector } = build(
    page([
      { id: 'a', key: 'a', type: 'textfield', subtype: 'email', label: 'Contact' },
      { id: 'h', type: 'heading', text: 'Welcome' },
      { id: 'g', type: 'group', label: 'Box', elements: [] },
    ]),
  );
  const tabs = () =>
    inspector()
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
  open('a', 'Data');
  expect(inspector().getByRole('heading', { level: 2 })).toHaveTextContent('Contact');
  expect(inspector().getByText('email')).toBeVisible();
  expect(tabs()).toEqual(['General', 'Data', 'Rules', 'Layout']);
  open('h');
  expect(tabs()).toEqual(['General', 'Conditions', 'Layout']);
  // It has no data, so the first tab opens.
  expect(inspector().getByRole('tab', { name: 'General' })).toHaveAttribute('aria-selected', 'true');
  open('g');
  expect(tabs()).toEqual(['General', 'Rules', 'Layout']);
});

it('makes one step of what is typed, and another one after the field is left', () => {
  const { open, type, field, find, undo } = build();
  open('a', 'General');
  type('Display label', 'Contact');
  type('Display label', 'Contact email');
  fireEvent.blur(field('Display label'));
  type('Display label', 'Mail');
  undo();
  expect(find('a')['label']).toBe('Contact email');
  undo();
  expect(find('a')['label']).toBe('Email');
});

it('leaves nothing behind when a switch goes off, and takes a click on the text too', () => {
  const { open, flip, find, inspector } = build();
  open('c', 'General');
  fireEvent.click(inspector().getByText('Required', { selector: '.sd-form-builder__toggle-label' }));
  expect(find('c')['validation']).toEqual({ required: true });
  flip('Required');
  expect(find('c')).not.toHaveProperty('validation');
});

it('shows the colour and the icon of a group on the canvas', () => {
  const { open, inspector, item, find } = build();
  open('g1', 'General');
  const icon = () => item('g1').querySelector('.sd-form-builder__group-icon');
  expect(icon()).toHaveAttribute('data-color', 'primary');
  fireEvent.click(inspector().getByRole('button', { name: 'success' }));
  expect(find('g1')['color']).toBe('success');
  expect(icon()).toHaveAttribute('data-color', 'success');
  const folder = inspector().getByRole('button', { name: 'folder' });
  fireEvent.click(folder);
  expect(find('g1')['icon']).toBe('folder');
  expect(folder).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(folder);
  expect(find('g1')).not.toHaveProperty('icon');
});

it('gives up what another kind of field does not show', async () => {
  const { open, inspector, find } = build(
    page([
      {
        ...{ id: 't', key: 't', type: 'textfield', label: 'T', defaultValue: 'x' },
        validation: { pattern: { value: '[A-Z]+' } },
      },
    ]),
  );
  open('t', 'General');
  await choose(inspector().getByRole('combobox', { name: 'Input type' }), 'Password');
  expect(find('t')).toEqual({ id: 't', key: 't', type: 'textfield', label: 'T', subtype: 'password' });
  fireEvent.click(inspector().getByRole('tab', { name: 'Rules' }));
  expect(inspector().queryByText('Regular expression (advanced)')).toBeNull();
});

it('warns of a password in the schema', () => {
  const { open, inspector, find } = build(
    page([{ id: 'p', key: 'p', type: 'textfield', subtype: 'password', defaultValue: '1234' }]),
  );
  open('p', 'General');
  expect(inspector().getByRole('alert')).toHaveTextContent('stores a default password');
  fireEvent.click(inspector().getByRole('button', { name: 'Remove default value' }));
  expect(find('p')).not.toHaveProperty('defaultValue');
  expect(inspector().queryByRole('alert')).toBeNull();
});

// Static elements and buttons

it('keeps a text that may not be empty as a draft', () => {
  const { open, type, field, find, emitted, undo, item } = build(
    page([{ id: 'h', type: 'heading', text: 'Welcome', level: 2 }]),
  );
  open('h');
  type('Content', 'Hello');
  expect(item('h')).toHaveTextContent('Hello');
  type('Content', '  ');
  expect(field('Content')).toHaveAccessibleDescription(/Text cannot be empty/);
  expect(find('h')['text']).toBe('Hello');
  expect(emitted).toHaveLength(1);
  undo();
  expect(field('Content')).toHaveValue('Welcome');
  expect(field('Content')).not.toHaveAccessibleDescription(/cannot be empty/);
});

it('tells at once what is wrong in a schema from elsewhere', () => {
  const { open, field, emitted } = build(
    page([{ id: 'b', type: 'button', label: 'Go', action: 'custom', name: 'submit' }]),
  );
  open('b');
  expect(field('Action name')).toHaveAccessibleDescription(/reserved names/);
  expect(field('Display label')).not.toHaveAccessibleDescription(/empty/);
  expect(emitted).toEqual([]);
});

it('warns of an address that the form will not use', () => {
  const { open, type, inspector } = build(
    page([
      { id: 'l', type: 'link', text: 'Docs', href: 'https://example.com' },
      { id: 'i', type: 'image', src: '', alt: '' },
    ]),
  );
  open('l');
  expect(inspector().queryByRole('alert')).toBeNull();
  type('Link address', 'javascript:alert(1)');
  expect(inspector().getByRole('alert')).toHaveTextContent('This link is not safe');
  open('i');
  expect(inspector().queryByRole('alert')).toBeNull();
  type('Image URL', 'javascript:alert(1)');
  expect(inspector().getByRole('alert')).toHaveTextContent('This image URL is not safe');
});

it('names a custom button, and refuses the names of the form', async () => {
  const { open, type, field, find, inspector, flip } = build(
    page([{ id: 'b', type: 'button', label: 'Go', action: 'submit' }]),
  );
  open('b');
  expect(inspector().queryByRole('textbox', { name: 'Action name' })).toBeNull();
  await choose(inspector().getByRole('combobox', { name: 'Action' }), /Custom/);
  expect(find('b')).toMatchObject({ action: 'custom', name: 'action' });
  type('Action name', 'reset');
  expect(field('Action name')).toHaveAccessibleDescription(/reserved names/);
  type('Action name', '');
  expect(field('Action name')).toHaveAccessibleDescription(/needs an action name/);
  expect(find('b')['name']).toBe('action');
  type('Action name', 'save-draft');
  expect(find('b')['name']).toBe('save-draft');
  flip('Validate before emitting');
  expect(find('b')['validate']).toBe(true);
});

// The data

it('renames a key after a question that says what follows', async () => {
  const { open, type, field, find, inspector, undo, schema } = build();
  open('a', 'Data');
  const rename = () => inspector().getByRole('button', { name: 'Rename' });
  expect(rename()).toBeDisabled();
  type('Field key', 'contactEmail');
  expect(find('a')['key']).toBe('email');
  fireEvent.click(rename());
  const asked = await dialog();
  const codes = asked.getAllByText(/^(email|contactEmail)$/, { selector: 'code' });
  expect(codes.map((code) => code.textContent)).toEqual(['email', 'contactEmail']);
  expect(asked.getByText(/1 conditions\/settings that use the old key will be updated/)).toBeInTheDocument();
  expect(asked.getByText(/already saved under the old key/)).toBeInTheDocument();
  fireEvent.click(asked.getByRole('button', { name: 'No' }));
  await gone();
  expect(find('a')['key']).toBe('email');
  expect(field('Field key')).toHaveValue('contactEmail');

  fireEvent.keyDown(field('Field key'), { key: 'Enter' });
  fireEvent.keyUp(field('Field key'), { key: 'Enter' });
  fireEvent.click((await dialog()).getByRole('button', { name: 'Yes' }));
  await waitFor(() => expect(find('a')['key']).toBe('contactEmail'));
  expect(find('c')['rules']).toEqual({ visible: { field: 'contactEmail', operator: 'NOT_NULL' } });
  expect(inspector().getByText('Key changed to "contactEmail"; 1 references updated.')).toBeInTheDocument();
  undo();
  expect(schema()).toEqual(seed());
  expect(inspector().queryByText(/Key changed/)).toBeNull();
});

it('refuses a key that is empty, malformed, reserved or in use', () => {
  const { open, type, field, inspector } = build();
  open('a', 'Data');
  for (const [key, error] of [
    ['', /cannot be empty/],
    ['1st', /starting with a letter/],
    ['constructor', /reserved JavaScript/],
    ['budget', /already uses this key/],
    ['userId', /already uses this key/],
  ] as const) {
    type('Field key', key);
    expect(field('Field key'), key).toHaveAccessibleDescription(error);
    expect(inspector().getByRole('button', { name: 'Rename' })).toBeDisabled();
  }
  type('Field key', 'email');
  expect(field('Field key')).not.toHaveAccessibleDescription(/./);
});

it('gives a key to a field without one', () => {
  const { open, inspector, find } = build(page([{ id: 'a', type: 'textfield', subtype: 'email' }]));
  open('a', 'Data');
  fireEvent.click(inspector().getByRole('button', { name: 'Generate key' }));
  expect(find('a')['key']).toMatch(/^email_[a-z0-9]{6}$/);
  expect(inspector().queryByRole('button', { name: 'Generate key' })).toBeNull();
});

it('takes over a template, with its key when the user agrees, as one step', async () => {
  const templates = [
    {
      id: 't-mail',
      label: 'Mail',
      field: { id: 'tpl', type: 'textfield', key: 'contactEmail', label: 'Contact email' },
    },
    { id: 't-day', label: 'Day', field: { id: 'day', type: 'datetime', key: 'day', label: 'Day' } },
  ] as SdFormGenericConfig['templates'];
  const { open, inspector, find, undo, schema } = build(seed(), { templates });
  open('a', 'Data');
  const pick = () => inspector().getByRole('combobox', { name: 'Template data' });
  fireEvent.mouseDown(pick());
  expect(await screen.findAllByRole('option')).toHaveLength(1);
  fireEvent.click(screen.getByRole('option', { name: 'Mail' }));
  fireEvent.click((await dialog()).getByRole('button', { name: 'No' }));
  await gone();
  await waitFor(() => expect(find('a')).toMatchObject({ id: 'a', key: 'email', label: 'Contact email' }));
  expect(find('a')['layout']).toEqual({ span: { desktop: 6 } });
  undo();
  expect(schema()).toEqual(seed());
  await pause();
  await choose(pick(), 'Mail');
  fireEvent.click((await dialog()).getByRole('button', { name: 'Yes' }));
  await waitFor(() => expect(find('a')['key']).toBe('contactEmail'));
  expect(find('c')['rules']).toEqual({ visible: { field: 'contactEmail', operator: 'NOT_NULL' } });
  undo();
  expect(schema()).toEqual(seed());
});

const chooser = (extra: Json = {}) =>
  page([
    {
      ...{ id: 's', key: 's', type: 'select', label: 'S', defaultValue: 'x' },
      options: {
        source: 'static',
        items: [
          { value: 'x', label: 'X', colour: 'red' },
          { value: 'y', label: 'Y' },
          { value: 'z', label: 'Z' },
        ],
      },
      ...extra,
    },
    { id: 'n', key: 'note', type: 'textfield', label: 'Note' },
  ]);
const values = (item: Json) => ((item['options'] as Json)['items'] as Json[]).map(({ value }) => value);

it('edits a fixed list, and keeps what else an option holds', () => {
  const { open, type, find, inspector, undo, field } = build(chooser());
  open('s', 'Data');
  type('Label 1', 'Ex');
  type('Label 1', 'Exx');
  expect((find('s')['options'] as Json)['items']).toContainEqual({ value: 'x', label: 'Exx', colour: 'red' });
  undo();
  type('Value 2', 'x');
  expect(inspector().getByRole('alert')).toHaveTextContent('Duplicate values');
  expect(field('Value 1')).toBeInvalid();
  fireEvent.click(inspector().getByRole('button', { name: 'Remove option: Y' }));
  expect(inspector().queryByRole('alert')).toBeNull();
  fireEvent.click(inspector().getByRole('button', { name: 'Add option' }));
  expect(values(find('s'))).toEqual(['x', 'z', 'option_3']);
});

it('moves an option with the arrows and keeps the focus on it', () => {
  const { open, find, inspector, key, emitted } = build(chooser());
  open('s', 'Data');
  const grip = (index: number) =>
    inspector().getByRole('button', { name: new RegExp(`Reorder option ${index}`) });
  grip(1).focus();
  key(grip(1), 'ArrowDown');
  expect(values(find('s'))).toEqual(['y', 'x', 'z']);
  expect(grip(2)).toHaveFocus();
  key(grip(2), 'ArrowDown');
  key(grip(3), 'ArrowDown');
  expect(values(find('s'))).toEqual(['y', 'z', 'x']);
  expect(emitted).toHaveLength(2);
  key(grip(3), 'ArrowUp');
  expect(grip(2)).toHaveFocus();
});

it('takes the options from a catalog, with its parameters and what it fills in', async () => {
  const catalogs = [
    {
      ...{ id: 'cities', label: 'Cities', load: async () => [] },
      params: [
        { name: 'country', label: 'Country', required: true },
        { name: 'size', label: 'Size' },
      ],
      fields: [{ name: 'zip', label: 'Postal code' }],
    },
  ];
  const built = build(chooser(), { catalogs });
  const { open, inspector, find } = built;
  open('s', 'Data');
  await choose(inspector().getByRole('combobox', { name: 'Data source' }), 'Cities');
  expect(find('s')['options']).toEqual({ source: 'catalog', catalog: 'cities' });
  expect(find('s')).not.toHaveProperty('defaultValue');
  expect(inspector().queryByRole('button', { name: 'Add option' })).toBeNull();

  expect(box(built, 'Catalog parameters')).toHaveTextContent('Not configured');
  fireEvent.click(inspector().getByRole('button', { name: 'Edit: Catalog parameters' }));
  let edit = await dialog();
  // The application declares them, so there is none to add or remove.
  expect(edit.queryByRole('button', { name: 'Add field' })).toBeNull();
  await choose(
    within(edit.getByRole('group', { name: 'Country' })).getByRole('combobox', { name: 'Field' }),
    'Note',
  );
  fireEvent.click(edit.getByRole('button', { name: 'Confirm' }));
  await gone();
  expect(find('s')['options']).toEqual({
    source: 'catalog',
    catalog: 'cities',
    params: [{ name: 'country', value: { field: 'note' } }],
  });
  expect(box(built, 'Catalog parameters')).toHaveTextContent('Country = Note');

  fireEvent.click(inspector().getByRole('button', { name: 'Edit: Fill other fields on select' }));
  edit = await dialog();
  fireEvent.click(edit.getByRole('button', { name: 'Add field' }));
  await choose(edit.getByRole('combobox', { name: 'Target field' }), 'Note');
  await choose(edit.getByRole('combobox', { name: 'Target value' }), 'Postal code');
  fireEvent.click(edit.getByRole('button', { name: 'Confirm' }));
  await gone();
  expect((find('s')['options'] as Json)['fill']).toEqual([{ field: 'note', from: 'zip' }]);
  await choose(inspector().getByRole('combobox', { name: 'Data source' }), 'Manual list');
  expect(find('s')['options']).toEqual({ source: 'static', items: [] });
}, 15_000);

it('keeps the type of a constant that does not change', async () => {
  const params = [
    { name: 'limit', value: { value: 5 } },
    { name: 'user', value: { variable: 'userId' } },
  ];
  const built = build(
    page([{ id: 'u', key: 'u', type: 'upload', label: 'Files', params }], {
      variables: [{ key: 'userId', label: 'User' }],
    }),
  );
  const { open, inspector, find, emitted } = built;
  open('u', 'Data');
  expect(box(built, 'Assign parameter')).toHaveTextContent('limit = 5');
  fireEvent.click(inspector().getByRole('button', { name: 'Edit: Assign parameter' }));
  const edit = await dialog();
  fireEvent.click(edit.getByRole('button', { name: 'Delete: user' }));
  fireEvent.click(edit.getByRole('button', { name: 'Confirm' }));
  await gone();
  expect(find('u')['params']).toEqual([{ name: 'limit', value: { value: 5 } }]);
  expect(emitted).toHaveLength(1);
});

it('names a catalog that is not registered here', () => {
  const built = build(chooser({ options: { source: 'catalog', catalog: 'elsewhere' } }));
  built.open('s', 'Data');
  expect(built.inspector().getByText('Catalog "elsewhere" is not registered by the portal.')).toBeVisible();
  expect(built.emitted).toEqual([]);
});

it('keeps content of another application, so that it can be cleared', async () => {
  const { open, inspector, find } = build(page([{ id: 'h', type: 'html', definition: 'elsewhere' }]), {
    htmlDefinitions: async () => [
      {
        ...{ id: 'terms', label: 'Terms', type: 'static' as const, content: 'Dear ${name}' },
        variables: [{ key: 'name', label: 'Name', value: 'customer' }],
      },
    ],
  });
  open('h', 'Data');
  const select = await waitFor(() => inspector().getByRole('combobox', { name: 'Template data' }));
  await choose(select, 'Terms');
  expect(find('h')).toEqual({ id: 'h', type: 'html', definition: 'terms' });
  fireEvent.change(await waitFor(() => inspector().getByRole('textbox', { name: 'Name' })), {
    target: { value: 'Lan' },
  });
  expect(find('h')['variables']).toEqual({ name: 'Lan' });
  fireEvent.click(inspector().getByRole('button', { name: /clear/i }));
  expect(find('h')).toEqual({ id: 'h', type: 'html', content: '' });
});

// The rules

it('puts the state before the conditions, and offers those that can be true', () => {
  const built = build(
    page([
      { id: 'a', key: 'a', type: 'textfield', label: 'A' },
      { id: 'k', key: 'k', type: 'checkbox', label: 'K' },
      { id: 'b', type: 'button', label: 'Go', action: 'submit' },
      { id: 'g', type: 'group', label: 'G', elements: [] },
    ]),
  );
  const { open, flip, inspector } = built;
  const conditions = () =>
    within(box(built, 'Conditions'))
      .getAllByRole('group')
      .map((each) => each.firstChild!.textContent);
  open('a', 'Rules');
  expect(headings(built)).toEqual(['State', 'Conditions']);
  expect(conditions()).toEqual(['Visible when', 'Hidden when', 'Disabled when', 'Required when']);
  flip('Disabled');
  expect(conditions()).toEqual(['Visible when', 'Hidden when', 'Required when']);
  open('k');
  expect(conditions()).toEqual(['Visible when', 'Hidden when', 'Disabled when']);
  open('b');
  expect(conditions()).toEqual(['Visible when', 'Hidden when', 'Disabled when']);
  expect(inspector().getByRole('switch', { name: 'Show in view mode' })).toBeVisible();
  open('g');
  expect(conditions()).toEqual(['Visible when', 'Hidden when']);
});

it('says that an expression does not compile', () => {
  const { open, inspector, find } = build();
  open('a', 'Rules');
  fireEvent.click(inspector().getByText('Regular expression (advanced)'));
  const pattern = () => inspector().getByRole<HTMLInputElement>('textbox', { name: 'Pattern', hidden: true });
  fireEvent.change(pattern(), { target: { value: '[A-Z' } });
  expect(pattern()).toHaveAccessibleDescription(/Invalid regular expression/);
  fireEvent.change(pattern(), { target: { value: '[A-Z]+' } });
  expect(pattern()).not.toHaveAccessibleDescription(/Invalid/);
  expect(find('a')['validation']).toEqual({ required: true, pattern: { value: '[A-Z]+' } });
});

it('shows a date of the schema as the day it is, and can remove it', async () => {
  const { open, inspector, find } = build(
    page([{ id: 'd', key: 'd', type: 'datetime', label: 'D', validation: { max: '2024-01-01' } }]),
  );
  open('d', 'Rules');
  const max = () => inspector().getByRole('combobox', { name: 'Maximum' });
  expect(max().closest('.ant-select')).toHaveTextContent('01/01/2024');
  await choose(max(), 'Today');
  expect(find('d')['validation']).toEqual({ max: 'today' });
  await choose(max(), 'None');
  expect(find('d')).not.toHaveProperty('validation');
});

it('keeps a comma at the end while extensions are typed', () => {
  const { open, type, field, find } = build(page([{ id: 'u', key: 'u', type: 'upload', label: 'Files' }]));
  open('u', 'Rules');
  type(/Format/, 'png,');
  expect(field(/Format/)).toHaveValue('png,');
  expect(find('u')['extensions']).toEqual(['png']);
  type(/Format/, 'png,jpg');
  expect(find('u')['extensions']).toEqual(['png', 'jpg']);
});

it('shows a condition in words, and edits it in a dialog', async () => {
  const built = build();
  const { open, inspector, find } = built;
  open('c', 'Rules');
  expect(box(built, 'Visible when')).toHaveTextContent(/^Visible whenEmail/);
  expect(box(built, 'Hidden when')).toHaveTextContent('No condition');
  fireEvent.click(inspector().getByRole('button', { name: 'Edit condition: Visible when' }));
  const edit = await dialog('Set expression');
  fireEvent.click(edit.getByRole('button', { name: /remove|delete/i }));
  expect(find('c')['rules']).toBeDefined();
  fireEvent.click(edit.getByRole('button', { name: 'Confirm' }));
  await gone();
  expect(find('c')).not.toHaveProperty('rules');
  expect(box(built, 'Visible when')).toHaveTextContent('No condition');
});

it('waits for the values of a catalog before a condition can change', async () => {
  let answer!: (items: { value: string; label: string }[]) => void;
  const load = vi.fn(() => new Promise<{ value: string; label: string }[]>((resolve) => (answer = resolve)));
  const { open, inspector } = build(
    page([
      {
        id: 's',
        key: 'city',
        type: 'select',
        label: 'City',
        options: { source: 'catalog', catalog: 'cities' },
      },
      {
        ...{ id: 'n', key: 'n', type: 'textfield', label: 'N' },
        rules: { visible: { field: 'city', operator: 'EQUAL', data: 'hn' } },
      },
    ]),
    { catalogs: [{ id: 'cities', label: 'Cities', load }] },
  );
  open('n', 'Rules');
  fireEvent.click(inspector().getByRole('button', { name: 'Edit condition: Visible when' }));
  const edit = await dialog();
  expect(edit.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  await act(async () => answer([{ value: 'hn', label: 'Ha Noi' }]));
  expect(edit.getByRole('button', { name: 'Confirm' })).toBeEnabled();
  expect(await edit.findByText('Ha Noi')).toBeInTheDocument();
  expect(load).toHaveBeenCalledOnce();
});

// The layout

it('moves an element with the panel', async () => {
  const { open, inspector, ids } = build();
  open('c', 'Layout');
  expect(inspector().getByRole('button', { name: 'Move down' })).toBeDisabled();
  fireEvent.click(inspector().getByRole('button', { name: 'Move up' }));
  expect(ids()).toEqual(['c', 'g1']);
  await choose(inspector().getByRole('combobox', { name: 'Group' }), 'Personal');
  expect(ids('g1')).toEqual(['a', 'b', 'c']);
  await choose(inspector().getByRole('combobox', { name: 'Group' }), 'No group');
  expect(ids()).toContain('c');
  open('g1', 'Layout');
  fireEvent.click(inspector().getByRole('button', { name: /Ungroup/ }));
  expect(ids()).toEqual(expect.arrayContaining(['a', 'b', 'c']));
});

// The dialogs of the form

const manage = ({ inspector }: Built, name: string) =>
  fireEvent.click(within(inspector().getByRole('group', { name })).getByRole('button', { name: 'Manage' }));

it('renames a variable with its references, and asks before one goes that is used', async () => {
  const schema = seed();
  const budget = (schema.pages[0]!.elements[0] as unknown as { elements: Json[] }).elements[1]!;
  budget['rules'] = { disabled: { field: 'userId', operator: 'NULL' } };
  const built = build(schema);
  const { find } = built;
  manage(built, 'Variables');
  let edit = await dialog('Configure variables');
  const key = () => edit.getByRole<HTMLInputElement>('textbox', { name: 'Field key' });
  fireEvent.change(key(), { target: { value: 'email' } });
  expect(key()).toHaveAccessibleDescription('This key is already used by a field');
  expect(edit.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  fireEvent.change(key(), { target: { value: 'accountId' } });
  fireEvent.click(edit.getByRole('button', { name: 'Confirm' }));
  await gone();
  expect(built.schema().variables).toEqual([{ key: 'accountId', label: 'User' }]);
  expect(find('b')['rules']).toEqual({ disabled: { field: 'accountId', operator: 'NULL' } });

  await pause();
  manage(built, 'Variables');
  edit = await dialog('Configure variables');
  fireEvent.click(edit.getByRole('button', { name: 'Delete: User' }));
  expect(edit.getByText(/No variables yet/)).toBeInTheDocument();
  fireEvent.click(edit.getByRole('button', { name: 'Confirm' }));
  const asked = await question();
  expect(asked.getByText(/"User" is used by 1 other/)).toBeInTheDocument();
  fireEvent.click(asked.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
  expect(built.schema().variables).toHaveLength(1);
  await pause();
  fireEvent.click(edit.getByRole('button', { name: 'Confirm' }));
  fireEvent.click((await question()).getByRole('button', { name: 'Delete' }));
  await gone();
  expect(built.schema().variables).toBeUndefined();
}, 15_000);

it('does not save a check that would stop the form without a word', async () => {
  const validations = [
    { type: 'filter', filter: { field: 'email', operator: 'NULL' }, alert: 'error', extra: 'kept' },
  ];
  const built = build({ ...seed(), validations } as never, {
    validators: [{ id: 'credit', label: 'Credit limit', validate: () => null }],
  });
  manage(built, 'Form validations');
  const edit = await dialog();
  const save = () => fireEvent.click(edit.getByRole('button', { name: 'Save' }));
  const message = edit.getByRole('textbox', { name: 'Display message' });
  expect(message).not.toHaveAccessibleDescription(/empty/);
  save();
  expect(message).toHaveAccessibleDescription(/Text cannot be empty/);
  expect(built.emitted).toEqual([]);
  fireEvent.change(message, { target: { value: 'Email is required' } });
  fireEvent.click(edit.getByRole('button', { name: 'Add validation' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Available methods' }));
  await choose(edit.getByRole('combobox', { name: 'Available methods' }), 'Credit limit');
  await pause();
  // One without its condition goes.
  fireEvent.click(edit.getByRole('button', { name: 'Add validation' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Expression' }));
  await pause();
  save();
  await gone();
  expect(built.schema().validations).toEqual([
    { ...validations[0], message: 'Email is required' },
    { type: 'function', alert: 'error', validator: 'credit' },
  ]);
}, 15_000);

it('lists the keys', async () => {
  const { inspector } = build();
  fireEvent.click(inspector().getByRole('button', { name: 'Keyboard shortcuts' }));
  const { getAllByRole } = await dialog('Keyboard shortcuts');
  expect(getAllByRole('listitem').map((each) => each.textContent)).toContain('Ctrl + Z Undo');
});
