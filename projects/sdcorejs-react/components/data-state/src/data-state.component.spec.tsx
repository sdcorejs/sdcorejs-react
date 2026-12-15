import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdDataState, type SdDataStateTemplateContext } from '../index.js';

it('renders localized defaults, suppresses explicit empty content and invokes native commands without submitting', () => {
  const retry = vi.fn(),
    action = vi.fn(),
    submit = vi.fn();
  const { rerender } = render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <form onSubmit={submit}>
        <SdDataState
          state="error"
          retryable
          actionLabel="Logs"
          onSdRetry={retry}
          onSdAction={action}
          message=""
          icon=""
        />
      </form>
    </SdCoreProvider>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to load data');
  expect(screen.queryByText(/An error occurred/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  fireEvent.click(screen.getByRole('button', { name: 'Logs' }));
  expect(retry).toHaveBeenCalledWith();
  expect(action).toHaveBeenCalledWith();
  expect(submit).not.toHaveBeenCalled();
  rerender(<SdDataState state="loading" compact />);
  expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  rerender(<SdDataState>Rows</SdDataState>);
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getByText('Rows')).toBeVisible();
});
it('limits custom contexts to shared read states and rearms reconnection only after leaving offline', () => {
  const first = vi.fn(),
    next = vi.fn();
  const renderState = vi.fn(({ state, retry }: SdDataStateTemplateContext) => (
    <button onClick={retry}>{state}</button>
  ));
  const view = (onSdRetry: () => void, state: 'offline' | 'forbidden' = 'offline') => (
    <SdDataState state={state} retryable onSdRetry={onSdRetry} renderState={renderState} />
  );
  const { rerender, unmount } = render(view(first));
  expect(renderState).not.toHaveBeenCalled();
  const online = () => window.dispatchEvent(new Event('online'));
  rerender(view(next));
  online();
  rerender(view(first));
  online();
  expect(next).toHaveBeenCalledTimes(1);
  expect(first).not.toHaveBeenCalled();
  rerender(view(first, 'forbidden'));
  fireEvent.click(screen.getByRole('button', { name: 'forbidden' }));
  rerender(view(first));
  online();
  expect(first).toHaveBeenCalledTimes(2);
  rerender(view(next, 'forbidden'));
  rerender(view(next));
  unmount();
  online();
  expect(next).toHaveBeenCalledTimes(1);
});
