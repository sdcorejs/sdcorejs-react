import { StrictMode, useState } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigProvider } from 'antd';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import {
  SdEntityPicker,
  normalizePickerKeys,
  type SdEntityPickerDataProvider,
  type SdEntityPickerModel,
  type SdEntityPickerProps,
  type SdEntityPickerRef,
} from '../index.js';

interface Employee {
  id: number;
  name: string;
  team: { name: string };
}
const names = ['Ada', 'Bo', 'Cy', 'Di', 'Ed', 'Flo'];
const person = (id: number): Employee => ({
  id,
  name: names[id - 1] ?? 'Person ' + id,
  team: { name: id % 2 ? 'North' : 'South' },
});
const everyone = names.map((_, index) => person(index + 1));
type Provider = SdEntityPickerDataProvider<Employee, number>;
type Props = Partial<SdEntityPickerProps<Employee, number>>;

/** Two rows a page. The objects are new with each read. */
function source() {
  const load = vi.fn<Provider['load']>(({ query, pageIndex, pageSize }) => {
    const found = everyone.filter(({ name }) =>
      name.toLowerCase().includes((query.search ?? '').toLowerCase()),
    );
    return Promise.resolve({
      items: found.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize).map((item) => ({ ...item })),
      total: found.length,
    });
  });
  const hydrate = vi.fn<NonNullable<Provider['hydrate']>>((keys) => Promise.resolve(keys.map(person)));
  return { load, hydrate };
}
const columns: SdEntityPickerProps<Employee, number>['columns'] = [
  { type: 'string', field: 'name', title: 'Name' },
  { type: 'string', field: 'team.name', title: 'Team' },
];
function setup(props: Props = {}, provider: Partial<Provider> = source()) {
  const change = vi.fn<(value: SdEntityPickerModel<number>) => void>();
  const handle: { current: SdEntityPickerRef<Employee, number> | null } = { current: null };
  function Field(own: Props) {
    const [value, setValue] = useState(own.model);
    return (
      <SdEntityPicker<Employee, number>
        ref={handle}
        autoId="who"
        label="Employees"
        provider={provider as Provider}
        columns={columns}
        valueField="id"
        displayField="name"
        pageSize={2}
        {...own}
        model={value}
        onModelChange={(next) => {
          change(next);
          setValue(next);
        }}
      />
    );
  }
  const page = (own: Props) => (
    <StrictMode>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <ConfigProvider theme={{ token: { motion: false } }}>
          <Field {...own} />
        </ConfigProvider>
      </SdCoreProvider>
    </StrictMode>
  );
  const view = render(page(props));
  return {
    change,
    handle,
    user: userEvent.setup(),
    again: (own: Props) => view.rerender(page({ ...props, ...own })),
  };
}
const field = () => screen.getByRole('combobox', { name: /^Employees/ });
const dialog = () => screen.findByRole('dialog', { name: 'Select entity' });
const row = (name: string) => screen.findByRole('row', { name: new RegExp(name) });
const box = async (name: string) => within(await row(name)).getByRole<HTMLInputElement>('checkbox');
const apply = () => screen.getByRole('button', { name: 'Apply' });
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

it('copies the keys of a value', () => {
  expect(normalizePickerKeys(null, true)).toEqual([]);
  expect(normalizePickerKeys(4, true)).toEqual([4]);
  expect(normalizePickerKeys([1, 2], false)).toEqual([1]);
  const value = [1, 2];
  expect(normalizePickerKeys(value, true)).toEqual(value);
  expect(normalizePickerKeys(value, true)).not.toBe(value);
});

it('shows the names of keys that it was given', async () => {
  const provider = source();
  const { again } = setup({ model: [5, 6], multiple: true }, provider);
  expect(field()).toHaveTextContent('5, 6');
  expect(field()).toHaveAttribute('aria-busy', 'true');
  await waitFor(() => expect(field()).toHaveTextContent('Ed, Flo'));
  expect(field()).not.toHaveAttribute('aria-busy');
  expect(provider.hydrate).toHaveBeenCalledExactlyOnceWith([5, 6], expect.any(AbortSignal));
  expect(provider.load).not.toHaveBeenCalled();
  again({ helperText: 'Another render' });
  await screen.findByText('Another render');
  expect(provider.hydrate).toHaveBeenCalledTimes(1);
});

