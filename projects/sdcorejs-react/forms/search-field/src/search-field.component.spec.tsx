import type {} from '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import { SdSearchField } from '../index.js';
import { SdCoreProvider } from '../../../core/index.js';

const base = { ariaLabel: 'Search', model: 'HQ' };
it('only requests clear and never replaces a controlled query itself', async () => {
  const user = userEvent.setup();
  const onCleared = vi.fn(),
    change = vi.fn();
  const attrs = { ...base, clearable: true, onCleared, onModelChange: change, autoId: 'key' };
  const { rerender } = render(<SdSearchField {...attrs} />);
  const clear = screen.getByRole('button', { name: 'Xóa nội dung tìm kiếm' });
  expect(clear).toHaveAttribute('data-autoid', 'key-clear');
  await user.click(clear);
  expect(onCleared).toHaveBeenCalledOnce();
  expect(screen.getByRole('textbox')).toHaveValue('HQ');
  expect(screen.getByRole('textbox')).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
  rerender(<SdSearchField {...attrs} model="" />);
  expect(screen.queryByRole('button')).toBeNull();
});
it('reflects parent changes to query, size, clearability and disabled state', async () => {
  const user = userEvent.setup();
  const clear = vi.fn();
  const { rerender } = render(<SdSearchField {...base} />);
  expect(screen.queryByRole('button')).toBeNull();
  rerender(
    <SdSearchField {...base} size="xs" disabled clearable model="  " clearLabel="Erase" onCleared={clear} />,
  );
  const button = screen.getByRole('button', { name: 'Erase' });
  expect(button).toBeDisabled();
  expect(button).not.toHaveAttribute('data-autoid');
  await user.click(button);
  expect(clear).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox')).toBeDisabled();
  expect(button.parentElement).toHaveAttribute('data-size', 'xs');
});
it('focuses the input for icon and padding hits and lets end actions keep their own focus', async () => {
  const user = userEvent.setup();
  const ref = createRef<HTMLInputElement>();
  const { container } = render(<SdSearchField {...base} ref={ref} clearable end={<button>Apply</button>} />);
  const input = screen.getByRole('textbox', { name: 'Search' });
  expect(ref.current).toBe(input);
  await user.click(container.querySelector('.sd-search-field__icon')!);
  expect(input).toHaveFocus();
  const apply = screen.getByRole('button', { name: 'Apply' });
  await user.click(apply);
  expect(apply).toHaveFocus();
  await user.click(container.firstElementChild!);
  expect(input).toHaveFocus();
  await user.tab();
  expect(screen.getByRole('button', { name: 'Xóa nội dung tìm kiếm' })).toHaveFocus();
  await user.tab();
  expect(apply).toHaveFocus();
});
it('passes through untrimmed input, localized clear and keyboard events', async () => {
  const user = userEvent.setup();
  const change = vi.fn(),
    keys: string[] = [];
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdSearchField
        {...base}
        size="sm"
        clearable
        onModelChange={change}
        onKeyDown={(e) => keys.push(e.key)}
      />
    </SdCoreProvider>,
  );
  await user.type(screen.getByRole('textbox'), ' {Enter}');
  expect(change).toHaveBeenCalledExactlyOnceWith('HQ ');
  expect(keys).toEqual([' ', 'Enter']);
  expect(screen.getByRole('button')).toHaveAccessibleName(/clear/i);
});
