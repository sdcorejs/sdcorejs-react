import type {} from '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { ConfigProvider } from 'antd';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SdAutocomplete, type SdAutocompleteRef } from '../index.js';

const items = Array.from({ length: 10000 }, (_, id) => ({
  id,
  name: id === 9999 ? 'Zulu' : 'Item ' + id,
  locked: id === 1,
}));
function setup(virtualScroll = true) {
  const ref = createRef<SdAutocompleteRef<(typeof items)[number]>>();
  const change = vi.fn();
  const renderItem = vi.fn(({ name }: (typeof items)[number]) => <span>{name}</span>);
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdAutocomplete
        ref={ref}
        label="Part"
        items={items}
        virtualScroll={virtualScroll}
        renderItem={renderItem}
        valueField="id"
        displayField="name"
        disabledField="locked"
        itemSize={40}
        onSdChange={change}
      />
    </ConfigProvider>,
  );
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  const press = (key: string) => fireEvent.keyDown(input, { key });
  const active = () => document.getElementById(input.getAttribute('aria-activedescendant') ?? '');
  return { ref, change, input, renderItem, press, active };
}

it('limits the ordinary list to 100 rows', () => {
  const { ref } = setup(false);
  expect(ref.current?.filteredItems).toHaveLength(100);
  expect(screen.getAllByRole('option')).toHaveLength(100);
});

it('renders a bounded window and moves by logical row, including disabled rows', async () => {
  const { ref, input, press, active, change, renderItem } = setup();
  const panel = await screen.findByRole('listbox', { name: 'Part' });
  expect(ref.current?.filteredItems).toHaveLength(items.length);
  expect(renderItem.mock.calls.length).toBeLessThan(100);
  expect(panel).toHaveStyle({ height: '240px' });
  expect(screen.getAllByRole('option').length).toBeLessThan(80);
  expect(input).not.toHaveAttribute('aria-activedescendant');
  press('ArrowDown');
  expect(active()).toHaveTextContent('Item 0');
  press('ArrowDown');
  expect(active()).toHaveAttribute('aria-disabled', 'true');
  press('Enter');
  expect(change).not.toHaveBeenCalled();
  expect(input).toHaveAttribute('aria-expanded', 'true');
  for (let i = 2; i < 30; i++) press('ArrowDown');
  expect(active()).toHaveTextContent('Item 29');
  expect(active()).toHaveAttribute('aria-posinset', '30');
  expect(active()).toHaveAttribute('aria-setsize', '10000');
  expect(panel.scrollTop).toBe(24 * 40);
  press('Enter');
  expect(change).toHaveBeenCalledExactlyOnceWith(29);
  expect(input).toHaveAttribute('aria-expanded', 'false');
});

it('wraps in both directions and clears the active descendant when a row leaves the window', async () => {
  const { input, press, active, change } = setup();
  press('ArrowUp');
  expect(active()).toHaveTextContent('Zulu');
  press('ArrowDown');
  expect(active()).toHaveTextContent('Item 0');
  const panel = screen.getByRole('listbox');
  fireEvent.scroll(panel, { target: { scrollTop: 4000 } });
  expect(input).not.toHaveAttribute('aria-activedescendant');
  expect(screen.getByRole('option', { name: 'Item 100' })).toBeInTheDocument();
  press('ArrowUp');
  expect(active()).toHaveTextContent('Zulu');
  fireEvent.change(input, { target: { value: 'Item 100' } });
  await waitFor(() => expect(input).not.toHaveAttribute('aria-activedescendant'));
  expect(screen.getByRole('listbox').scrollTop).toBe(0);
  fireEvent.click(screen.getByRole('option', { name: 'Item 100' }));
  expect(change).toHaveBeenCalledExactlyOnceWith(100);
});