it('picks one entity, and keeps the value until Apply', async () => {
  const provider = source();
  const { user, change } = setup({}, provider);
  expect(field()).toHaveTextContent('Select an entity');
  await user.click(field());
  const box = await dialog();
  expect(field()).toHaveAttribute('aria-expanded', 'true');
  expect(provider.load).toHaveBeenCalledWith(
    expect.objectContaining({ query: { filters: [], logic: 'AND', search: '' }, pageIndex: 0, pageSize: 2 }),
  );
  await user.click(within(await row('Bo')).getByRole('radio'));
  expect(change).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await closed();
  expect(box).not.toBeInTheDocument();
  expect(field()).toHaveTextContent('Select an entity');
  expect(field()).toHaveFocus();

  await user.click(field());
  expect(within(await row('Bo')).getByRole('radio')).not.toBeChecked();
  // A click on the row does it too.
  await user.click(within(await row('Ada')).getByText('North'));
  expect(within(await row('Ada')).getByRole('radio')).toBeChecked();
  await user.click(apply());
  await closed();
  expect(change).toHaveBeenCalledExactlyOnceWith(1);
  expect(field()).toHaveTextContent('Ada');
  // The page brought the name.
  expect(provider.hydrate).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Clear selection' }));
  expect(change).toHaveBeenLastCalledWith(null);
  expect(field()).toHaveFocus();
});

it('keeps keys of other pages, also with select all', async () => {
  const { user, change } = setup({ model: [5], multiple: true });
  await user.click(field());
  await dialog();
  await waitFor(() => expect(screen.getByText('Selected 1')).toBeVisible());
  await user.click(await box('Ada'));
  await user.click(screen.getByRole('button', { name: /next/i }));
  await row('Cy');
  await user.click(screen.getByRole('checkbox', { name: /this page|page/i }));
  expect(screen.getByText('Selected 4')).toBeVisible();
  await user.click(await box('Cy'));
  await user.click(screen.getByRole('button', { name: /previous/i }));
  expect(await box('Ada')).toBeChecked();
  expect(await box('Bo')).not.toBeChecked();
  await user.click(apply());
  await closed();
  expect(change).toHaveBeenCalledExactlyOnceWith([5, 1, 4]);
  expect(field()).toHaveTextContent('Ed, Ada, Di');
  expect(screen.getByText('+1')).toBeInTheDocument();
});

it('reads the first page again for another query and drops the read before', async () => {
  const provider = source();
  const { user } = setup({}, provider);
  await user.click(field());
  await dialog();
  await row('Ada');
  await user.click(screen.getByRole('button', { name: /next/i }));
  await row('Cy');
  const answers: ((page: { items: Employee[]; total: number }) => void)[] = [];
  provider.load.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
  provider.load.mockClear();
  const input = within(screen.getByRole('dialog')).getAllByRole('combobox')[0]!;
  await user.type(input, 'f{Enter}');
  await waitFor(() => expect(provider.load).toHaveBeenCalledTimes(1));
  expect(provider.load.mock.lastCall![0]).toMatchObject({ query: { search: 'f' }, pageIndex: 0 });
  await user.type(input, 'flo{Enter}');
  await waitFor(() => expect(provider.load).toHaveBeenCalledTimes(2));
  const [first, second] = provider.load.mock.calls.map(([request]) => request.signal);
  expect(first!.aborted).toBe(true);
  expect(second!.aborted).toBe(false);
  await act(async () => answers[1]!({ items: [person(6)], total: 1 }));
  await row('Flo');
  await act(async () => answers[0]!({ items: [person(1)], total: 1 }));
  expect(screen.queryByRole('row', { name: /Ada/ })).toBeNull();
});

it('tells about a failed page and reads it again', async () => {
  const provider = source();
  const failure = new Error('offline');
  provider.load.mockRejectedValueOnce(failure);
  const onLoadError = vi.fn();
  const { user, handle } = setup({ onLoadError }, provider);
  await user.click(field());
  await dialog();
  await waitFor(() => expect(onLoadError).toHaveBeenCalledExactlyOnceWith(failure));
  await user.click(await screen.findByRole('button', { name: /try again|retry/i }));
  await row('Ada');
  provider.load.mockClear();
  act(() => handle.current!.retry());
  await waitFor(() => expect(provider.load).toHaveBeenCalledTimes(1));
});

it('keeps the keys when names cannot be read, and asks once more when the dialog opens', async () => {
  const provider = source();
  const failure = new Error('offline');
  provider.hydrate.mockRejectedValueOnce(failure);
  const onLoadError = vi.fn();
  const { user, again } = setup({ model: [5, 90], multiple: true, onLoadError }, provider);
  await waitFor(() => expect(onLoadError).toHaveBeenCalledExactlyOnceWith(failure));
  expect(field()).toHaveTextContent('5, 90');
  again({ helperText: 'Another render' });
  await screen.findByText('Another render');
  expect(provider.hydrate).toHaveBeenCalledTimes(1);
  // One of the keys is not there any more.
  provider.hydrate.mockResolvedValueOnce([person(5)]);
  await user.click(field());
  await waitFor(() => expect(field()).toHaveTextContent('Ed, 90'));
  await waitFor(() => expect(field()).not.toHaveAttribute('aria-busy'));
  expect(provider.hydrate).toHaveBeenCalledTimes(2);
});

