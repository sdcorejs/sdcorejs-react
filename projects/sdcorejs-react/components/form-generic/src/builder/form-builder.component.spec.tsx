import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { sdValidateSchema } from '../models/form-generic-schema.js';
import type { SdFormGenericSchema } from '../models/form-generic-schema.model.js';
import { build, choose, deepFreeze, page, seed, type Built, type Json } from './form-builder.harness.js';

afterEach(() => vi.unstubAllGlobals());

const button = (name: string | RegExp) => screen.getByRole('button', { name });
/** `SdButton` ignores a second click that comes too soon. */
const pause = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 310)));
const dialog = async (name?: string) =>
  within(await screen.findByRole('dialog', name ? { name } : undefined));
const answer = async (name: string) => fireEvent.click((await dialog()).getByRole('button', { name }));
async function menu(trigger: string | RegExp, entry: string | RegExp) {
  fireEvent.click(button(trigger));
  return screen.findByRole('menuitem', { name: entry });
}
const twoPages = (rest: Json = {}) =>
  ({
    pages: [
      { id: 'p1', label: 'First', elements: [{ id: 'a', key: 'a', type: 'textfield', label: 'A' }] },
      { id: 'p2', label: 'Second', elements: [{ id: 'b', key: 'b', type: 'textfield', label: 'B' }] },
    ],
    navigation: { type: 'tabs' },
    ...rest,
  }) as unknown as SdFormGenericSchema;

it('gives back the schema that it got, with all it does not know', () => {
  const { schema, emitted, rows } = build();
  expect(schema()).toEqual(seed());
  expect(rows()).toEqual([['g1'], ['c']]);
  expect(emitted).toEqual([]);
});

it('never changes the schema of the owner, and gives it copies', () => {
  const input = deepFreeze(seed());
  const { add, emitted, schema, find } = build(input);
  add('text');
  expect(emitted).toHaveLength(1);
  expect(emitted[0]!.pages[0]!.elements[2]).toMatchObject({
    type: 'textfield',
    subtype: 'text',
    label: 'Text',
    layout: { span: { desktop: 12 } },
  });
  (emitted[0]!.pages[0]!.elements[0] as { label: string }).label = 'changed by the owner';
  expect(find('g1')['label']).toBe('Personal');
  (schema().pages[0]!.elements[0] as { label: string }).label = 'changed again';
  expect(find('g1')['label']).toBe('Personal');
  expect(input).toEqual(seed());
});

it('adds what is clicked: after the selection, into a selected group, or at the end', () => {
  const { add, open, ids, emitted, selected, region } = build();
  const target = () => region('Components and structure').getByText(/^(Add|Click to add)/);
  expect(target()).toHaveTextContent('Click to add at the end of the form');
  open('g1');
  expect(target()).toHaveTextContent('Add into group: Personal');
  add('email');
  expect(ids('g1')).toHaveLength(3);
  expect(target()).toHaveTextContent('Add after: Email');
  fireEvent.click(button('Clear selection to add at the end'));
  add('integer');
  add('group');
  expect(ids()).toHaveLength(4);
  expect(selected()).toEqual(['Group']);
  const all = JSON.stringify(emitted.at(-1));
  expect(sdValidateSchema(emitted.at(-1)!)).toEqual([]);
  const keys = [...all.matchAll(/"key":"([^"]+)"/g)].map(([, key]) => key!);
  expect(new Set(keys).size).toBe(keys.length);
  expect(keys.filter((key) => /^email_[a-z0-9]{6}$/.test(key))).toHaveLength(1);
  expect(emitted).toHaveLength(3);
});

it('finds components by their name, and folds a kind of them', () => {
  const { region, container } = build();
  const left = region('Components and structure');
  const entries = () => container.querySelectorAll('[data-palette-id]').length;
  const before = entries();
  const basic = left.getByRole('button', { name: 'Basic' });
  fireEvent.click(basic);
  expect(basic).toHaveAttribute('aria-expanded', 'false');
  expect(entries()).toBeLessThan(before);
  const search = left.getByRole('textbox', { name: 'Search components…' });
  fireEvent.change(search, { target: { value: 'mail' } });
  expect([...container.querySelectorAll('[data-palette-id]')].map((each) => each.textContent)).toEqual([
    'Email',
  ]);
  fireEvent.change(search, { target: { value: 'zzz' } });
  expect(left.getByText('No matching components')).toBeVisible();
  fireEvent.keyDown(search, { key: 'Escape' });
  expect(search).toHaveValue('');
});

