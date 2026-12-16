import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { SdButton, type SdButtonProps } from '../index.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('SdButton', () => {
  it('keeps vendor and native types separate and applies defaults to null inputs', () => {
    expectTypeOf<SdButtonProps['type']>().toEqualTypeOf<
      'light' | 'fill' | 'outline' | 'text' | null | undefined
    >();
    expectTypeOf<'danger'>().not.toExtend<SdButtonProps['color']>();
    const { rerender } = render(
      <SdButton color={null} size={null} htmlType={null} type={null} title="Lưu" autoId="save">
        Hidden
      </SdButton>,
    );
    const button = screen.getByRole('button', { name: 'Lưu' });
    expect(button).toHaveAttribute('data-type', 'light');
    expect(button).toHaveAttribute('data-size', 'md');
    expect(button).toHaveAttribute('data-color', 'secondary');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-autoid', 'components-button-save');
    expect(button).toHaveAttribute('data-disabled', 'false');
    expect(button).toHaveAttribute('data-loading', 'false');
    expect(screen.queryByText('Hidden')).toBeNull();
    rerender(
      <SdButton type="fill" size="lg" htmlType="reset" color="black" width="12rem">
        <strong>Reset</strong>
      </SdButton>,
    );
    expect(button).toHaveAccessibleName('Reset');
    expect(button).toHaveAttribute('type', 'reset');
    expect(button).toHaveAttribute('data-color', 'black');
    expect(button).not.toHaveAttribute('data-autoid');
    expect(button.parentElement?.style.width).toBe('12rem');
  });

  it.each(['light', 'fill', 'outline', 'text'] as const)(
    'names icon-only %s controls and retains the label when loading',
    (type) => {
      const { rerender } = render(
        <SdButton type={type} prefixIcon="save" suffixIcon={<i>icon</i>} tooltip="Save" />,
      );
      const button = screen.getByRole('button', { name: 'Save' });
      expect(button).toHaveAttribute('data-square', 'false');
      expect(button.querySelectorAll('.sd-button__icon')).toHaveLength(2);
      rerender(<SdButton type={type} prefixIcon="save" tooltip="Save" />);
      expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('data-square', 'true');
      rerender(
        <SdButton
          type={type}
          title="Lưu"
          tooltip="Save"
          prefixIcon="save"
          suffixIcon={<i>icon</i>}
          loading
        />,
      );
      expect(button).toHaveAccessibleName('Lưu');
      expect(button).not.toHaveAttribute('aria-label');
      expect(button.querySelector('.sd-button__icon')).toBeNull();
      expect(button.querySelector('.sd-button__spinner')).toBeInTheDocument();
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(button).toBeEnabled();
    },
  );

  it('emits the original event synchronously, never trailing, once per 300ms per instance', () => {
    vi.useFakeTimers();
    const click = vi.fn();
    const other = vi.fn();
    const changed = vi.fn();
    const view = (onClick: () => void) => (
      <>
        <SdButton title="A" onClick={onClick} />
        <SdButton title="B" onClick={other} />
      </>
    );
    const { rerender, unmount } = render(view(click));
    const a = screen.getByRole('button', { name: 'A' });
    const original = new MouseEvent('click', { bubbles: true });
    fireEvent(a, original);
    expect(click).toHaveBeenCalledWith(original);
    rerender(view(changed));
    vi.advanceTimersByTime(299);
    fireEvent.click(a);
    fireEvent.click(screen.getByRole('button', { name: 'B' }));
    expect(other).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(a);
    fireEvent.click(a);
    vi.advanceTimersByTime(1000);
    expect(changed).toHaveBeenCalledTimes(1);
    unmount();
    a.click();
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('suppresses blocked activation and propagation without consuming the next valid click', () => {
    const click = vi.fn();
    const parent = vi.fn();
    const view = (props: SdButtonProps) => (
      <div onClick={parent}>
        <SdButton title="Run" block onClick={click} {...props} />
      </div>
    );
    const { rerender } = render(view({ disabled: '' }));
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button.parentElement).toHaveClass('sd-block', 'sd-disabled');
    fireEvent.click(screen.getByText('Run'));
    rerender(view({ disabled: 'false', loading: true }));
    expect(button).toBeEnabled();
    expect(fireEvent.click(button)).toBe(false);
    expect(click).not.toHaveBeenCalled();
    rerender(view({ loading: null }));
    fireEvent.click(button);
    expect(click).toHaveBeenCalledTimes(1);
    expect(parent).not.toHaveBeenCalled();
  });

  it('keeps keyboard activation and native submit/reset behavior', async () => {
    const user = userEvent.setup();
    const submit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const reset = vi.fn();
    render(
      <form onSubmit={submit} onReset={reset}>
        <SdButton disabled title="Disabled" />
        <SdButton htmlType="submit" title="Save" />
        <SdButton htmlType="reset" title="Clear" />
      </form>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(submit).toHaveBeenCalledTimes(1);
    await user.tab();
    await user.keyboard(' ');
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('renders a decorative sibling and adds a description only for a visible indicator', () => {
    const view = (indicator: SdButtonProps['indicator'], indicatorMax?: number | null) => (
      <SdButton title="Messages" indicator={indicator} indicatorMax={indicatorMax} indicatorLabel="Unread" />
    );
    const { container, rerender } = render(view(true));
    const button = screen.getByRole('button', { name: 'Messages' });
    const badge = () => container.querySelector<HTMLSpanElement>('.sd-button__indicator');
    expect(badge()).toHaveClass('sd-button__indicator--dot');
    expect(badge()).toHaveAttribute('aria-hidden', 'true');
    expect(badge()).toHaveAttribute('data-color', 'error');
    expect(button).not.toContainElement(badge());
    expect(button).toHaveAccessibleDescription('Unread');
    for (const hidden of [false, null, undefined, -1, 0, 0.9, NaN]) {
      rerender(view(hidden));
      expect(badge()).toBeNull();
      expect(button).not.toHaveAttribute('aria-describedby');
    }
    rerender(view(3.9));
    expect(badge()).toHaveTextContent('3');
    rerender(view(11, 9.5));
    expect(badge()).toHaveTextContent('9+');
    for (const max of [0, null, NaN, Infinity]) {
      rerender(view(120, max));
      expect(badge()).toHaveTextContent('99+');
    }
    expect(button).toHaveAccessibleName('Messages');
    expect(renderToString(view(101))).toContain('99+');
  });
});
