import '@testing-library/jest-dom/vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigProvider } from 'antd';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import { SD_TABLE_CONFIGURATION } from './table.configuration.js';
import type { SdTableOption } from '../index.js';

type Row = { id: number; code: string; name: string; price: number };
const rows: Row[] = [
  { id: 0, code: 'B-2', name: 'Lamp', price: 40 },
  { id: 1, code: 'A-1', name: 'Desk', price: 1250 },
];
const edit = vi.fn();
const option: SdTableOption<Row> = {
  type: 'local',
  rowKey: 'id',
  items: () => rows,
  sort: { enable: true },
  selector: { visible: true },
  commands: [
    { title: 'Edit', click: edit },
    { title: 'Restore', hidden: (item) => item.id === 1, click: vi.fn() },
  ],
  columns: [
    { field: 'name', type: 'string', title: 'Name', sortable: true },
    { field: 'code', type: 'string', title: 'Code' },
    { field: 'price', type: 'number', title: 'Price', sortable: true },
  ],
  mobile: {
    rowLabel: (row) => row.name,
    template: {
      data: (row) => ({
        title: 'name',
        subtitle: { text: 'Item ' + row.code },
        highlight: 'price',
        badge: { title: 'New', color: 'info' },
        fields: ['code'],
      }),
    },
  },
};
let phone = true;
beforeEach(() => {
  phone = true;
  edit.mockClear();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width: 640px') && phone,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
});
afterEach(() => vi.unstubAllGlobals());
const view = (value: SdTableOption<Row>) =>
  render(
    // jsdom has no CSS animation timeline.
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdTable option={value} />
      </SdCoreProvider>
    </ConfigProvider>,
  );

const label = (name: string | RegExp) => screen.getByRole('button', { name });
/** Sheets step through the browser history, which answers later. */
const gone = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

it('shows labelled cards with selection, sorting and row commands on a phone', async () => {
  const user = userEvent.setup();
  view(option);
  const cards = await screen.findAllByRole('listitem');
  expect(screen.queryByRole('table')).toBeNull();
  expect(cards[0]).toHaveTextContent('LampNewItem B-2Price40CodeB-2');
  expect(
    within(cards[0]!)
      .getAllByRole('term')
      .map((term) => term.textContent),
  ).toEqual(['Price', 'Code']);

  await user.click(label('Commands for Desk'));
  const sheet = await screen.findByRole('dialog', { name: 'Row actions: Desk' });
  expect(within(sheet).queryByRole('button', { name: 'Restore' })).toBeNull();
  await user.click(within(sheet).getByRole('button', { name: 'Edit' }));
  await waitFor(() => expect(edit).toHaveBeenCalledExactlyOnceWith(rows[1]));
  await gone();

  await user.click(label('Sort'));
  await user.click(await screen.findByRole('radio', { name: 'Name' }));
  await waitFor(() => expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Desk'));
  await gone();
  await user.click(label('Sort: Name, Ascending'));
  await user.click(await screen.findByRole('radio', { name: 'Descending' }));
  await waitFor(() => expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Lamp'));
  await user.click(label('Clear sort'));
  await gone();
  expect(label('Sort')).toBeInTheDocument();
});

it('selects cards by checkbox and then by a tap, with the actions in a bar', async () => {
  const user = userEvent.setup();
  const click = vi.fn();
  view({ ...option, selector: { visible: true, actions: [{ title: 'Archive', click }] } });
  const cards = await screen.findAllByRole('listitem');
  expect(screen.queryByRole('checkbox', { name: 'Select this page' })).toBeNull();
  await user.click(screen.getByRole('checkbox', { name: 'Select Desk' }));
  expect(cards[1]).toHaveAttribute('data-selected', 'true');
  // While rows are selected, a tap selects more of them.
  expect(screen.queryByRole('button', { name: /Commands for/ })).toBeNull();
  await user.click(within(cards[0]!).getByText('Lamp'));
  const bar = screen.getByRole('group', { name: 'Selected 2' });
  await user.click(within(bar).getByRole('button', { name: 'Archive' }));
  expect(click).toHaveBeenCalledExactlyOnceWith([rows[1], rows[0]]);
  await user.click(within(bar).getByRole('checkbox', { name: 'Select this page' }));
  expect(screen.queryByRole('group', { name: /Selected/ })).toBeNull();
  await user.click(within(cards[0]!).getByText('Lamp'));
  expect(await screen.findByRole('dialog', { name: 'Row actions: Lamp' })).toBeInTheDocument();
});

it('counts the selected rows of other pages', async () => {
  const user = userEvent.setup();
  view({
    ...option,
    selector: { visible: true, preserveSelection: true },
    paginate: { pageSize: 1, pages: [1] },
  });
  await user.click(await screen.findByRole('checkbox', { name: 'Select Lamp' }));
  await user.click(label('Next page'));
  expect(await screen.findByText('Selected 1 — 0 on this page')).toBeInTheDocument();
});

it('filters in a sheet, field by field', async () => {
  const user = userEvent.setup();
  view({
    ...option,
    commands: undefined,
    filter: { search: { containFields: ['name'], placeholder: 'Find goods' } },
    columns: [
      option.columns[0]!,
      {
        field: 'code',
        type: 'values',
        title: 'Code',
        option: {
          items: rows.map(({ code }) => ({ code, text: 'Code ' + code })),
          valueField: 'code',
          displayField: 'text',
        },
      },
      option.columns[2]!,
    ],
  });
  await screen.findAllByRole('listitem');
  await user.type(screen.getByRole('textbox', { name: 'Find goods' }), 'a{Enter}');
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1));
  await user.clear(screen.getByRole('textbox', { name: 'Find goods' }));
  await user.type(screen.getByRole('textbox', { name: 'Find goods' }), '{Enter}');
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2));

  await user.click(label('Filter'));
  const sheet = await screen.findByRole('dialog', { name: 'Filter' });
  await user.click(within(sheet).getByRole('button', { name: /^Code/ }));
  // The title takes the focus, because the row that was pressed went away.
  await waitFor(() => expect(within(sheet).getByRole('heading', { name: 'Code' })).toHaveFocus());
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  await user.click(await screen.findByRole('radio', { name: 'Code A-1' }));
  expect(label('Clear')).toBeInTheDocument();
  await user.click(label('Back'));
  expect(await screen.findByText('1 active')).toBeInTheDocument();
  await waitFor(() => expect(within(sheet).getByRole('button', { name: /^Code/ })).toHaveFocus());
  // Nothing applies before the button.
  expect(document.querySelectorAll('.sd-table__card')).toHaveLength(2);
  await user.click(label('Apply'));
  await gone();
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1));
  const chip = label(/^Code: /);
  expect(chip).toHaveAttribute('data-active');
  expect(label('Filter 1 active')).toBeInTheDocument();

  // A chip opens its own field, and Clear applies at once.
  await user.click(chip);
  expect(await screen.findByRole('dialog', { name: 'Code' })).toBeInTheDocument();
  await user.click(label('Clear'));
  // Nothing is left to clear, so the button goes and the title takes the focus.
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Code' })).toHaveFocus());
  // A button takes a second click within 300 ms for a double click.
  await new Promise((done) => setTimeout(done, 320));
  await user.click(label('Apply'));
  await gone();
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2));
});