it('keeps its history when the owner gives the schema back, and starts again with another form', async () => {
  const { add, own, emitted, ids, selected } = build();
  add('email');
  const undo = button('Undo (Ctrl+Z)');
  await own(JSON.parse(JSON.stringify(emitted[0])));
  expect(undo).toBeEnabled();
  expect(selected()).toHaveLength(1);
  await own(page([]));
  expect(undo).toBeDisabled();
  expect(selected()).toEqual([]);
  expect(ids()).toEqual([]);
  expect(emitted).toHaveLength(1);
  // The very object that came out of here before is another form by now.
  await own(emitted[0]);
  expect(ids()).toHaveLength(3);
  await own(undefined);
  expect(screen.getByText('This form has no fields yet')).toBeVisible();
});

it('goes back and forth with the keys and the buttons, and leaves the keys to a text field', async () => {
  const { add, key, card, ids, schema, emitted } = build();
  add('integer');
  key(card('g1'), 'z', { ctrlKey: true });
  expect(schema()).toEqual(seed());
  key(card('g1'), 'y', { ctrlKey: true });
  expect(ids()).toHaveLength(3);
  key(card('g1'), 'z', { metaKey: true });
  key(card('g1'), 'Z', { metaKey: true, shiftKey: true });
  expect(ids()).toHaveLength(3);
  key(screen.getByRole('textbox', { name: 'Search components…' }), 'z', { ctrlKey: true });
  expect(ids()).toHaveLength(3);
  fireEvent.click(button('Undo (Ctrl+Z)'));
  expect(schema()).toEqual(seed());
  expect(button('Undo (Ctrl+Z)')).toBeDisabled();
  fireEvent.click(button('Redo (Ctrl+Y)'));
  expect(ids()).toHaveLength(3);
  expect(emitted).toHaveLength(7);
});

it('works with the keyboard on a card', async () => {
  const { key, card, ids, selected, emitted } = build();
  key(card('c'), 'Enter');
  expect(selected()).toEqual(['Note, Long text']);
  key(card('c'), 'Escape');
  expect(selected()).toEqual([]);
  key(card('c'), 'ArrowUp', { altKey: true });
  expect(ids()).toEqual(['c', 'g1']);
  await waitFor(() => expect(card('c')).toHaveFocus());
  key(card('c'), 'd', { ctrlKey: true });
  expect(ids()).toHaveLength(3);
  const copy = ids()[1] as string;
  await waitFor(() => expect(card(copy)).toHaveFocus());
  key(card(copy), 'Delete');
  expect(ids()).toEqual(['c', 'g1']);
  await waitFor(() => expect(card('g1')).toHaveFocus());
  expect(emitted).toHaveLength(3);
});

it('offers to take back a removal, until something else changes', async () => {
  const { open, inspector, find, schema, selected, add, ids } = build();
  open('c');
  fireEvent.click(inspector().getByRole('button', { name: 'Delete' }));
  expect(find('c')).toBeUndefined();
  const toast = await screen.findByText('Deleted Note', { selector: ':not([aria-live] *, [aria-live])' });
  expect(toast).toBeInTheDocument();
  fireEvent.click(button('Undo'));
  expect(schema()).toEqual(seed());
  expect(selected()).toEqual(['Note, Long text']);
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull());

  await pause();
  fireEvent.click(inspector().getByRole('button', { name: 'Delete' }));
  const late = await screen.findByRole('button', { name: 'Undo' });
  add('text');
  await waitFor(() => expect(late).not.toBeInTheDocument());
  fireEvent.click(late);
  expect(find('c')).toBeUndefined();
  expect(ids()).toHaveLength(2);
});

it('takes the offer away with another page', async () => {
  const { key, card, openPage, schema } = build(twoPages());
  key(card('a'), 'Delete');
  const undo = await screen.findByRole('button', { name: 'Undo' });
  openPage('Second');
  await waitFor(() => expect(undo).not.toBeInTheDocument());
  expect(schema().pages[0]!.elements).toEqual([]);
  // The button of the toolbar still takes it back, and the page stays.
  fireEvent.click(button('Undo (Ctrl+Z)'));
  expect(schema().pages[0]!.elements).toHaveLength(1);
  expect(button('Second')).toHaveAttribute('aria-pressed', 'true');
});

