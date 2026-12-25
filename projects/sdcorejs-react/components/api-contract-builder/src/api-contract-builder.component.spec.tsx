import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigProvider } from 'antd';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import {
  SD_API_CONTRACT_CONFIGURATION,
  SD_API_CONTRACT_SAMPLE_ENVIRONMENT,
  SdApiContractBuilder,
  sdApiContractCreateSample,
  sdApiContractInvalidSample,
  sdApiContractSearchSample,
  type SdApiContract,
  type SdApiContractBuilderProps,
} from '../index.js';

function setup(props: SdApiContractBuilderProps = {}, env = SD_API_CONTRACT_SAMPLE_ENVIRONMENT) {
  const change = vi.fn<(contract: SdApiContract) => void>();
  function Owner(own: SdApiContractBuilderProps) {
    const [model, setModel] = useState(own.model);
    return (
      <SdApiContractBuilder
        {...own}
        model={model}
        onModelChange={(next) => {
          change(next);
          setModel(next);
        }}
      />
    );
  }
  const user = userEvent.setup();
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SD_API_CONTRACT_CONFIGURATION value={env}>
          <Owner {...props} />
        </SD_API_CONTRACT_CONFIGURATION>
      </SdCoreProvider>
    </ConfigProvider>,
  );
  const last = () => change.mock.lastCall![0];
  const step = (name: RegExp) =>
    user.click(within(screen.getByRole('navigation')).getByRole('button', { name }));
  return { user, change, last, step };
}
const drawer = () => screen.findByRole('dialog');
const nameField = async () =>
  within(await drawer()).getByRole<HTMLInputElement>('textbox', { name: /^Name/ });
async function pick(user: ReturnType<typeof userEvent.setup>, field: HTMLElement, option: RegExp) {
  await user.click(field);
  const options = await waitFor(() => {
    const found = screen.getAllByRole('option', { name: option });
    expect(found.length).toBeGreaterThan(0);
    return found;
  });
  await user.click(document.querySelector(`.ant-select-item-option[title]`) ? options.at(-1)! : options[0]!);
}

it('starts with an empty contract', async () => {
  const { user, last, change } = setup();
  await user.click(screen.getByRole('button', { name: /Create/ }));
  expect(change).toHaveBeenCalledOnce();
  expect(last()).toEqual({
    contractVersion: 1,
    code: '',
    name: '',
    input: { schema: { type: 'object', properties: {} } },
    req: { method: 'GET', url: '' },
    res: { status: 200 },
    output: { schema: { type: 'object', properties: {} } },
  });
  expect(screen.getByRole('button', { name: /^1/ })).toHaveAttribute('aria-current', 'step');
});

it('leaves a contract alone that is only shown', () => {
  const { change } = setup({ model: sdApiContractSearchSample(), mode: 'view' });
  expect(screen.getByText('product.search')).toBeVisible();
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(change).not.toHaveBeenCalled();
});

it('tells what is wrong once, and validity only when it turns', async () => {
  const onDiagnosticsChange = vi.fn();
  const onValidChange = vi.fn();
  const { user } = setup({ model: sdApiContractSearchSample(), onDiagnosticsChange, onValidChange });
  expect(onDiagnosticsChange).toHaveBeenCalledExactlyOnceWith([]);
  expect(onValidChange.mock.calls).toEqual([[true]]);
  const code = screen.getByRole('textbox', { name: 'Contract code' });
  await user.type(code, 'x');
  expect(onDiagnosticsChange).toHaveBeenCalledOnce();
  await user.clear(code);
  expect(onDiagnosticsChange.mock.lastCall![0]).toEqual([
    expect.objectContaining({ code: 'contract.code.empty' }),
  ]);
  expect(onValidChange.mock.calls).toEqual([[true], [false]]);
});

