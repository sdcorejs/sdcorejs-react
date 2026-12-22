import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../core/index.js';
import { SdServicesProvider } from '../provider.js';
import { SdNotifyService, useSdNotify } from './index.js';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

function setup() {
  let service!: SdNotifyService;
  function Capture() {
    service = useSdNotify();
    return null;
  }
  const view = render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdServicesProvider>
        <button>Page</button>
        <Capture />
      </SdServicesProvider>
    </SdCoreProvider>,
  );
  const toasts = () => [...document.querySelectorAll<HTMLElement>('.sd-toast')];
  return { service, toasts, ...view };
}
const live = (role: 'status' | 'alert') => document.querySelector(`.sd-notify__live[role="${role}"]`);

it('shows success and info at once, newest first, and keeps five', () => {
  const { service, toasts } = setup();
  act(() => {
    service.success('Saved');
    service.info('Synced', { title: 'Branch 2' });
  });
  expect(toasts().map(({ dataset }) => dataset.type)).toEqual(['info', 'success']);
  expect(within(toasts()[0]!).getByText('Branch 2')).toBeVisible();
  expect(within(toasts()[1]!).getByText('Success')).toBeVisible();
  act(() => {
    for (const name of ['1', '2', '3', '4']) service.success(name);
  });
  expect(service.toasts.value.map(({ message }) => message)).toEqual(['4', '3', '2', '1', 'Synced']);
});

it('collects errors that arrive together and removes repeated text', () => {
  const { service, toasts } = setup();
  act(() => service.error('Offline'));
  pass(400);
  act(() => service.error(['Offline', 'Timeout', 'Denied'], { title: 'Sync' }));
  pass(499);
  expect(toasts()).toHaveLength(0);
  pass(1);
  const [toast] = toasts();
  expect(toast).toHaveTextContent('Sync (3)');
  expect(
    within(toast!)
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual(['Offline', 'Timeout']);
  fireEvent.click(within(toast!).getByRole('button', { expanded: false }));
  expect(within(toast!).getAllByRole('listitem')).toHaveLength(3);
});

it('clears messages that are still being collected', () => {
  const { service, toasts } = setup();
  act(() => {
    service.error('Old');
    service.warning('Careful');
    service.clearByType('error');
  });
  pass(500);
  expect(toasts().map(({ dataset }) => dataset.type)).toEqual(['warning']);
  act(() => {
    service.error('Old');
    service.clearAll();
    service.error('New');
  });
  pass(500);
  expect(service.toasts.value.map(({ message }) => message)).toEqual(['New']);
});

it('leaves after its time, and waits while it is used', () => {
  const { service, toasts } = setup();
  act(() => service.success('Saved'));
  pass(2900);
  fireEvent.mouseEnter(toasts()[0]!);
  pass(10_000);
  expect(toasts()).toHaveLength(1);
  act(() => within(toasts()[0]!).getByRole('button').focus());
  fireEvent.mouseLeave(toasts()[0]!);
  pass(10_000);
  expect(toasts()).toHaveLength(1);
  act(() => screen.getByText('Page').focus());
  pass(100);
  expect(toasts()[0]).toHaveAttribute('data-closing');
  pass(200);
  expect(toasts()).toHaveLength(0);
});

it('stays with a duration of zero and returns the focus when it is closed', () => {
  const { service, toasts } = setup();
  const action = vi.fn();
  act(() => service.info('Job ready', { duration: 0, actionLabel: 'Open', onAction: action }));
  pass(60_000);
  const open = screen.getByRole('button', { name: 'Open' });
  fireEvent.click(open);
  // The message fades out for a moment. Another click must not run the action again.
  fireEvent.click(open);
  expect(action).toHaveBeenCalledTimes(1);
  pass(200);
  expect(toasts()).toHaveLength(0);
  act(() => service.info('Job ready', { duration: 0 }));
  const page = screen.getByText('Page');
  act(() => page.focus());
  const close = within(toasts()[0]!).getByRole('button', { name: /close/i });
  act(() => close.focus());
  fireEvent.click(close);
  expect(page).toHaveFocus();
  pass(200);
  expect(toasts()).toHaveLength(0);
});

it('announces through regions that are on the page before the message', () => {
  const { service } = setup();
  const [status, alert] = [live('status'), live('alert')];
  expect(status).toBeEmptyDOMElement();
  act(() => {
    service.success(
      <>
        Order <b>42</b> saved
      </>,
    );
    service.error(['Offline', 'Timeout']);
  });
  pass(500);
  expect(live('status')).toBe(status);
  expect(status).toHaveTextContent('Success: Order 42 saved');
  expect(alert).toHaveTextContent('Error (2): Offline. Timeout');
});

it('does nothing after the provider is removed', async () => {
  const { service, unmount } = setup();
  act(() => service.error('Late'));
  unmount();
  await act(async () => {
    await Promise.resolve();
  });
  service.error('Later');
  service.success('Later');
  vi.advanceTimersByTime(1000);
  expect(service.toasts.value).toEqual([]);
  expect(document.querySelector('.sd-notify')).toBeNull();
});