it('asks before a group with fields goes, or a field that others use', async () => {
  const { key, card, find } = build(
    page([
      { id: 'g', type: 'group', label: '<img src=x>', elements: [{ id: 'a', key: 'a', type: 'textfield' }] },
      { id: 'b', key: 'b', type: 'textfield', label: 'B' },
      { id: 'c', key: 'c', type: 'textfield', rules: { visible: { field: 'b', operator: 'NULL' } } },
    ]),
  );
  key(card('g'), 'Delete');
  // The name is text, also when it looks like HTML.
  expect((await dialog()).getByText(/Delete the group "<img src=x>" and its 1 fields/)).toBeInTheDocument();
  await answer('Cancel');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(find('g')).toBeDefined();
  key(card('b'), 'Delete');
  expect((await dialog()).getByText(/"B" is used by 1 other/)).toBeInTheDocument();
  await answer('Delete');
  await waitFor(() => expect(find('b')).toBeUndefined());
  key(card('g'), 'Delete');
  await answer('Delete');
  await waitFor(() => expect(find('a')).toBeUndefined());
});

it('keeps an element of an unknown kind as it is', () => {
  const chart = { id: 'h', type: 'chart', label: 'Title', text: 'Hello', layout: { span: { desktop: 6 } } };
  const { open, item, inspector, key, card, type, emitted, ids } = build(
    page([chart, { id: 'x', key: 'x', type: 'textfield', label: 'X' }]),
  );
  expect(item('h')).toHaveAttribute('data-unknown', 'true');
  expect(item('h').querySelector('.sd-form-builder__resize')).toBeNull();
  open('h');
  expect(inspector().queryByRole('tab')).toBeNull();
  expect(inspector().getByText(/newer schema version/)).toBeVisible();
  expect(within(item('h')).queryByRole('button', { name: /Duplicate/ })).toBeNull();
  key(card('h'), 'd', { ctrlKey: true });
  expect(ids()).toEqual(['h', 'x']);
  expect(emitted).toEqual([]);
  open('x');
  expect(within(item('x')).getByRole('button', { name: 'Duplicate: X' })).toBeVisible();
  type('Display label', 'X2');
  expect(emitted[0]!.pages[0]!.elements[0]).toEqual(chart);
});

it('moves an element with its menu', async () => {
  const { open, item, ids } = build();
  open('c');
  const more = 'More actions: Note';
  expect(await menu(more, 'Move down')).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Personal' }));
  expect(ids('g1')).toEqual(['a', 'b', 'c']);
  await pause();
  fireEvent.click(await menu(more, 'Move out of group'));
  expect(ids()).toEqual(['g1', 'c']);
  expect(within(item('c')).getAllByRole('button').length).toBeGreaterThan(3);
  await pause();
  fireEvent.click(await menu('More actions: Personal', /Ungroup/));
  expect(ids()).toEqual(['a', 'b', 'c']);
});

it('packs the rows as the form will, on every device', () => {
  const span = (id: string, layout: Json) => ({ id, key: id, type: 'textfield', label: id, layout });
  const { rows, device, mode, container, emitted, open, flip, find, item } = build(
    page([
      span('a', { span: { desktop: 6, tablet: 4, mobile: 6 } }),
      span('b', { span: { desktop: 6, mobile: 6 } }),
      span('c', { span: { desktop: 2 } }),
      span('d', { span: { desktop: 4 } }),
    ]),
  );
  open('d', 'Layout');
  flip('Start a new row');
  expect(find('d')['layout']).toEqual({ span: { desktop: 4 }, newRow: true });
  expect(item('d').querySelector('.sd-form-builder__new-row')).not.toBeNull();
  const preview = () => {
    const found: string[][] = [];
    for (const cell of container.querySelectorAll<HTMLElement>('.sd-form-render__grid > [data-element-id]'))
      (found[Number(cell.style.gridRow) - 1] ??= []).push(cell.dataset['elementId']!);
    return found;
  };
  const expected = {
    Desktop: [['a', 'b'], ['c'], ['d']],
    Tablet: [['a', 'b', 'c'], ['d']],
    Mobile: [['a', 'b'], ['c'], ['d']],
  } as const;
  const error = vi.spyOn(console, 'error');
  for (const name of ['Desktop', 'Tablet', 'Mobile'] as const) {
    device(name);
    expect(rows(), name).toEqual(expected[name]);
  }
  mode('Preview');
  for (const name of ['Desktop', 'Tablet', 'Mobile'] as const) {
    device(name);
    expect(preview(), name).toEqual(expected[name]);
  }
  expect(error).not.toHaveBeenCalled();
  expect(emitted).toHaveLength(1);
});

