import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigProvider } from 'antd';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../core/index.js';
import { SdServicesProvider } from '../provider.js';
import { SdConfirmService, useSdConfirm } from './index.js';

function setup({ width = 1200, motion = false } = {}) {
  let service!: SdConfirmService;
  function Capture() {
    service = useSdConfirm();
    return null;
  }
  const viewport = { innerWidth: width, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  const configuration = { viewport: { viewport } };
  const view = render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      {/* jsdom has no CSS animation timeline. */}
      <ConfigProvider theme={{ token: { motion } }}>
        <SdServicesProvider configuration={configuration}>
          <Capture />
        </SdServicesProvider>
      </ConfigProvider>
    </SdCoreProvider>,
  );
  /** Ask, and wait until the dialog is loaded. */
  async function ask<T>(run: (service: SdConfirmService) => Promise<T>) {
    const answer = vi.fn();
    const refusal = vi.fn();
    act(() => void run(service).then(answer, refusal));
    return { answer, refusal, dialog: await screen.findByRole('dialog', undefined, { timeout: 20_000 }) };
  }
  return { service, ask, ...view };
}

it('resolves when the user accepts and starts on the safe button', async () => {
  const user = userEvent.setup();
  const { ask } = setup();
  const { answer, refusal, dialog } = await ask(({ confirm }) =>
    confirm('Delete order 42?', { title: 'Delete', yesTitle: 'Delete it', yesButtonColor: 'error' }),
  );
  expect(dialog).toHaveAccessibleName('Delete');
  expect(within(dialog).getByText('Delete order 42?')).toBeInTheDocument();
  await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus());
  await user.keyboard('{Escape}');
  expect(refusal).not.toHaveBeenCalled();
  await user.click(within(dialog).getByRole('button', { name: 'Delete it' }));
  await waitFor(() => expect(answer).toHaveBeenCalledWith(null));
  expect(refusal).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('rejects with CANCEL from the button, Escape, navigation and teardown', async () => {
  const user = userEvent.setup();
  const { ask, unmount } = setup();
  const first = await ask(({ confirm }) => confirm('One'));
  await user.click(within(first.dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(first.refusal).toHaveBeenCalledWith('CANCEL'));
  const second = await ask(({ confirm }) => confirm('Two', { enableBackdropClose: true }));
  await waitFor(() => expect(second.dialog).toContainElement(document.activeElement as HTMLElement));
  await user.keyboard('{Escape}');
  await waitFor(() => expect(second.refusal).toHaveBeenCalledWith('CANCEL'));
  const third = await ask(({ confirm }) => confirm('Three'));
  act(() => void window.dispatchEvent(new PopStateEvent('popstate')));
  await waitFor(() => expect(third.refusal).toHaveBeenCalledWith('CANCEL'));
  const last = await ask(({ confirm }) => confirm('Four', { closeOnNavigation: false }));
  act(() => void window.dispatchEvent(new PopStateEvent('popstate')));
  expect(last.refusal).not.toHaveBeenCalled();
  unmount();
  await waitFor(() => expect(last.refusal).toHaveBeenCalledWith('CANCEL'));
});

it('returns the text and keeps accept disabled while a required answer is blank', async () => {
  const user = userEvent.setup();
  const { ask } = setup();
  const { answer, dialog } = await ask(({ withInput }) =>
    withInput('Why do you reject it?', { required: true, maxlength: 10 }),
  );
  const accept = within(dialog).getByRole('button', { name: 'Yes' });
  const field = within(dialog).getByRole('textbox', { name: 'Why do you reject it?' });
  await waitFor(() => expect(field).toHaveFocus());
  expect(accept).toBeDisabled();
  await user.type(field, '   ');
  expect(accept).toBeDisabled();
  await user.type(field, 'Late');
  await user.click(accept);
  await waitFor(() => expect(answer).toHaveBeenCalledWith('Late'));
});

const items = [
  { id: 'a', name: 'Wrong price' },
  { id: 'b', name: 'Out of stock' },
];
it('gives an empty answer to an optional question that was not touched', async () => {
  const user = userEvent.setup();
  const { ask } = setup();
  const list = { items: [{ id: 1, name: 'One' }], valueField: 'id', displayField: 'name' };
  const questions: [(service: SdConfirmService) => Promise<unknown>, unknown][] = [
    [({ withInput }) => withInput('Note?'), ''],
    [({ withRadio }) => withRadio('Which?', list), ''],
    [({ withSelect }) => withSelect('Which?', list), null],
    [({ withSelect }) => withSelect('Which?', { ...list, multiple: true }), []],
    [({ withDate }) => withDate('When?'), ''],
  ];
  for (const [question, expected] of questions) {
    const { answer, dialog } = await ask(question);
    if (question === questions[1]?.[0])
      expect(within(dialog).getByRole('radiogroup')).toHaveAccessibleName('Which?');
    await user.click(within(dialog).getByRole('button', { name: 'Yes' }));
    await waitFor(() => expect(answer).toHaveBeenCalledWith(expected));
  }
});

it('returns the chosen option', async () => {
  const user = userEvent.setup();
  const { ask } = setup();
  const option = { items, valueField: 'id', displayField: 'name', required: true };
  const radio = await ask(({ withRadio }) => withRadio('Reason', option));
  expect(within(radio.dialog).getByRole('button', { name: 'Yes' })).toBeDisabled();
  await user.click(within(radio.dialog).getByRole('radio', { name: 'Out of stock' }));
  await user.click(within(radio.dialog).getByRole('button', { name: 'Yes' }));
  await waitFor(() => expect(radio.answer).toHaveBeenCalledWith('b'));

  const select = await ask(({ withSelect }) => withSelect('Reason', { ...option, defaultValue: 'a' }));
  expect(within(select.dialog).getByRole('combobox', { name: /Reason/ })).toBeInTheDocument();
  await user.click(within(select.dialog).getByRole('button', { name: 'Yes' }));
  await waitFor(() => expect(select.answer).toHaveBeenCalledWith('a'));
});

it('asks for a date and a date with time', async () => {
  const user = userEvent.setup();
  const { ask } = setup();
  const date = await ask(({ withDate }) => withDate('Delivery', { defaultValue: '2026-12-17' }));
  expect(within(date.dialog).getByRole('textbox', { name: /Delivery/ })).toHaveValue('17/12/2026');
  await user.click(within(date.dialog).getByRole('button', { name: 'Yes' }));
  await waitFor(() => expect(date.answer).toHaveBeenCalledWith('2026-12-17'));
  const time = await ask(({ withDatetime }) => withDatetime('Pickup', { required: true }));
  expect(within(time.dialog).getByRole('button', { name: 'Yes' })).toBeDisabled();
  expect(within(time.dialog).getByRole('textbox', { name: /Pickup/ })).toHaveValue('');
});

it('shows no error while the cancel button is pressed', async () => {
  const user = userEvent.setup();
  const { ask } = setup();
  const { refusal, dialog } = await ask(({ withDate }) => withDate('When?', { required: true }));
  await waitFor(() => expect(within(dialog).getByRole('textbox')).toHaveFocus());
  const cancel = within(dialog).getByRole('button', { name: 'No' });
  await user.pointer({ keys: '[MouseLeft>]', target: cancel });
  expect(within(dialog).queryByRole('alert')).toBeNull();
  await user.pointer({ keys: '[/MouseLeft]', target: cancel });
  await waitFor(() => expect(refusal).toHaveBeenCalledWith('CANCEL'));
});

it('uses a sheet with the main action on top on a phone', async () => {
  const { ask } = setup({ width: 390 });
  const { dialog } = await ask(({ confirm }) => confirm('Leave?'));
  expect(dialog.closest('.sd-confirm--sheet')).not.toBeNull();
  expect(
    within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent),
  ).toEqual(['OK', 'Cancel']);
});

it('answers when the closing animation never ends', async () => {
  const user = userEvent.setup();
  const { ask } = setup({ motion: true });
  const { answer, dialog } = await ask(({ confirm }) => confirm('Leave?'));
  await user.click(within(dialog).getByRole('button', { name: 'OK' }));
  await waitFor(() => expect(answer).toHaveBeenCalledWith(null), { timeout: 3000 });
});

it('rejects after it was destroyed', async () => {
  const service = new SdConfirmService();
  const open = service.confirm('One');
  service.destroy();
  await expect(open).rejects.toBe('CANCEL');
  await expect(service.confirm('Two')).rejects.toBe('CANCEL');
});

it('offers several actions, with the safe one first and the main one last', async () => {
  const user = userEvent.setup();
  const actions = [
    { value: 'stay', title: 'Stay' },
    { value: 'discard', title: 'Discard', color: 'warning' },
    { value: 'save', title: 'Save' },
  ] as const;
  const { ask, service } = setup();
  const first = await ask(({ withActions }) => withActions('Not saved', { title: 'Leave?', actions }));
  const buttons = within(first.dialog).getAllByRole('button');
  expect(buttons.map(({ textContent }) => textContent)).toEqual(['Stay', 'Discard', 'Save']);
  expect(buttons.map(({ dataset }) => [dataset.type, dataset.color, dataset.autoid])).toEqual([
    ['light', 'secondary', 'components-button-confirm-action-stay'],
    ['light', 'warning', 'components-button-confirm-action-discard'],
    ['fill', 'primary', 'components-button-confirm-action-save'],
  ]);
  // The icon warns about the risky action, not the main one.
  expect(first.dialog.querySelector('[data-tone]')).toHaveAttribute('data-tone', 'warning');
  await waitFor(() => expect(buttons[0]).toHaveFocus());
  await user.click(buttons[1]!);
  await waitFor(() => expect(first.answer).toHaveBeenCalledWith('discard'));
  const second = await ask(({ withActions }) =>
    withActions('Not saved', { actions, enableBackdropClose: true }),
  );
  await waitFor(() => expect(second.dialog).toContainElement(document.activeElement as HTMLElement));
  await user.keyboard('{Escape}');
  await waitFor(() => expect(second.refusal).toHaveBeenCalledWith('CANCEL'));
  await expect(service.withActions('Nothing', { actions: [] })).rejects.toThrow(/at least one action/);
  expect(screen.queryByRole('dialog')).toBeNull();
}, 60_000);

it('puts the main action on top of a sheet and keeps the focus on the safe one', async () => {
  const { ask } = setup({ width: 390 });
  const { dialog } = await ask(({ withActions }) =>
    withActions('Not saved', {
      actions: [
        { value: 'stay', title: 'Stay' },
        { value: 'save', title: 'Save' },
      ],
    }),
  );
  const buttons = within(dialog).getAllByRole('button');
  expect(buttons.map(({ textContent }) => textContent)).toEqual(['Save', 'Stay']);
  await waitFor(() => expect(buttons[1]).toHaveFocus());
}, 60_000);