it('shows the operators as chips and applies every filter from the page of one', async () => {
  const user = userEvent.setup();
  view({
    ...option,
    commands: undefined,
    filter: {},
    columns: [
      { ...option.columns[0]!, filter: { operator: { enable: true, default: 'CONTAIN' } } },
      option.columns[1]!,
      option.columns[2]!,
    ] as SdTableOption<Row>['columns'],
  });
  await screen.findAllByRole('listitem');
  await user.click(label('Filter'));
  const sheet = await screen.findByRole('dialog', { name: 'Filter' });
  // The button is there only while a filter is on.
  expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull();
  await user.click(within(sheet).getByRole('button', { name: /^Name/ }));
  const operators = await screen.findByRole('radiogroup', { name: 'Condition' });
  expect(within(operators).getAllByRole('radio').length).toBeGreaterThan(2);
  expect(within(operators).getByRole('radio', { name: 'Contains' })).toBeChecked();
  // The value has its own label, and the operator is not in the field a second time.
  await user.type(screen.getByRole('textbox', { name: 'Value' }), 'desk');
  expect(screen.queryByRole('button', { name: /^Operator/ })).toBeNull();
  await user.click(within(operators).getByRole('radio', { name: 'Does not contain' }));
  expect(within(operators).getByRole('radio', { name: 'Does not contain' })).toBeChecked();
  await user.click(label('Apply'));
  await gone();
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1));
  expect(document.querySelector('.sd-table__card')).not.toHaveTextContent(/desk/i);

  // An operator without a value needs no field.
  await user.click(label(/^Name: /));
  await user.click(await screen.findByRole('radio', { name: 'Is empty' }));
  expect(screen.queryByRole('textbox', { name: 'Value' })).toBeNull();
});

it('closes a sheet with Back, and drops what was not applied', async () => {
  const user = userEvent.setup();
  view({ ...option, filter: {} });
  await screen.findAllByRole('listitem');
  await user.click(label('Filter'));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^Name/ }));
  await user.type(await screen.findByRole('textbox', { name: /Name/ }), 'desk');
  // One step back inside the sheet, then out of it.
  act(() => window.history.back());
  expect(await screen.findByRole('dialog', { name: 'Filter' })).toBeInTheDocument();
  act(() => window.history.back());
  await gone();
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(label('Filter')).toBeInTheDocument();
});

