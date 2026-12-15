import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdBadge, SdBadgePicker } from '../index.js';
it('caps numeric counters and only consumes subscribed events', () => {
  const click = vi.fn(),
    parent = vi.fn();
  const { rerender } = render(
    <div onClick={parent}>
      <SdBadge title={130} type="solid" success info onClick={click} />
    </div>,
  );
  const button = screen.getByRole('button', { name: '130' });
  expect(button).toHaveAttribute('data-color', 'success');
  expect(screen.getByText('99+')).toHaveAttribute('aria-hidden', 'true');
  fireEvent.keyDown(button, { key: ' ' });
  expect(click).toHaveBeenCalledWith(expect.any(KeyboardEvent));
  fireEvent.click(button);
  expect(parent).not.toHaveBeenCalled();
  rerender(
    <div onClick={parent}>
      <SdBadge title="130" type="round" />
    </div>,
  );
  fireEvent.click(screen.getByText('130'));
  expect(parent).toHaveBeenCalledOnce();
});
it('discards on Escape and commits a changed picker draft only on Done', async () => {
  const change = vi.fn();
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdBadgePicker label="Style" required onSdChange={change} icons={[]} />
    </SdCoreProvider>,
  );
  const trigger = screen.getByRole('combobox');
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole('radio', { name: 'Dot' }));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute('aria-invalid', 'true');
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole('radio', { name: 'Pair' }));
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(change).toHaveBeenCalledExactlyOnceWith({ type: 'pair', color: 'secondary', icon: null });
  expect(trigger).toHaveTextContent('Pair');
});
