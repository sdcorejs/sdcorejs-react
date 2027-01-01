import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdSelect, type SdSelectProps, type SdSelectValue, type SdSelectRef } from '../index.js';

const items = [
  { id: 0, info: { name: 'Hà Nội' }, locked: false },
  { id: 1, info: { name: 'Huế' }, locked: true },
  { id: 2, info: { name: 'Đà Nẵng' }, locked: false },
];
type City = (typeof items)[number];

describe('SdSelect', () => {
  // Ant Design tells it once for the whole page, so this one stands first.
  it('draws its arrow without a warning from Ant Design', () => {
    const error = vi.spyOn(console, 'error');
    const { container } = render(
      <SdSelect label="City" valueField="id" displayField="info.name" items={items} />,
    );
    expect(container.querySelector('.sd-glyph--chevron-down')).toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
  });
  it('resolves nested labels and reports zero once, before the selection payload', async () => {
    const calls: unknown[] = [];
    function Example() {
      const [value, setValue] = useState<SdSelectValue>(null);
      return (
        <SdSelect
          label="City"
          valueField="id"
          displayField="info.name"
          items={items}
          model={value}
          onModelChange={(next) => {
            calls.push(['model', next]);
            setValue(next);
          }}
          onSdChange={(next) => calls.push(['sd', next])}
          onSelection={(next) => calls.push(next)}
        />
      );
    }
    render(<Example />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('combobox', { name: 'City' }));
    await user.click(await screen.findByText('Hà Nội'));
    expect(calls).toEqual([
      ['model', 0],
      ['sd', 0],
      { multiple: false, values: [0], value: 0, selectedItems: [items[0]], selectedItem: items[0] },
    ]);
    await user.click(screen.getByRole('button', { name: 'Xóa' }));
    expect(calls.slice(3)).toEqual([
      ['model', null],
      ['sd', null],
      { multiple: false, values: [], selectedItems: [], value: null, selectedItem: null },
    ]);
  });
  it('keeps a single choice in its place while the list fits, and puts it first otherwise', () => {
    const ref = createRef<SdSelectRef<City>>();
    const order = () => ref.current?.filteredItems.map((item) => item.id);
    const options = { items, ref, valueField: 'id', displayField: 'info.name', label: 'City' } as const;
    const { rerender } = render(<SdSelect {...options} model={2} />);
    expect(order()).toEqual([0, 1, 2]);
    rerender(<SdSelect {...options} model={2} limit={2} />);
    expect(order()).toEqual([2, 0]);
    rerender(<SdSelect {...options} model={[2]} multiple />);
    expect(order()).toEqual([2, 0, 1]);
  });
  it('selects beyond the local limit, retaining disabled values, and commits only on changed close', async () => {
    const model = vi.fn();
    const change = vi.fn();
    const ref = createRef<SdSelectRef<City>>();
    const options = {
      items,
      ref,
      multiple: true,
      limit: 1,
      showSelectAll: true,
      disabledField: 'locked',
      valueField: 'id',
      displayField: 'info.name',
      onModelChange: model,
      onSdChange: change,
    } as const;
    const view = render(<SdSelect {...options} model={[1]} />);
    act(() => ref.current?.open());
    act(() => ref.current?.toggleSelectAll());
    expect(model).toHaveBeenCalledExactlyOnceWith([1, 0, 2]);
    expect(change).not.toHaveBeenCalled();
    view.rerender(<SdSelect {...options} model={[1, 0, 2]} />);
    expect(ref.current?.filteredItems).toHaveLength(3);
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape', keyCode: 27 });
    await waitFor(() => expect(change).toHaveBeenCalledExactlyOnceWith([1, 0, 2]));
  });
  it('preserves a false value, switches to static mode, and never echoes parent writes', () => {
    const changed = vi.fn();
    const view = render(
      <SdSelect
        items={[{ flag: false, text: 'Off' }]}
        model={false}
        valueField="flag"
        displayField="text"
        disabled
        viewed="inline"
        onSdChange={changed}
      />,
    );
    expect(screen.getByText('Off')).toBeVisible();
    expect(screen.queryByRole('combobox')).toBeNull();
    view.rerender(<SdSelect items={['one', 'two']} model="two" required onSdChange={changed} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(changed).not.toHaveBeenCalled();
  });
  it('keeps an obsolete label read from replacing the current result and retries without edits', async () => {
    let finish: (rows: City[]) => void = () => {};
    const loader = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<City[]>((resolve) => {
            finish = resolve;
          }),
      )
      .mockRejectedValueOnce(Error('offline'))
      .mockResolvedValueOnce([items[2]]);
    const ref = createRef<SdSelectRef<City>>();
    const change = vi.fn();
    const props = {
      ref,
      items: loader,
      valueField: 'id',
      displayField: 'info.name',
      viewed: true,
      onModelChange: change,
    } as const;
    const view = render(<SdSelect<City> {...props} model={0} />);
    await waitFor(() => expect(loader).toHaveBeenCalledWith({ type: 'VALUE', value: 0 }));
    view.rerender(<SdSelect<City> {...props} model={2} />);
    await screen.findByRole('alert');
    await act(async () => {
      await ref.current?.retryRead();
      finish(items);
    });
    expect(ref.current?.readState.channels.VALUE.status).toBe('ready');
    expect(screen.getByText('Đà Nẵng')).toBeVisible();
    expect(change).not.toHaveBeenCalled();
  });
});

