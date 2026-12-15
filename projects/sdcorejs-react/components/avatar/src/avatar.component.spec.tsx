import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { SdAvatar, SdAvatarGroup } from '../index.js';

it('falls back to initials on error and retries a changed URL', () => {
  const view = (src: string) => (
    <SdAvatar src={src} name="Nguyễn Văn An" status="success" statusLabel="Online" />
  );
  const { container, rerender } = render(view('/a'));
  const avatar = screen.getByRole('img', { name: 'Nguyễn Văn An, Online' });
  fireEvent.error(container.querySelector('img')!);
  expect(avatar).toHaveTextContent('NA');
  rerender(view('/b'));
  expect(container.querySelector('img')).toHaveAttribute('alt', '');
});
it('shows the last person directly or emits hidden people once', () => {
  const items = ['A', 'B', 'C'].map((src) => ({ src }));
  const more = vi.fn();
  const { rerender } = render(<SdAvatarGroup items={items} max={2} />);
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<SdAvatarGroup items={items} max={1} onMoreClick={more} />);
  fireEvent.click(screen.getByRole('button'));
  expect(more).toHaveBeenCalledExactlyOnceWith(items.slice(1));
  expect(screen.queryByRole('dialog')).toBeNull();
});
it('returns dialog focus on Escape', async () => {
  render(<SdAvatarGroup items={[{ src: 'A' }, { src: 'B' }]} max={0} />);
  const button = screen.getByRole('button');
  fireEvent.click(button);
  const dialog = await screen.findByRole('dialog');
  expect(dialog.querySelector('li')).toHaveFocus();
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(button).toHaveFocus();
});