it('joins a form and says what is missing once it was used', async () => {
  let form!: ReturnType<typeof useSdForm>;
  function Page() {
    form = useSdForm();
    const [value, setValue] = useState<SdEntityPickerModel<number>>();
    return (
      <SdEntityPicker<Employee, number>
        form={form}
        name="who"
        label="Employees"
        required
        provider={source()}
        columns={columns}
        valueField="id"
        displayField="name"
        model={value}
        onModelChange={setValue}
      />
    );
  }
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <ConfigProvider theme={{ token: { motion: false } }}>
        <Page />
      </ConfigProvider>
    </SdCoreProvider>,
  );
  const user = userEvent.setup();
  expect(form.invalid).toBe(true);
  expect(screen.queryByRole('alert')).toBeNull();
  await user.click(field());
  await dialog();
  await user.keyboard('{Escape}');
  await closed();
  const message = screen.getByRole('alert');
  expect(field()).toHaveAttribute('aria-invalid', 'true');
  expect(field()).toHaveAttribute('aria-describedby', message.id);
  await user.click(field());
  await user.click(within(await row('Ada')).getByRole('radio'));
  await user.click(apply());
  await closed();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(form.invalid).toBe(false);
});

it('does not open while it is locked, and Apply keeps the value then', async () => {
  const { user, change, again } = setup({ readonly: true, model: 1 });
  expect(field()).toBeEnabled();
  expect(field()).toHaveAttribute('aria-readonly', 'true');
  expect(screen.queryByRole('button', { name: 'Clear selection' })).toBeNull();
  await user.click(field());
  expect(screen.queryByRole('dialog')).toBeNull();
  again({ readonly: false });
  await user.click(field());
  await user.click(within(await row('Bo')).getByRole('radio'));
  again({ readonly: false, disabled: true });
  await user.click(apply());
  await closed();
  expect(change).not.toHaveBeenCalled();
  expect(field()).toBeDisabled();
});

it('shows plain text in view mode', async () => {
  setup({ viewed: true, model: 2, required: true });
  expect(await screen.findByText('Bo')).toBeVisible();
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByText('Employees')).toHaveTextContent(/^Employees$/);
});

it('draws what the application gives it', async () => {
  const onAdd = vi.fn();
  const { user, handle } = setup({
    multiple: true,
    model: [2],
    onAdd,
    disabledEntity: ({ id }) => id === 1,
    renderSelected: ({ entities, keys }) => `${keys.length} people: ${entities.map((e) => e.name).join()}`,
    renderRow: ({ name, team }) => (
      <b>
        {name} of {team.name}
      </b>
    ),
    renderDetail: ({ entities }) => <p>Picked: {entities.map((e) => e.name).join(' and ')}</p>,
  });
  await waitFor(() => expect(field()).toHaveTextContent('1 people: Bo'));
  act(() => handle.current!.open());
  await dialog();
  expect(await box('Ada of North')).toBeDisabled();
  expect(await box('Bo of South')).toBeChecked();
  await waitFor(() => expect(screen.getByText('Picked: Bo')).toBeVisible());
  await user.click(screen.getByText('Bo of South'));
  expect(screen.getByText('Picked:')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Add' }));
  expect(onAdd).toHaveBeenCalledOnce();
  expect(handle.current!.displayEntity(person(3))).toBe('Cy');
  expect(handle.current!.keyOf(person(3))).toBe(3);
  act(() => handle.current!.cancel());
  await closed();
});

it('compares keys and reads names as it is told, and needs no columns', async () => {
  type Key = { code: string };
  const change = vi.fn();
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <ConfigProvider theme={{ token: { motion: false } }}>
        <SdEntityPicker<Employee, Key>
          ariaLabel="Employees"
          provider={{ load: () => ({ items: everyone, total: 6 }) }}
          keySelector={({ id }) => ({ code: 'E' + id })}
          compareWith={(left, right) => left.code === right.code}
          displayWith={({ name }) => 'Dr. ' + name}
          multiple
          model={[{ code: 'E2' }]}
          onModelChange={change}
        />
      </ConfigProvider>
    </SdCoreProvider>,
  );
  const user = userEvent.setup();
  await user.click(field());
  expect(await box('Dr. Bo')).toBeChecked();
  // The dialog fades in.
  await waitFor(() => expect(screen.getByRole('columnheader', { name: 'Value' })).toBeVisible());
  await user.click(await box('Dr. Cy'));
  await user.click(apply());
  await closed();
  expect(change).toHaveBeenCalledExactlyOnceWith([{ code: 'E2' }, { code: 'E3' }]);
});