it('keeps files and the setup in a sheet, and has a reload button for keyboards', async () => {
  const user = userEvent.setup();
  const onExport = vi.fn();
  const onReload = vi.fn();
  view({
    ...option,
    config: { visible: true },
    reload: { visible: true, onReload },
    export: { type: 'custom', onExport },
  });
  await screen.findAllByRole('listitem');
  await user.click(label('Tools'));
  const sheet = await screen.findByRole('dialog', { name: 'Table tools' });
  await user.click(within(sheet).getByRole('button', { name: /With the current filters/ }));
  await waitFor(() => expect(onExport).toHaveBeenCalledOnce());
  await gone();
  // A button takes a second click within 300 ms for a double click.
  await new Promise((done) => setTimeout(done, 320));
  await user.click(label('Tools'));
  await user.click(await screen.findByRole('button', { name: /Columns, order and filter kind/ }));
  // Ant Design gives every dialog the same id in a test, so the name does not tell them apart.
  expect(await screen.findByText('3/3 columns shown', undefined, { timeout: 5000 })).toBeInTheDocument();
  // For a finger: no word about a mouse or keys, and "Show all" only while a column is hidden.
  expect(screen.getByText('Drag ⠿ to reorder.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Show all' })).toBeNull();
  await user.click(screen.getByRole('checkbox', { name: /: Code$/ }));
  await user.click(label('Show all'));
  expect(screen.getByText('3/3 columns shown')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Show all' })).toBeNull();
  expect(screen.queryByRole('tab', { name: /Filter/ })).toBeNull();
  await user.keyboard('{Escape}');
  await gone();
  onReload.mockClear();
  await user.click(label('Reload'));
  await waitFor(() => expect(onReload).toHaveBeenCalledWith(rows, { fromSource: 'RELOAD' }));
});

it('opens the details of a row inside its card', async () => {
  const user = userEvent.setup();
  view({
    ...option,
    expand: {
      onExpand: async (row) => row.price * 2,
      templateRef: ({ data }) => <p>Twice {String(data)}</p>,
    },
  });
  const button = await screen.findByRole('button', { name: 'Toggle details for Lamp' });
  expect(button).toHaveAttribute('aria-expanded', 'false');
  await user.click(button);
  expect(await screen.findByText('Twice 80')).toBeInTheDocument();
  expect(button).toHaveAttribute('aria-expanded', 'true');
});

it('makes cards from the columns when the configuration asks for it', async () => {
  const user = userEvent.setup();
  const many = Array.from({ length: 6 }, (_, index) => ({
    field: 'price' as const,
    type: 'number' as const,
    title: 'Field ' + index,
    cell: { templateRef: () => index },
  }));
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SD_TABLE_CONFIGURATION value={{ mobile: { autoTemplate: true } }}>
        <SdTable
          option={{
            ...option,
            rowKey: 'code',
            mobile: { rowLabel: (row) => row.name },
            columns: [option.columns[0]!, option.columns[1]!, ...many],
          }}
        />
      </SD_TABLE_CONFIGURATION>
    </SdCoreProvider>,
  );
  const [card] = await screen.findAllByRole('listitem');
  expect(card).toHaveTextContent(/^B-2Lamp/);
  expect(within(card!).getAllByRole('term')).toHaveLength(4);
  await user.click(within(card!).getByRole('button', { name: /2 more fields/ }));
  expect(within(card!).getAllByRole('term')).toHaveLength(6);
  expect(within(card!).getByRole('button', { name: /Show less/ })).toBeInTheDocument();
});

it('shows the columns instead when the card data fails, and says so once', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  view({
    ...option,
    mobile: {
      template: {
        data: () => {
          throw new Error('no data');
        },
      },
    },
  });
  const [card] = await screen.findAllByRole('listitem');
  expect(card).toHaveTextContent('Lamp');
  expect(card).toHaveTextContent('Price40');
  expect(warn.mock.calls.filter(([text]) => String(text).startsWith('[SdTable]'))).toHaveLength(1);
  warn.mockRestore();
});

it('keeps the table on wide screens and on phones without a template', async () => {
  phone = false;
  const { unmount } = view(option);
  expect(await screen.findByRole('table')).toBeInTheDocument();
  unmount();
  phone = true;
  view({ ...option, mobile: { rowLabel: (row) => row.name } });
  expect(await screen.findByRole('table')).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Select Lamp' })).toBeInTheDocument();
});

it('accepts a custom card body', async () => {
  view({ ...option, mobile: { template: (row, { index }) => <em>{index + 1 + '. ' + row.name}</em> } });
  expect(await screen.findByText('2. Desk')).toBeInTheDocument();
});
