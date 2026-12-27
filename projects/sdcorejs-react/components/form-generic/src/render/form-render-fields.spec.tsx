import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { SdFormGenericCatalog, SdFormGenericConfig } from '../models/form-generic-config.model.js';
import { field, required, schemaOf, show, text, type Json } from './form-render.harness.js';

const local = (items: Json[]) => ({ source: 'static', items });
const cities = [
  { value: 'hn', label: 'Ha Noi' },
  { value: 'hcm', label: 'HCM City' },
];
const catalog = (extra: Partial<SdFormGenericCatalog> = {}): SdFormGenericConfig => ({
  catalogs: [
    { id: 'cities', label: 'Cities', load: vi.fn(async () => cities), ...extra } as SdFormGenericCatalog,
  ],
});

it('names each field by its label, above it or in it', async () => {
  const view = show(
    schemaOf([
      text('email', {
        subtype: 'email',
        placeholder: 'name@example.com',
        helperText: 'Work address',
        ...required,
      }),
      text('amount', { type: 'number', subtype: 'currency', validation: { min: 0 } }),
      text('note', { type: 'textarea' }),
    ]),
  );
  expect(field(/EMAIL/)).toHaveAttribute('type', 'email');
  expect(field(/EMAIL/)).toHaveAttribute('placeholder', 'name@example.com');
  expect(screen.getByText('Work address')).toBeVisible();
  expect(field('AMOUNT')).toHaveAttribute('inputmode', 'numeric');
  expect(field('NOTE').tagName).toBe('TEXTAREA');
  await view.set({ labelPlacement: 'float' });
  expect(field(/EMAIL/)).toBeInTheDocument();
});

it('checks email, phone and url without a pattern of the form', async () => {
  const view = show(
    schemaOf([
      text('email', { subtype: 'email' }),
      text('phone', { subtype: 'phone' }),
      text('site', { subtype: 'url' }),
      text('vn', { subtype: 'phone', validation: { phoneCountry: 'VN' } }),
    ]),
  );
  const states = () => ['email', 'phone', 'site', 'vn'].map((key) => view.control(key)!.invalid);
  await view.set({
    value: { email: 'abc@', phone: '12ab', site: 'javascript:alert(1)', vn: '+1 555 123 4567' },
  });
  await waitFor(() => expect(states()).toEqual([true, true, true, true]));
  await view.set({
    value: {
      email: 'an@example.com',
      phone: '+84 912 345 678',
      site: 'https://sdcorejs.dev',
      vn: '0912 345 678',
    },
  });
  await waitFor(() => expect(states()).toEqual([false, false, false, false]));
  expect(view.value['phone']).toBe('+84 912 345 678');
});

it('checks length and pattern, with the message of the form', async () => {
  const view = show(
    schemaOf([
      text('code', {
        validation: { minLength: 3, maxLength: 5, pattern: { value: '^[A-Z]+$', message: 'Capitals only' } },
      }),
    ]),
  );
  for (const [value, invalid] of [
    ['AB', true],
    ['ABCDEFG', true],
    ['abc', true],
    ['ABC', false],
  ] as const) {
    await view.set({ value: { code: value } });
    await waitFor(() => expect([value, view.control('code')!.invalid]).toEqual([value, invalid]));
  }
  await view.set({ value: { code: 'abc' } });
  await view.run(() => view.form.validate());
  expect(screen.getByText('Capitals only')).toBeVisible();
});

it('checks whole numbers and decimals of the number presets', async () => {
  const view = show(
    schemaOf([
      text('qty', { type: 'number', subtype: 'integer' }),
      text('rate', { type: 'number', subtype: 'percent' }),
    ]),
    { value: { qty: 1.5, rate: 12.345 } },
  );
  const states = () => ['qty', 'rate'].map((key) => view.control(key)!.invalid);
  await waitFor(() => expect(states()).toEqual([true, true]));
  await view.set({ value: { qty: 2, rate: 12.34 } });
  await waitFor(() => expect(states()).toEqual([false, false]));
});

it('takes defaults only for missing values, never for a password', () => {
  const view = show(
    schemaOf([
      text('title', { defaultValue: 'Default' }),
      text('kept', { defaultValue: 'ignored' }),
      text('secret', { subtype: 'password', defaultValue: 'hunter2' }),
      text('qty', { type: 'number', defaultValue: 0 }),
    ]),
    { value: { kept: 'own' } },
  );
  expect(view.value).toEqual({ kept: 'own', title: 'Default', qty: 0 });
  expect(field('SECRET')).toHaveAttribute('type', 'password');
});

