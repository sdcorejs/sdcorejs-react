import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { SdInform } from '../index.js';

it('keeps projected tips non-live and close independent from action', () => {
  const close = vi.fn(),
    action = vi.fn(),
    parent = vi.fn();
  const view = (tip: boolean) => (
    <div onClick={parent}>
      <SdInform
        type={tip ? 'tip' : null}
        error
        closable
        onSdClosed={close}
        actionLabel="Run"
        onSdAction={action}
        title="Alert"
      >
        {tip ? <b>Custom</b> : null}
      </SdInform>
    </div>
  );
  const { rerender } = render(view(true));
  expect(screen.getByRole('note')).toHaveTextContent('Custom');
  expect(screen.queryByText('Run')).toBeNull();
  rerender(view(false));
  expect(screen.getByRole('alert')).toHaveTextContent('Alert');
  fireEvent.click(screen.getByRole('button', { name: 'Run' }));
  expect(action).toHaveBeenCalledWith(expect.any(MouseEvent));
  fireEvent.click(screen.getAllByRole('button').at(-1)!);
  expect(close).toHaveBeenCalledOnce();
  expect(parent).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).toBeNull();
});
it('keeps a 1px measurement tolerance and allows expansion', () => {
  const view = (description: string) => <SdInform description={description} lineClamp={1} />;
  const { rerender } = render(view('one'));
  const body = screen.getByText('one');
  Object.defineProperty(body, 'scrollHeight', { get: () => body.textContent?.length });
  rerender(view('a'));
  expect(screen.queryByRole('button')).toBeNull();
  rerender(view('ab'));
  const toggle = screen.getByRole('button');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(body.style.overflow).toBe('');
});