it('says where a width comes from, and gives it back', async () => {
  const { open, device, item, inspector, find, emitted } = build();
  const width = (name: string) => inspector().getByRole('combobox', { name: `Width (${name})` });
  const reset = () => inspector().getByRole('button', { name: 'Reset to inherited' });
  device('Mobile');
  open('a', 'Layout');
  expect(item('a')).toHaveTextContent('12/12 · Default');
  expect(reset()).toBeDisabled();
  device('Tablet');
  expect(item('a')).toHaveTextContent('6/12 · Same as Desktop');
  expect(emitted).toEqual([]);
  await choose(width('Tablet'), '4/12');
  expect(find('a')['layout']).toEqual({ span: { desktop: 6, tablet: 4 } });
  expect(find('b')['layout']).toEqual({ span: { desktop: 6 } });
  expect(item('a').querySelector('.sd-form-builder__span')).toHaveTextContent(/^4\/12$/);
  fireEvent.click(reset());
  expect(find('a')['layout']).toEqual({ span: { desktop: 6 } });
});

it('shows the schema as text, and nothing to edit there', () => {
  const { mode } = build();
  mode('Schema');
  expect(screen.queryByRole('radio', { name: 'Tablet' })).toBeNull();
  expect(screen.queryByRole('region', { name: 'Attribute' })).toBeNull();
  for (const each of screen.getAllByRole('button', { name: 'Available in Design mode only' }))
    expect(each).toBeDisabled();
  expect(JSON.parse(screen.getByRole('code').textContent!)).toEqual(seed());
});

it('checks test data in the preview, which never reaches the schema', async () => {
  const { mode, emitted } = build(
    page([{ id: 'n', key: 'note', type: 'textfield', label: 'Note', validation: { required: true } }], {
      validations: [
        {
          type: 'filter',
          filter: { field: 'note', operator: 'NULL' },
          message: 'Note <b>missing</b>',
          alert: 'error',
        },
      ],
    }),
  );
  mode('Preview');
  const result = document.querySelector('.sd-form-builder__result')!;
  expect(result).toHaveAttribute('role', 'status');
  fireEvent.click(button('Validate'));
  await waitFor(() => expect(result).toHaveTextContent('Note missing'));
  expect(result).toHaveTextContent('Some fields are invalid');
  expect(result.querySelector('b')).toHaveTextContent('missing');
  fireEvent.change(screen.getByRole('textbox', { name: /Note/ }), { target: { value: 'x' } });
  expect(result).toBeEmptyDOMElement();
  await pause();
  fireEvent.click(button('Validate'));
  await waitFor(() => expect(result).toHaveTextContent('The data is valid'));
  fireEvent.click(button('View mode'));
  expect(button('Validate')).toBeDisabled();
  fireEvent.click(button('Reset test data'));
  await pause();
  fireEvent.click(button('Edit mode'));
  expect(screen.getByRole('textbox', { name: /Note/ })).toHaveValue('');
  expect(emitted).toEqual([]);
});

it('runs all pages in the preview, also when the first is empty', () => {
  const { mode, container } = build({
    pages: [{ id: 'empty', elements: [] }, ...seed().pages],
    navigation: { type: 'tabs' },
  });
  mode('Preview');
  expect(within(container.querySelector('.sd-form-builder__preview')!).getAllByRole('tab')).toHaveLength(2);
});

it('says that there is nothing to preview', () => {
  const { mode } = build(page([]));
  mode('Preview');
  expect(screen.getByText('There is nothing to preview yet.')).toBeVisible();
  expect(button('Validate')).toBeDisabled();
});

it('keeps two builders on one page apart', () => {
  const first = build();
  const second = build();
  first.add('url');
  expect(first.ids()).toHaveLength(3);
  expect(second.schema()).toEqual(seed());
});

// Pages

