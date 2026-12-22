import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdButton, SdButtonItem, SdButtonItemDivider, type SdButtonProps } from '../index.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('SdButton actions', () => {
  it('closes and restores focus before executing, and never submits', async () => {
    const user = userEvent.setup();
    const submit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const command = vi.fn(() => {
      expect(screen.queryByRole('menu')).toBeNull();
      expect(screen.getByRole('button', { name: 'Tools' })).toHaveFocus();
    });
    const view = (visible: boolean) => (
      <form onSubmit={submit}>
        <SdButton htmlType="submit">
          Tools
          <SdButtonItemDivider title="Group" />
          {visible && (
            <>
              <SdButtonItem autoId="edit" prefixIcon="edit" onClick={command}>
                Edit
              </SdButtonItem>
            </>
          )}
        </SdButton>
      </form>
    );
    const { rerender } = render(view(true));
    const button = screen.getByRole('button', { name: 'Tools' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menuitem')).toBeNull();
    await user.click(button);
    expect(button).toHaveAttribute('aria-controls', screen.getByRole('menu').id);
    expect(screen.getByRole('separator')).toBeInTheDocument();
    expect(screen.getByRole('menuitem')).toHaveAttribute('data-autoid', 'edit');
    await user.keyboard('{Enter}');
    expect(command).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
    rerender(view(false));
    expect(button).not.toHaveAttribute('aria-haspopup');
    await user.click(button);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('skips disabled items, wraps, restores on Escape and lets Tab move outside', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SdButton title="Actions">
          <SdButtonItem>A</SdButtonItem>
          <SdButtonItem disabled>B</SdButtonItem>
          <SdButtonItem>C</SdButtonItem>
        </SdButton>
        <button>Next</button>
      </>,
    );
    const trigger = screen.getByRole('button', { name: 'Actions' });
    await user.tab();
    await user.keyboard('{ArrowUp}');
    const first = screen.getByRole('menuitem', { name: 'A' });
    const last = screen.getByRole('menuitem', { name: 'C' });
    expect(last).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(first).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(last).toHaveFocus();
    await user.keyboard('{Home}');
    expect(first).toHaveFocus();
    await user.keyboard('{End}');
    expect(last).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('menu')).toBeNull();
    await user.keyboard('{ArrowDown}');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('keeps a controlled checkbox open across repeated activations and dismisses outside without stealing focus', async () => {
    const user = userEvent.setup();
    function Toggle() {
      const [checked, setChecked] = useState(false);
      return (
        <>
          <SdButton prefixIcon="settings" tooltip="Columns">
            <SdButtonItem checked={checked} onClick={() => setChecked(!checked)}>
              Name
            </SdButtonItem>
            <SdButtonItem checked={null}>Reset</SdButtonItem>
          </SdButton>
          <button>Outside</button>
        </>
      );
    }
    render(<Toggle />);
    await user.click(screen.getByRole('button', { name: 'Columns' }));
    const item = screen.getByRole('menuitemcheckbox');
    expect(item).not.toBeChecked();
    expect(screen.getByRole('menuitem')).not.toHaveAttribute('aria-checked');
    await user.keyboard(' ');
    expect(item).toBeChecked();
    expect(item).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(item).not.toBeChecked();
    const outside = screen.getByRole('button', { name: 'Outside' });
    await user.click(outside);
    expect(outside).toHaveFocus();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('reconciles reordered and disabled entries, and closes when actions disappear or loading starts', () => {
    const view = (names: string[], disabled?: string, loading = false) => (
      <SdButton title="Items" loading={loading}>
        {names.map((name) => (
          <SdButtonItem key={name} disabled={disabled === name}>
            {name}
          </SdButtonItem>
        ))}
      </SdButton>
    );
    const { rerender } = render(view(['A', 'B']));
    const trigger = screen.getByRole('button');
    fireEvent.click(trigger);
    expect(screen.getByRole('menuitem', { name: 'A' })).toHaveFocus();
    rerender(view(['B', 'A'], 'A'));
    expect(screen.getByRole('menuitem', { name: 'B' })).toHaveFocus();
    rerender(view([]));
    expect(screen.queryByRole('menu')).toBeNull();
    rerender(view(['B'], 'B'));
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toHaveFocus();
    rerender(view(['B'], undefined, true));
    expect(screen.queryByRole('menu')).toBeNull();
    rerender(view(['B']));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens on mouse hover only and allows 150ms to move into the panel', () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <SdButton openOnHover title="Hover">
        <SdButtonItem>Run</SdButtonItem>
      </SdButton>,
    );
    const trigger = screen.getByRole('button');
    trigger.focus();
    fireEvent.pointerOver(trigger, { pointerType: 'touch' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.pointerOver(trigger, { pointerType: 'mouse' });
    const panel = screen.getByRole('menu');
    expect(trigger).toHaveFocus();
    fireEvent.pointerOut(trigger);
    act(() => vi.advanceTimersByTime(149));
    fireEvent.pointerOver(panel, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(151));
    expect(panel).toBeInTheDocument();
    fireEvent.pointerOut(panel);
    act(() => vi.advanceTimersByTime(150));
    expect(panel).not.toBeInTheDocument();
    fireEvent.pointerOver(trigger, { pointerType: 'mouse' });
    fireEvent.pointerOut(trigger);
    unmount();
    act(() => vi.advanceTimersByTime(150));
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('SdButton with a command and a menu', () => {
  const hoverNone = (matches: boolean) =>
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (media) =>
        ({
          media,
          matches: matches && media === '(hover: none)',
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    );
  const over = (element: HTMLElement) => fireEvent.pointerOver(element, { pointerType: 'mouse' });
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const menu = () => screen.queryByRole('menu');

  it('splits into a command and an arrow that opens the menu', async () => {
    const user = userEvent.setup();
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const [click, outer, command] = [vi.fn(), vi.fn(), vi.fn()];
    render(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <form onSubmit={submit} onClick={outer}>
          <SdButton htmlType="submit" autoId="save" size="lg" type="fill" color="primary" onClick={click}>
            Save
            <SdButtonItem onClick={command}>Save as draft</SdButtonItem>
          </SdButton>
        </form>
      </SdCoreProvider>,
    );
    const main = screen.getByRole('button', { name: 'Save' });
    const arrow = screen.getByRole('button', { name: 'Open menu: Save' });
    expect(main).toHaveAttribute('type', 'submit');
    expect(main).not.toHaveAttribute('aria-haspopup');
    expect(main).not.toHaveAttribute('aria-describedby');
    expect(arrow).toHaveAttribute('type', 'button');
    expect(arrow).toHaveAttribute('data-autoid', 'components-button-save-menu');
    for (const name of ['data-type', 'data-size', 'data-color'])
      expect(arrow).toHaveAttribute(name, main.getAttribute(name));
    await user.click(main);
    expect([click, submit].map((run) => run.mock.calls.length)).toEqual([1, 1]);
    expect(menu()).toBeNull();
    await user.click(arrow);
    expect(arrow).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem')).toHaveFocus();
    await user.click(arrow);
    expect(menu()).toBeNull();
    expect(arrow).toHaveFocus();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(command).toHaveBeenCalledTimes(1);
    expect(arrow).toHaveFocus();
    // The arrow is a part of the button. Pressing the command closes its menu.
    await user.click(arrow);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await user.click(main);
    expect(menu()).toBeNull();
    expect([click, submit, outer].map((run) => run.mock.calls.length)).toEqual([2, 2, 0]);
  });

  it('names the arrow of an icon and locks both parts', () => {
    const view = (props: SdButtonProps) => (
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdButton prefixIcon="save" onClick={() => {}} {...props}>
          <SdButtonItem>Draft</SdButtonItem>
        </SdButton>
      </SdCoreProvider>
    );
    const { rerender } = render(view({ tooltip: 'Save' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open menu: Save' }));
    expect(menu()).toBeInTheDocument();
    rerender(view({ loading: true }));
    expect(menu()).toBeNull();
    const arrow = screen.getByRole('button', { name: 'Open menu' });
    fireEvent.click(arrow);
    fireEvent.keyDown(arrow, { key: 'ArrowDown' });
    expect(menu()).toBeNull();
    rerender(view({ disabled: true }));
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });

  it('opens after 200 ms of hover, and a press runs the command and holds the menu back', () => {
    vi.useFakeTimers();
    hoverNone(false);
    const click = vi.fn();
    render(
      <SdButton openOnHover title="Save" onClick={click}>
        <SdButtonItem>Draft</SdButtonItem>
      </SdButton>,
    );
    const button = screen.getByRole('button');
    expect(button).toHaveAccessibleDescription(/mũi tên xuống/);
    over(button);
    wait(199);
    expect(menu()).toBeNull();
    wait(1);
    expect(menu()).toBeInTheDocument();
    fireEvent.click(button);
    expect(click).toHaveBeenCalledTimes(1);
    expect(menu()).toBeNull();
    over(button);
    wait(500);
    expect(menu()).toBeNull();
    fireEvent.pointerOut(button);
    over(button);
    wait(100);
    // Pressing before the menu opens cancels it.
    fireEvent.click(button);
    wait(500);
    expect(click).toHaveBeenCalledTimes(2);
    expect(menu()).toBeNull();
    fireEvent.pointerOut(button);
    fireEvent.keyDown(button, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem')).toHaveFocus();
  });

  it('gets the arrow on a device without hover', () => {
    vi.useFakeTimers();
    hoverNone(true);
    render(
      <SdButton openOnHover title="Save" onClick={() => {}}>
        <SdButtonItem>Draft</SdButtonItem>
      </SdButton>,
    );
    const [main, arrow] = screen.getAllByRole('button');
    over(main!);
    wait(500);
    expect(menu()).toBeNull();
    fireEvent.click(arrow!);
    expect(menu()).toBeInTheDocument();
  });

  it('keeps a menu that follows the mouse open with the first press', () => {
    vi.useFakeTimers();
    render(
      <SdButton openOnHover title="More">
        <SdButtonItem>Run</SdButtonItem>
      </SdButton>,
    );
    const button = screen.getByRole('button');
    over(button);
    fireEvent.click(button);
    expect(screen.getByRole('menuitem')).toHaveFocus();
    fireEvent.pointerOut(button);
    wait(500);
    expect(menu()).toBeInTheDocument();
    fireEvent.click(button);
    expect(menu()).toBeNull();
  });
});