it('adds a field in a drawer and refuses a name that is taken', async () => {
  const { user, change, last, step } = setup({ model: sdApiContractSearchSample() });
  await step(/Input/);
  await user.click(screen.getByRole('button', { name: 'Add property' }));
  const save = within(await drawer()).getByRole('button', { name: 'Save' });
  expect(save).toBeDisabled();
  await user.type(await nameField(), 'page');
  expect(within(await drawer()).getByText(/already used/)).toBeVisible();
  expect(save).toBeDisabled();
  await user.type(await nameField(), 'Size');
  await user.click(save);
  expect(change).toHaveBeenCalledOnce();
  expect(Object.keys((last().input.schema as { properties: object }).properties)).toEqual([
    'keyword',
    'page',
    'createdFrom',
    'pageSize',
  ]);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('keeps the place of a field with a new name', async () => {
  const { user, last, step } = setup({ model: sdApiContractSearchSample() });
  await step(/Request/);
  await user.click(screen.getByRole('button', { name: /^page number/ }));
  await user.type(await nameField(), 'Index');
  await user.click(within(await drawer()).getByRole('button', { name: 'Save' }));
  expect(Object.keys(last().req.query!)).toEqual(['keyword', 'pageIndex', 'createdFrom']);
  expect(last().req.query!['pageIndex']).toEqual({ type: 'number', source: '${input.page}' });
});

it('asks before it throws away a draft', async () => {
  const { user, change, step } = setup({ model: sdApiContractSearchSample() });
  await step(/Input/);
  await user.click(screen.getByRole('button', { name: /^keyword/ }));
  await user.type(await nameField(), 's');
  await user.click(within(await drawer()).getByRole('button', { name: 'Cancel' }));
  const question = await screen.findByRole('alertdialog');
  await waitFor(() => expect(within(question).getAllByRole('button').at(-1)).toHaveFocus());
  await user.click(within(question).getAllByRole('button').at(-1)!);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await new Promise((done) => setTimeout(done, 310));
  await user.click(within(await drawer()).getByRole('button', { name: 'Cancel' }));
  await user.click(within(await screen.findByRole('alertdialog')).getAllByRole('button')[0]!);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(change).not.toHaveBeenCalled();
});

it('closes without a question when nothing changed', async () => {
  const { user, step } = setup({ model: sdApiContractSearchSample() });
  await step(/Input/);
  await user.click(screen.getByRole('button', { name: /^keyword/ }));
  await user.click(within(await drawer()).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('edits a field inside a field without touching the outer one', async () => {
  const model = sdApiContractCreateSample();
  model.input.schema = {
    type: 'object',
    properties: {
      customer: {
        type: 'object',
        label: 'Customer',
        properties: { id: { type: 'string' }, address: { type: 'object', properties: {} } },
      },
    },
  };
  const { user, last, step } = setup({ model });
  await step(/Input/);
  await user.click(screen.getByRole('button', { name: /^customer/ }));
  await user.click(within(await drawer()).getByRole('button', { name: /^id/ }));
  await waitFor(async () => expect(await nameField()).toHaveValue('id'));
  await waitFor(async () => expect(await nameField()).toHaveFocus());
  await user.type(within(await drawer()).getByRole('textbox', { name: 'Label' }), 'Its number');
  await user.type(await nameField(), 'entifier');
  expect(within(await drawer()).getByRole('textbox', { name: 'Label' })).toHaveValue('Its number');
  // Back to the outer field over the path above the form.
  await user.click(
    within(within(await drawer()).getByRole('navigation')).getByRole('button', { name: 'customer' }),
  );
  expect(await nameField()).toHaveValue('customer');
  await user.click(within(await drawer()).getByRole('button', { name: 'Add property' }));
  await user.click(within(await drawer()).getByRole('button', { name: 'Remove address' }));
  await user.click(within(await drawer()).getByRole('button', { name: 'Save' }));
  expect(last().input.schema).toEqual({
    type: 'object',
    properties: {
      customer: {
        type: 'object',
        label: 'Customer',
        properties: { identifier: { type: 'string', label: 'Its number' }, truong: { type: 'string' } },
      },
    },
  });
});

it('offers the sources a field can read', async () => {
  const { user, step, last } = setup({ model: sdApiContractSearchSample() });
  await step(/Request/);
  await user.click(screen.getByRole('button', { name: /^x-user-id/ }));
  const source = within(await drawer()).getByRole('combobox', { name: 'Source expression' });
  await user.click(source);
  const offered = await waitFor(() => {
    const names = [...document.querySelectorAll('.ant-select-item-option-content')].map(
      (item) => item.textContent,
    );
    expect(names).toContain('input.keyword — string');
    return names;
  });
  expect(offered).toEqual(
    expect.arrayContaining(['env.token — string · sensitive', 'input.createdFrom — datetime']),
  );
  expect(offered.join()).not.toContain('input.page');
  await user.click(
    screen.getByText('input.keyword — string', { selector: '.ant-select-item-option-content' }),
  );
  await user.click(within(await drawer()).getByRole('button', { name: 'Save' }));
  expect(last().req.headers!['x-user-id']).toEqual({ type: 'string', source: '${input.keyword}' });
});

it('keeps the text field of a template while it looks like one source', async () => {
  const { user, step, last } = setup({ model: sdApiContractSearchSample() });
  await step(/Request/);
  await user.click(screen.getByRole('button', { name: /^Authorization/ }));
  const template = within(await drawer()).getByRole('textbox', { name: 'Source expression' });
  expect(template).toHaveValue('Bearer ${env.token}');
  fireEvent.change(template, { target: { value: '${env.token}' } });
  expect(within(await drawer()).getByRole('textbox', { name: 'Source expression' })).toHaveValue(
    '${env.token}',
  );
  await user.click(within(await drawer()).getByRole('button', { name: 'Save' }));
  expect(last().req.headers!['Authorization']).toEqual({ type: 'string', source: '${env.token}' });
});

it('takes a part of the response as output, as a copy with sources', async () => {
  const { user, step, last } = setup({ model: sdApiContractSearchSample() });
  await step(/Output/);
  await pick(user, screen.getByRole('combobox'), /^body —/);
  expect(last().output.schema).toMatchObject({
    type: 'object',
    properties: {
      items: { type: 'array', required: true, source: '${res.body.items}' },
      total: { type: 'number', source: '${res.body.total}' },
    },
  });
});

it('keeps the text of the status codes and passes numbers on', async () => {
  const { user, step, last } = setup({ model: sdApiContractSearchSample() });
  await step(/Response/);
  const status = screen.getByRole('textbox', { name: /^Success status/ });
  await user.type(status, ', 201');
  expect(status).toHaveValue('200, 201');
  expect(last().res.status).toEqual([200, 201]);
  await user.clear(status);
  expect(last().res.status).toEqual([]);
  await user.type(status, '2x');
  expect(status).toHaveValue('2x');
  expect(last().res.status).toBeNaN();
});

it('removes a field and gives the focus to the next', async () => {
  const { user, step, last } = setup({ model: sdApiContractSearchSample() });
  await step(/Input/);
  await user.click(screen.getByRole('button', { name: 'Remove keyword' }));
  expect(Object.keys((last().input.schema as { properties: object }).properties)).toEqual([
    'page',
    'createdFrom',
  ]);
  expect(screen.getByRole('button', { name: /^page/ })).toHaveFocus();
});

it('adds and removes a body', async () => {
  const { user, step, last } = setup({ model: sdApiContractSearchSample() });
  await step(/Request/);
  await user.click(screen.getByRole('button', { name: 'Add a body' }));
  expect(last().req.body).toEqual({ type: 'object', properties: {} });
  await new Promise((done) => setTimeout(done, 310));
  await user.click(screen.getByRole('button', { name: 'Remove the body' }));
  expect('body' in last().req).toBe(false);
});

it('leads from a problem to its step', async () => {
  const { user, step } = setup({ model: sdApiContractInvalidSample() });
  await step(/Review/);
  const line = document.querySelector<HTMLElement>("[data-code^='req.'] button")!;
  await user.click(line);
  const button = within(screen.getByRole('navigation')).getByRole('button', { name: /Request/ });
  expect(button).toHaveAttribute('aria-current', 'step');
  expect(button).toHaveFocus();
});

it('reads JSON that is typed or pasted', async () => {
  const onDiagnosticsChange = vi.fn();
  const { change, last, step } = setup({ model: sdApiContractSearchSample(), onDiagnosticsChange });
  await step(/Review/);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox');
  fireEvent.change(editor, { target: { value: '{ "contractVersion": 1,' } });
  expect(change).not.toHaveBeenCalled();
  expect(onDiagnosticsChange.mock.lastCall![0]).toEqual([
    expect.objectContaining({ code: 'contract.invalid' }),
  ]);
  // Typed text stays until the author leaves the editor.
  const typed = '{"name":"N","code":"c","contractVersion":1}';
  fireEvent.change(editor, { target: { value: typed } });
  expect(last()).toEqual({ name: 'N', code: 'c', contractVersion: 1 });
  expect(editor).toHaveValue(typed);
  fireEvent.blur(editor);
  expect(editor.value).toMatch(/^\{\n {2}"contractVersion": 1,\n {2}"code": "c"/);
  // Pasted text gets its order at once.
  fireEvent.paste(editor);
  fireEvent.change(editor, { target: { value: '{"name":"M","code":"d","contractVersion":1}' } });
  expect(editor.value).toMatch(/^\{\n {2}"contractVersion": 1,\n {2}"code": "d"/);
  // Half typed JSON is gone with its step, and its problem too.
  fireEvent.change(editor, { target: { value: '{' } });
  await step(/General/);
  expect(JSON.stringify(onDiagnosticsChange.mock.lastCall![0])).not.toContain('contract.invalid');
});

it('shows a contract without its layers', async () => {
  const { step } = setup({ model: { contractVersion: 1, code: 'a', name: 'b' } as SdApiContract });
  for (const name of [/Input/, /Request/, /Response/, /Output/]) {
    await step(name);
    expect(screen.getByText(/does not have this section|section/i)).toBeVisible();
  }
});

it('keeps every step open to read while it is disabled', async () => {
  const { step } = setup({ model: sdApiContractSearchSample(), disabled: true });
  expect(screen.getByRole('textbox', { name: 'Contract code' })).toBeDisabled();
  await step(/Input/);
  expect(screen.getByText('keyword')).toBeVisible();
  expect(screen.queryByRole('button', { name: /keyword/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add property' })).toBeNull();
});