it('opens, adds, moves, copies and removes pages', async () => {
  const { schema, openPage, emitted, inspector } = build(twoPages());
  const order = () => schema().pages.map(({ id }) => id);
  openPage('Second');
  expect(button('Second')).toHaveAttribute('aria-pressed', 'true');
  expect(button('Undo (Ctrl+Z)')).toBeDisabled();
  expect(emitted).toEqual([]);
  expect(inspector().getByRole('textbox', { name: 'Title' })).toHaveValue('Second');

  expect(await menu('Page actions', 'Move right')).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Move left' }));
  expect(order()).toEqual(['p2', 'p1']);
  await pause();
  fireEvent.click(await menu('Page actions', 'Duplicate'));
  expect(order()).toHaveLength(3);
  expect(order()[0]).toBe('p2');
  await pause();
  // The copy has a field, so it asks.
  fireEvent.click(await menu('Page actions', 'Delete'));
  expect(
    (await dialog()).getByText('Delete page "Second" and its fields? External references: 0.'),
  ).toBeInTheDocument();
  await answer('Delete');
  await waitFor(() => expect(order()).toEqual(['p2', 'p1']));
  fireEvent.click(button('Add page'));
  expect(order()).toHaveLength(3);
  await pause();
  // An empty page goes without a question.
  fireEvent.click(await menu('Page actions', 'Delete'));
  expect(order()).toEqual(['p2', 'p1']);
});

