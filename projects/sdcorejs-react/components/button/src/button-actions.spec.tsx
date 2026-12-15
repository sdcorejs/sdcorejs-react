import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SdButton, SdButtonItem, SdButtonItemDivider } from '../index.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('SdButton actions', () => {
  it('closes and restores focus before executing, never submitting or emitting a trigger click', async () => {
    const user = userEvent.setup();
    const submit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const click = vi.fn();
    const command = vi.fn(() => {
      expect(screen.queryByRole('menu')).toBeNull();
      expect(screen.getByRole('button', { name: 'Tools' })).toHaveFocus();
    });
    const view = (visible: boolean) => (
      <form onSubmit={submit}>
        <SdButton htmlType="submit" onClick={click}>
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
    expect(click).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
    rerender(view(false));
    expect(button).not.toHaveAttribute('aria-haspopup');
    await user.click(button);
    expect(click).toHaveBeenCalledTimes(1);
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