describe('SdSelect: a value without a label', () => {
  const shown = (props: Partial<SdSelectProps<City>>) => (
    <SdSelect<City> viewed items={items} valueField="id" displayField="info.name" model={7} {...props} />
  );
  it('says that the value is not in the list, and keeps it', () => {
    const change = vi.fn();
    const { container, rerender } = render(shown({ onModelChange: change }));
    expect(container).toHaveTextContent('Không tìm thấy');
    expect(container).not.toHaveTextContent('7');
    expect(change).not.toHaveBeenCalled();
    rerender(shown({ model: 0 }));
    expect(container).toHaveTextContent('Hà Nội');
  });
  it('waits for the list before it says so', () => {
    const { container, rerender } = render(shown({ items: undefined }));
    expect(container).toHaveTextContent('…');
    rerender(shown({ items: [...items, { id: 7, info: { name: 'Vinh' }, locked: false }] }));
    expect(container).toHaveTextContent('Vinh');
  });
  it('tells an empty answer from a failed one', async () => {
    const loader = vi.fn().mockResolvedValueOnce([]).mockRejectedValueOnce(Error('offline'));
    const { container, rerender } = render(shown({ items: loader }));
    expect(container).toHaveTextContent('…');
    await waitFor(() => expect(container).toHaveTextContent('Không tìm thấy'));
    rerender(shown({ items: loader, model: 8 }));
    await waitFor(() => expect(container).toHaveTextContent('Chưa tải được tên'));
    expect(container).not.toHaveTextContent('8');
  });
  it('keeps the value as the text when that is the label', () => {
    const { container } = render(shown({ displayField: 'id' }));
    expect(container).toHaveTextContent('7');
  });
});

it('passes the typed item to the option and exposes the latest selected items in viewed mode', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const common = {
    label: 'City',
    items,
    valueField: 'id' as const,
    displayField: 'info.name' as const,
    onModelChange: change,
  };
  const { rerender } = render(
    <SdSelect<City>
      {...common}
      model={null}
      renderItem={(item) => (
        <strong>
          {item.info.name} · {item.id}
        </strong>
      )}
    />,
  );
  await user.click(screen.getByRole('combobox', { name: 'City' }));
  await user.click(await screen.findByText('Hà Nội · 0'));
  expect(change).toHaveBeenCalledExactlyOnceWith(0);
  rerender(
    <SdSelect<City>
      {...common}
      viewed
      model={0}
      renderView={(value, text, selected) => (
        <a href={'/city/' + String(value)}>
          {text} · {selected[0]?.info.name}
        </a>
      )}
    />,
  );
  expect(screen.getByRole('link', { name: 'Hà Nội · Hà Nội' })).toHaveAttribute('href', '/city/0');
  expect(change).toHaveBeenCalledOnce();
});

it('several choices: Tab leaves the list without choosing the active option', async () => {
  const change = vi.fn();
  render(
    <SdSelect
      label="City"
      valueField="id"
      displayField="info.name"
      items={items}
      multiple
      model={[2]}
      onModelChange={change}
    />,
  );
  const box = screen.getByRole('combobox', { name: 'City' });
  await userEvent.setup().click(box);
  await screen.findByRole('listbox');
  // Ant Design reads `which`, which user-event does not send.
  const press = (key: string, which: number) => fireEvent.keyDown(box, { key, which, keyCode: which });
  press('ArrowDown', 40);
  const active = document.getElementById(box.getAttribute('aria-activedescendant')!);
  expect(active).toHaveAttribute('aria-selected', 'false');
  // The browser goes on to the next field.
  expect(press('Tab', 9)).toBe(true);
  expect(box).toHaveAttribute('aria-expanded', 'false');
  expect(change).not.toHaveBeenCalled();
});
it('keeps the theme around the custom rows of the list', async () => {
  render(
    <SdCoreProvider configuration={{ theme: 'dark', language: 'en' }}>
      <SdSelect
        label="City"
        valueField="id"
        displayField="info.name"
        items={items}
        renderItem={(item: City) => <b>{item.info.name}</b>}
      />
    </SdCoreProvider>,
  );
  await userEvent.setup().click(screen.getByRole('combobox', { name: 'City' }));
  const scope = (await screen.findByText('Huế')).closest('.sd-core');
  expect(scope).toHaveClass('sd-selection-popup');
  expect(scope).toHaveAttribute('data-sd-theme', 'dark');
  expect((scope as HTMLElement).style.getPropertyValue('--sd-success-light')).not.toBe('');
});