it('leaves the page alone that became another one during the question', async () => {
  const { schema, own } = build(twoPages());
  fireEvent.click(await menu('Page actions', 'Delete'));
  const { getByRole } = await dialog();
  await own({ ...twoPages(), pages: [...twoPages().pages].reverse() });
  fireEvent.click(getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(schema().pages).toHaveLength(2);
});

it('does not offer to copy a page that it does not know all of, or to remove the last one', async () => {
  build(page([{ id: 'x', type: 'future', nested: { id: 'opaque' } }]));
  expect(screen.getByText(/cannot be duplicated safely/)).toBeVisible();
  expect(await menu('Page actions', 'Duplicate')).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true');
});

it('warns that a form without navigation only shows its first page', async () => {
  const { inspector, openPage } = build({ ...twoPages(), navigation: undefined });
  const warning = () => inspector().queryByText(/Single page shows only the first page/);
  expect(warning()).toBeVisible();
  expect(button('Second')).toHaveAccessibleDescription('Not shown while navigation is Single page');
  expect(button('First')).not.toHaveAccessibleDescription();
  await choose(inspector().getByRole('combobox', { name: 'Navigation' }), 'Steps');
  expect(warning()).toBeNull();
  expect(button('Second')).not.toHaveAccessibleDescription();
  expect(inspector().getByRole('switch', { name: 'Validate previous steps' })).toBeVisible();
  openPage('Second');
  fireEvent.click(inspector().getByRole('button', { name: 'Form settings' }));
  expect(inspector().getByRole('combobox', { name: 'Navigation' })).toBeVisible();
});

it('keeps what is typed into the settings of a page as one step, until the field is left', () => {
  const { openPage, field, type, schema, inspector, undo } = build(twoPages());
  openPage('First');
  type('Title', 'One');
  type('Title', 'One more');
  fireEvent.blur(field('Title'));
  type('Title', 'Another');
  type('Description', 'Text');
  expect(schema().pages[0]).toMatchObject({ label: 'Another', description: 'Text' });
  undo();
  undo();
  expect(schema().pages[0]!.label).toBe('One more');
  undo();
  expect(schema().pages[0]!.label).toBe('First');
  const icon = (name: string) => inspector().getByRole('button', { name });
  fireEvent.click(icon('person'));
  fireEvent.click(icon('folder'));
  expect(icon('folder')).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(icon('folder'));
  expect(schema().pages[0]).not.toHaveProperty('icon');
});

// The structure

function structure({ region }: Built) {
  const left = region('Components and structure');
  fireEvent.click(left.getByRole('tab', { name: 'Structure' }));
  return () => left.getAllByRole('treeitem');
}

it('shows the elements as a tree, and leads to them', async () => {
  const built = build();
  const nodes = structure(built);
  const { key, card, selected } = built;
  expect(nodes().map((node) => node.textContent)).toEqual([
    'Personal 2 fields',
    'Email email',
    'Budget budget',
    'Note note',
  ]);
  expect(within(nodes()[3]!).getByRole('img', { name: 'Conditional' })).toBeVisible();
  nodes()[0]!.focus();
  key(nodes()[0]!, 'End');
  expect(nodes()[3]).toHaveFocus();
  key(nodes()[3]!, 'ArrowUp');
  key(nodes()[2]!, 'ArrowLeft');
  expect(nodes()[0]).toHaveFocus();
  key(nodes()[0]!, 'ArrowLeft');
  expect(nodes()).toHaveLength(2);
  expect(built.container.querySelector('[data-fb-group-body]')).toBeNull();
  key(nodes()[0]!, 'ArrowRight');
  key(nodes()[0]!, 'ArrowRight');
  expect(nodes()[1]).toHaveFocus();
  key(nodes()[1]!, 'Enter');
  expect(selected()).toEqual(['Email, Required']);
  await waitFor(() => expect(card('a')).toHaveFocus());
  expect(nodes()[1]).toHaveAttribute('aria-selected', 'true');
});

// A narrow builder

it('names the modes when they are icons only', async () => {
  const { resize } = build();
  expect(screen.getByRole('radio', { name: 'Preview' })).toHaveTextContent('Preview');
  await resize(640);
  expect(screen.getByRole('radio', { name: 'Preview' })).toHaveTextContent('');
});

it('opens its lists over a narrow canvas, and Escape leads back to the button', async () => {
  const { resize, key, region, container } = build();
  await resize(700);
  const toggle = container.querySelector<HTMLElement>(
    '.sd-form-builder__panel-toggle[aria-label="Attribute"]',
  )!;
  const panel = document.getElementById(toggle.getAttribute('aria-controls')!)!;
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(panel).toContainElement(document.activeElement as HTMLElement);
  key(document.activeElement!, 'Escape');
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(toggle).toHaveFocus();

  fireEvent.click(button('Components'));
  const search = region('Components and structure').getByRole('textbox');
  expect(search).toHaveFocus();
  fireEvent.change(search, { target: { value: 'mail' } });
  key(search, 'Escape');
  expect(search).toHaveValue('');
  expect(button('Components')).toHaveAttribute('aria-expanded', 'true');
  key(search, 'Escape');
  expect(button('Components')).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(button('Components'));
  fireEvent.click(container.querySelector('.sd-form-builder__scrim')!);
  expect(button('Components')).toHaveAttribute('aria-expanded', 'false');
  await resize(1280);
  expect(screen.queryByRole('button', { name: 'Components' })).toBeNull();
});

it('leaves Escape to a popup that is open in the list', async () => {
  const { resize, open, inspector, key, container } = build();
  open('a', 'General');
  await resize(700);
  const toggle = container.querySelector<HTMLElement>(
    '.sd-form-builder__panel-toggle[aria-label="Attribute"]',
  )!;
  fireEvent.click(toggle);
  // The tab that is chosen gets the focus.
  expect(inspector().getByRole('tab', { name: 'General' })).toHaveFocus();
  const select = inspector().getByRole('combobox', { name: 'Input type' });
  fireEvent.mouseDown(select);
  expect(select).toHaveAttribute('aria-expanded', 'true');
  key(select, 'Escape');
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
});

it('closes the list before the focus goes to the canvas', async () => {
  const { resize, open, inspector, card, container, add, ids } = build();
  open('c');
  await resize(700);
  const toggle = container.querySelector<HTMLElement>(
    '.sd-form-builder__panel-toggle[aria-label="Attribute"]',
  )!;
  fireEvent.click(toggle);
  fireEvent.click(inspector().getByRole('button', { name: 'Delete' }));
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await waitFor(() => expect(card('g1')).toHaveFocus());
  fireEvent.click(button('Drop a component here or click to add'));
  expect(button('Components')).toHaveAttribute('aria-expanded', 'true');
  add('text');
  expect(button('Components')).toHaveAttribute('aria-expanded', 'false');
  await waitFor(() => expect(card(ids().at(-1) as string)).toHaveFocus());
});

it('shows a group inside a group, and keeps what is in it', () => {
  const inner = { id: 'h', type: 'group', elements: [{ id: 'x', key: 'x', type: 'textfield', label: 'X' }] };
  const { card, add, schema } = build(page([{ id: 'g', type: 'group', elements: [inner] }]));
  expect(card('h')).toBeInTheDocument();
  add('text');
  expect(schema().pages[0]!.elements[0]).toEqual({ id: 'g', type: 'group', elements: [inner] });
});

it('leaves out entries that are no elements', () => {
  const field = (id: string) => ({ id, key: id, type: 'textfield', label: id });
  const { add, ids, rows, emitted } = build(
    page([null, 'text', field('a'), { id: 'g', type: 'group', elements: [null, field('b')] }] as Json[]),
  );
  expect(rows()).toEqual([['a'], ['g']]);
  expect(emitted).toEqual([]);
  add('text');
  expect(ids().slice(0, 2)).toEqual(['a', 'g']);
  expect(ids('g')).toEqual(['b']);
});
