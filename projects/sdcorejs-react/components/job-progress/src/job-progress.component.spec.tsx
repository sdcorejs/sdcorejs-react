import '@testing-library/jest-dom/vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdServicesProvider, useSdServices, type SdTaskService } from '../../../services/index.js';
import { SdJobProgress } from '../index.js';

it('names the bar and clamps its value', () => {
  const { rerender, container } = render(
    <SdJobProgress state={{ id: '1', status: 'running', progress: 140, title: 'Export' }} />,
  );
  const bar = screen.getByRole('progressbar', { name: 'Export: Đang thực hiện' });
  expect(bar).toHaveAttribute('aria-valuenow', '100');
  expect(screen.getByText('100%')).toBeVisible();
  rerender(<SdJobProgress state={{ id: '1', status: 'running', message: 'Row 3' }} mode="details" />);
  expect(bar).not.toHaveAttribute('aria-valuenow');
  expect(bar).toHaveAttribute('data-indeterminate', 'true');
  expect(screen.getByText('Row 3')).toBeVisible();
  rerender(<SdJobProgress state={{ id: '1', status: 'failed', error: new Error('Disk full') }} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Disk full');
  expect(screen.queryByRole('progressbar')).toBeNull();
  rerender(<SdJobProgress />);
  // Only the empty place of the next message stays.
  expect(container.textContent).toBe('');
  expect(container.firstElementChild!.children).toHaveLength(1);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

it('says a new status, and not each new number', () => {
  const { rerender } = render(<SdJobProgress state={{ id: '1', status: 'running', progress: 10 }} />);
  const live = screen.getByRole('status');
  expect(live).toHaveTextContent('Đang thực hiện');
  rerender(<SdJobProgress state={{ id: '1', status: 'running', progress: 20 }} />);
  expect(live).toHaveTextContent(/^Đang thực hiện$/);
  expect(document.querySelectorAll('[aria-live]')).toHaveLength(0);
});

it('offers the action that fits the status', async () => {
  const user = userEvent.setup();
  const cancel = vi.fn();
  const retry = vi.fn();
  const { rerender } = render(
    <SdJobProgress state={{ id: '1', status: 'queued' }} onCancel={cancel} onRetry={retry} />,
  );
  await user.click(screen.getByRole('button', { name: 'Hủy' }));
  rerender(<SdJobProgress state={{ id: '1', status: 'cancelled' }} onRetry={retry} />);
  await user.click(screen.getByRole('button', { name: 'Thử lại' }));
  expect([cancel.mock.calls.length, retry.mock.calls.length]).toEqual([1, 1]);
  rerender(<SdJobProgress state={{ id: '1', status: 'failed' }} showActions={false} />);
  expect(screen.queryByRole('button')).toBeNull();
});

it('follows a watched task and asks the service to cancel or retry', async () => {
  const user = userEvent.setup();
  let tasks!: SdTaskService;
  function Grab() {
    tasks = useSdServices().task;
    return null;
  }
  const stop = vi.fn();
  render(
    <SdServicesProvider>
      <Grab />
      <SdJobProgress taskId="export" onCancel={stop} />
    </SdServicesProvider>,
  );
  expect(screen.queryByRole('progressbar')).toBeNull();
  act(() => {
    tasks.watch({ id: 'export', source: { mode: 'manual' } });
    tasks.update('export', { status: 'running', progress: 20, title: 'Export' });
  });
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '20');
  await user.click(screen.getByRole('button', { name: 'Hủy' }));
  expect(stop).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('Đã hủy')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Thử lại' }));
  expect(screen.getByText('Đang chờ')).toBeVisible();
});
