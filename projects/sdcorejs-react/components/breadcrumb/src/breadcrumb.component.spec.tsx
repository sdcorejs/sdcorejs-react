import '@testing-library/jest-dom/vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdBreadcrumb, type SdBreadcrumbItem } from '../index.js';

const texts = () => screen.getAllByRole('listitem').map((item) => item.textContent);

it('links every level but the current page', async () => {
  const user = userEvent.setup();
  const activate = vi.fn((_: SdBreadcrumbItem, event: { preventDefault(): void }) => event.preventDefault());
  const items = [
    { label: 'Home', url: '/', icon: 'home' },
    { label: 'Orders', clickable: true },
    { label: 'Locked', url: '/locked', disabled: true },
    { label: 'Bad', url: 'javascript:alert(1)' },
    { label: 'DH-1', url: '/orders/1' },
  ];
  render(<SdBreadcrumb items={items} onItemActivate={activate} />);
  expect(screen.getByRole('navigation', { name: 'Đường dẫn' })).toBeVisible();
  expect(texts()).toEqual(['Home', 'Orders', 'Locked', 'Bad', 'DH-1']);
  expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/']);
  expect(screen.getByText('DH-1').closest('[aria-current]')).toHaveAttribute('aria-current', 'page');
  await user.click(screen.getByRole('link', { name: 'Home' }));
  await user.click(screen.getByRole('button', { name: 'Orders' }));
  expect(activate.mock.calls.map(([item]) => item)).toEqual([items[0], items[1]]);
});

it.each([
  [5, ['1', '…', '4', '5', '6']],
  [4, ['1', '…', '5', '6']],
  [1, ['1', '…', '6']],
  ['x', ['1', '…', '4', '5', '6']],
  [6, ['1', '2', '3', '4', '5', '6']],
])('folds the middle for maxItems %s', (maxItems, expected) => {
  const items = ['1', '2', '3', '4', '5', '6'].map((label) => ({ label }));
  render(<SdBreadcrumb items={items} maxItems={maxItems} />);
  expect(texts()).toEqual(expected);
});

it('shows the hidden levels on a press, and moves the focus to the first of them', async () => {
  const user = userEvent.setup();
  const items = ['1', '2', '3', '4', '5', '6'].map((label) => ({ label, url: '/' + label }));
  const { rerender } = render(<SdBreadcrumb items={items} />);
  await user.click(screen.getByRole('button'));
  expect(texts()).toEqual(['1', '2', '3', '4', '5', '6']);
  expect(screen.getByRole('link', { name: '2' })).toHaveFocus();
  // The same trail in a new array stays open. Another page folds its own.
  rerender(<SdBreadcrumb items={[...items]} />);
  expect(texts()).toHaveLength(6);
  rerender(<SdBreadcrumb items={[...items.slice(0, 5), { label: '7' }]} />);
  expect(texts()).toEqual(['1', '…', '4', '5', '7']);
});

it('resolves labels, follows subscriptions and drops failures', async () => {
  let emit!: (value: string) => void;
  const stop = vi.fn();
  const items: SdBreadcrumbItem[] = [
    { label: Promise.resolve('Home') },
    {
      label: {
        subscribe(observer: { next?: (value: string) => void }) {
          emit = (value) => observer.next?.(value);
          return { unsubscribe: stop };
        },
      } as SdBreadcrumbItem['label'],
    },
    { label: () => Promise.reject(new Error('no')) },
    { label: () => 'Detail' },
  ];
  const { unmount } = render(<SdBreadcrumb items={items} />);
  await act(async () => {});
  expect(texts()).toEqual(['Home', 'Detail']);
  act(() => emit('Orders'));
  expect(texts()).toEqual(['Home', 'Orders', 'Detail']);
  act(() => emit(' '));
  expect(texts()).toEqual(['Home', 'Detail']);
  unmount();
  expect(stop).toHaveBeenCalledTimes(1);
});

it('renders custom items and an empty list', () => {
  const { rerender } = render(
    <SdBreadcrumb items={[{ label: 'A' }]} separator="/" renderItem={(item) => <b>{item.label}!</b>} />,
  );
  expect(screen.getByText('A!')).toBeVisible();
  rerender(<SdBreadcrumb items={null} />);
  expect(screen.queryByRole('listitem')).toBeNull();
});