it('hides a password and links only a safe address in view mode', () => {
  const view = show(
    schemaOf([
      text('secret', { subtype: 'password' }),
      text('site', { subtype: 'url' }),
      text('evil', { subtype: 'url' }),
    ]),
    { value: { secret: 'hunter2', site: 'https://sdcorejs.dev', evil: 'javascript:alert(1)' }, viewed: true },
  );
  expect(view.container).not.toHaveTextContent('hunter2');
  expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
    'https://sdcorejs.dev',
  ]);
});

it('keeps a time as HH:mm and refuses one that does not exist', async () => {
  const view = show(schemaOf([text('start', { type: 'time', ...required })]), { value: { start: '25:00' } });
  await waitFor(() => expect(view.control('start')!.invalid).toBe(true));
  await view.set({ value: { start: '09:30' } });
  expect(view.control('start')!.invalid).toBe(false);
  await view.set({ value: {} });
  expect(view.control('start')!.invalid).toBe(true);
});

it('stores the value of a JSON text, and says when the text is not JSON', async () => {
  const view = show(schemaOf([text('payload', { type: 'json', helperText: 'An object', ...required })]));
  const group = screen.getByRole('group', { name: /PAYLOAD/ });
  const area = within(group).getByRole('textbox');
  expect(within(group).queryByRole('alert')).toBeNull();
  await view.run(() => view.form.validate());
  expect(within(group).getByRole('alert')).toHaveTextContent(/\w/);
  expect(area).toBeInvalid();
  fireEvent.change(area, { target: { value: '{"a":' } });
  expect(view.control('payload')!.invalid).toBe(true);
  expect(within(group).getByRole('alert')).toHaveTextContent('Enter valid JSON.');
  fireEvent.change(area, { target: { value: '{"a":1,"b":[true]}' } });
  await waitFor(() => expect(view.value).toEqual({ payload: { a: 1, b: [true] } }));
  expect(area).toHaveValue('{"a":1,"b":[true]}');
  expect(view.control('payload')!.invalid).toBe(false);
  await view.set({ viewed: true });
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(view.container).toHaveTextContent('"a": 1');
});

it('chooses from the options of the form', async () => {
  const user = userEvent.setup();
  const view = show(
    schemaOf([
      text('city', { type: 'select', options: local(cities) }),
      text('size', {
        type: 'radio',
        options: local([
          { value: 's', label: 'Small' },
          { value: 'l', label: 'Large' },
        ]),
      }),
      text('agree', { type: 'checkbox' }),
    ]),
  );
  await user.click(screen.getByRole('combobox', { name: 'CITY' }));
  await user.click(await screen.findByRole('option', { name: 'HCM City' }));
  await user.click(screen.getByRole('radio', { name: 'Large' }));
  await user.click(screen.getByRole('checkbox', { name: 'AGREE' }));
  expect(view.value).toEqual({ city: 'hcm', size: 'l', agree: true });
});

it('loads a catalog again for new parameters only, and fills other fields from the choice', async () => {
  const user = userEvent.setup();
  const load = vi.fn(async (params: Json) => [
    {
      value: params['provinceId'] + '-1',
      label: 'District 1',
      data: { name: 'First of ' + params['provinceId'] },
    },
  ]);
  const view = show(
    schemaOf([
      text('district', {
        type: 'select',
        options: {
          source: 'catalog',
          catalog: 'cities',
          params: [{ name: 'provinceId', value: { field: 'city' } }],
          fill: [{ field: 'note', from: 'name' }],
        },
      }),
      text('note'),
    ]),
    { value: { city: '79' } },
    { config: catalog({ load }) },
  );
  await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
  expect(load).toHaveBeenLastCalledWith(
    { provinceId: '79' },
    expect.objectContaining({ value: expect.objectContaining({ city: '79' }) }),
  );
  await view.set({ value: { city: '79', note: 'typing' } });
  expect(load).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole('combobox', { name: 'DISTRICT' }));
  await user.click(await screen.findByRole('option', { name: 'District 1' }));
  expect(view.value).toEqual({ city: '79', district: '79-1', note: 'First of 79' });
  await view.set({ value: { city: '1' } });
  await waitFor(() => expect(load).toHaveBeenLastCalledWith({ provinceId: '1' }, expect.anything()));
});

it('searches a catalog that can search', async () => {
  const user = userEvent.setup();
  const search = vi.fn(async () => [{ value: 'w1', label: 'Ward 1' }]);
  const view = show(
    schemaOf([text('ward', { type: 'select', options: { source: 'catalog', catalog: 'cities' } })]),
    { value: { ward: 'hn' } },
    { config: catalog({ search }) },
  );
  // The label of the value comes from the whole list when the catalog has no `labels`.
  expect(await screen.findByText('Ha Noi')).toBeInTheDocument();
  await user.click(screen.getByRole('combobox', { name: 'WARD' }));
  await user.click(await screen.findByRole('option', { name: 'Ward 1' }));
  expect(search).toHaveBeenCalledWith('', {}, expect.objectContaining({ value: { ward: 'hn' } }));
  expect(view.value).toEqual({ ward: 'w1' });
});

