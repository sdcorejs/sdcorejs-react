import type {} from '@testing-library/jest-dom/vitest';
import { StrictMode, type ReactNode } from 'react';
import { ConfigProvider } from 'antd';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import { SdAutocomplete } from '../../autocomplete/index.js';
import { SdSelect, type SdSearch } from '../index.js';

// jsdom does not complete Ant CSS transitions. Playwright also runs these flows with motion enabled.
function renderField(children: ReactNode) {
  return render(<ConfigProvider theme={{ token: { motion: false } }}>{children}</ConfigProvider>);
}
const modes = ['auto', 'select', 'multiple', 'virtual'] as const;
it.each(modes)('%s offers SEARCH retry via Tab without editing, closing or submitting', async (mode) => {
  const user = userEvent.setup();
  const loader = vi
    .fn<SdSearch<string>>()
    .mockRejectedValueOnce(Error('private'))
    .mockResolvedValueOnce(['North']);
  const change = vi.fn(),
    selection = vi.fn(),
    submit = vi.fn();
  const common = { label: 'Area', items: loader, onSdChange: change, onSdSelection: selection };
  renderField(
    <StrictMode>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {mode === 'auto' ? (
          <SdAutocomplete {...common} />
        ) : (
          <SdSelect {...common} multiple={mode === 'multiple'} virtualScroll={mode === 'virtual'} />
        )}
      </form>
    </StrictMode>,
  );
  const editor = screen.getByRole('combobox', { name: 'Area' });
  await user.click(editor);
  await user.type(editor, 'Nor');
  const retry = await screen.findByRole('button', { name: 'Thử lại' }, { timeout: 2800 });
  expect(screen.queryByText('private')).toBeNull();
  await user.tab();
  expect(retry).toHaveFocus();
  expect(editor).toHaveAttribute('aria-expanded', 'true');
  expect(editor).toHaveValue('Nor');
  await user.keyboard('{Enter}');
  await waitFor(() => expect(loader).toHaveBeenCalledTimes(2));
  expect(loader.mock.calls.map(([request]) => request)).toEqual([
    { type: 'SEARCH', searchText: 'Nor' },
    { type: 'SEARCH', searchText: 'Nor' },
  ]);
  expect(editor).toHaveFocus();
  expect(editor).toHaveValue('Nor');
  expect(editor).toHaveAttribute('aria-expanded', 'true');
  await waitFor(() => expect(screen.getByText('North')).toBeVisible());
  expect(submit).not.toHaveBeenCalled();
  expect(change).not.toHaveBeenCalled();
  expect(selection).not.toHaveBeenCalled();
});
it.each(['Escape', 'Shift+Tab'])('returns from retry with %s and leaves the model alone', async (key) => {
  const user = userEvent.setup();
  const loader = vi.fn<SdSearch<string>>().mockRejectedValue(Error('offline'));
  const change = vi.fn();
  renderField(<SdSelect label="Area" items={loader} onModelChange={change} />);
  const editor = screen.getByRole('combobox');
  await user.click(editor);
  const retry = await screen.findByRole('button', { name: 'Thử lại' }, { timeout: 2800 });
  await user.tab();
  expect(retry).toHaveFocus();
  if (key === 'Escape') await user.keyboard('{Escape}');
  else await user.tab({ shift: true });
  expect(editor).toHaveFocus();
  expect(editor).toHaveAttribute('aria-expanded', 'false');
  expect(change).not.toHaveBeenCalled();
  expect(loader).toHaveBeenCalledOnce();
});
it('keeps the query and resumes from a pointer retry in autocomplete', async () => {
  const user = userEvent.setup();
  const loader = vi
    .fn<SdSearch<string>>()
    .mockRejectedValueOnce(Error('offline'))
    .mockResolvedValueOnce(['South']);
  renderField(<SdAutocomplete label="Area" items={loader} />);
  const editor = screen.getByRole('combobox');
  await user.type(editor, 'Sou');
  await user.click(await screen.findByRole('button', { name: 'Thử lại' }, { timeout: 2800 }));
  await waitFor(() => expect(screen.getByText('South')).toBeVisible());
  expect(loader.mock.calls[1]?.[0]).toEqual({ type: 'SEARCH', searchText: 'Sou' });
  expect(editor).toHaveFocus();
});

it.each(['auto', 'select'])(
  '%s retries the failed VALUE independently after SEARCH succeeds',
  async (mode) => {
    const user = userEvent.setup();
    const loader = vi
      .fn<SdSearch<{ id: number; name: string }>>()
      .mockRejectedValueOnce(Error('private'))
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 0, name: 'Recovered' }]);
    const change = vi.fn();
    const props = {
      model: 0,
      label: 'Area',
      items: loader,
      valueField: 'id',
      displayField: 'name',
      onSdChange: change,
    } as const;
    renderField(mode === 'auto' ? <SdAutocomplete {...props} /> : <SdSelect {...props} />);
    const editor = screen.getByRole('combobox');
    await screen.findByRole('alert');
    await user.click(editor);
    const retry = await screen.findByRole('button', { name: 'Thử lại' }, { timeout: 2800 });
    await user.tab();
    expect(retry).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(loader).toHaveBeenCalledTimes(3));
    expect(loader.mock.calls.map(([req]) => req)).toEqual([
      { type: 'VALUE', value: 0 },
      { type: 'SEARCH', searchText: '' },
      { type: 'VALUE', value: 0 },
    ]);
    expect(editor).toHaveFocus();
    expect(screen.queryByRole('alert')).toBeNull();
    // The Ant keyboard handler reads the legacy key code that browsers supply for Escape.
    fireEvent.keyDown(editor, { key: 'Escape', code: 'Escape', keyCode: 27 });
    await waitFor(() => expect(editor).toHaveAttribute('aria-expanded', 'false'));
    if (mode === 'auto') expect(editor).toHaveValue('Recovered');
    else expect(editor.closest('[title]')).toHaveTextContent('Recovered');
    expect(change).not.toHaveBeenCalled();
  },
);

it('cleans up the empty-list repair when results are available and on unmount', async () => {
  const user = userEvent.setup();
  const items = Array.from({ length: 11 }, (_, i) => 'City ' + i);
  const { unmount } = renderField(<SdAutocomplete label="Area" items={items} />);
  const editor = screen.getByRole('combobox');
  await user.type(editor, 'missing');
  editor.setAttribute('aria-activedescendant', 'missing-option');
  await waitFor(() => expect(editor).not.toHaveAttribute('aria-activedescendant'));
  await user.clear(editor);
  await user.type(editor, 'City');
  await user.keyboard('{ArrowDown}');
  await waitFor(() => {
    const id = editor.getAttribute('aria-activedescendant');
    expect(id).toBeTruthy();
    expect(document.getElementById(id!)).toHaveAttribute('role', 'option');
  });
  await user.type(editor, 'missing');
  unmount();
  editor.setAttribute('aria-activedescendant', 'after-detach');
  await Promise.resolve();
  expect(editor).toHaveAttribute('aria-activedescendant', 'after-detach');
});