it('shows the label of a value from a catalog in view mode, as a link when the form asks for it', async () => {
  show(
    schemaOf([
      text('city', {
        type: 'select',
        hyperlink: 'https://example.com/${city}?t=${tenant}',
        options: { source: 'catalog', catalog: 'cities' },
      }),
    ]),
    { value: { city: 'hn' }, variables: { tenant: 'a b' }, viewed: true },
    { config: catalog() },
  );
  expect(await screen.findByText('Ha Noi')).toBeVisible();
  expect(screen.getByRole('link')).toHaveAttribute('href', 'https://example.com/hn?t=a%20b');
});

it('says once that a catalog is missing', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const view = show(
    schemaOf([text('city', { type: 'select', options: { source: 'catalog', catalog: 'gone' } })]),
  );
  await view.set({ value: { city: 'x' } });
  await waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
  expect(String(warn.mock.calls[0]?.[0])).toContain('gone');
});

it('shows HTML without scripts, fixed or from the application, and has no field for it', async () => {
  const content = vi.fn(async (params: Json) => '<i>Terms ' + params['lang'] + '</i>');
  const view = show(
    schemaOf([
      {
        id: 'a',
        type: 'html',
        label: 'A',
        content: '<b>Dear ${name}</b><img src=x onerror=alert(1)><script>1</script>',
        variables: { name: 'Lan' },
      },
      {
        id: 'b',
        key: 'b',
        type: 'html',
        label: 'B',
        definition: 'terms',
        query: [{ name: 'lang', value: { variable: 'lang' } }],
      },
    ]),
    { variables: { lang: 'en' } },
    { config: { htmlDefinitions: [{ id: 'terms', label: 'Terms', type: 'query', params: [], content }] } },
  );
  expect(screen.getByText('Dear Lan').tagName).toBe('B');
  expect(view.container.querySelector('script, [onerror]')).toBeNull();
  expect((await screen.findByText('Terms en')).tagName).toBe('I');
  await view.set({ variables: { lang: 'vi' } });
  expect(await screen.findByText('Terms vi')).toBeVisible();
  expect(view.control('b')).toBeUndefined();
});

it('sends waiting files on upload() only, and gives the new value back', async () => {
  const upload = vi.fn(async (files: readonly File[]) => files.map((file) => 'id-of-' + file.name));
  const view = show(schemaOf([text('files', { type: 'upload' })]), { value: { note: 'n' } }, { upload });
  const picker = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  await userEvent.setup().upload(picker, new File(['x'], 'a.pdf', { type: 'application/pdf' }));
  await screen.findByText('a.pdf');
  await view.run(() => view.form.submit());
  expect(upload).not.toHaveBeenCalled();
  expect(view.actions[0]?.value['note']).toBe('n');
  const saved = await view.run(() => view.form.upload());
  expect(saved).toEqual({ note: 'n', files: ['id-of-a.pdf'] });
  expect(view.value).toEqual(saved);
});

it('works out today in the time zone of the application', async () => {
  vi.useFakeTimers({ now: new Date('2026-08-14T17:30:00Z'), toFake: ['Date'] });
  try {
    const day = (key: string, subtype: string, limit: string) =>
      text(key, { type: 'datetime', subtype, validation: { [limit]: 'today' } });
    const view = show(
      schemaOf([day('from', 'datetime', 'min'), day('to', 'datetime', 'max'), day('on', 'date', 'min')]),
      { value: { from: '2026-08-14T17:00:00Z', to: '2026-08-15T16:59:00Z', on: '2026-08-14T17:00:00Z' } },
      { core: { timeZone: 'Asia/Ho_Chi_Minh' } },
    );
    const states = () => ['from', 'to', 'on'].map((key) => view.control(key)!.invalid);
    expect(states()).toEqual([false, false, false]);
    await view.set({
      value: { from: '2026-08-14T16:59:00Z', to: '2026-08-15T17:00:00Z', on: '2026-08-13T17:00:00Z' },
    });
    expect(states()).toEqual([true, true, true]);
    await view.set({ value: { from: '1960-05-19T16:00:00Z', on: '1960-05-19T16:00:00Z' }, viewed: true });
    expect(view.container).toHaveTextContent('20/05/1960 00:00');
    expect(view.container).toHaveTextContent(/ON\s*20\/05\/1960/);
  } finally {
    vi.useRealTimers();
  }
});
