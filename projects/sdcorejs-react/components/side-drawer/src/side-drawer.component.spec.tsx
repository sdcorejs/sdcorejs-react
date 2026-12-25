import '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { SdSideDrawer, type SdSideDrawerRef } from '../index.js';
it('keeps a refused drawer open, then closes once', async () => {
  const ref = createRef<SdSideDrawerRef>(),
    closed = vi.fn(),
    guard = vi.fn<() => boolean>().mockReturnValueOnce(false).mockReturnValue(true);
  render(
    <SdSideDrawer ref={ref} title="Details" onClosed={closed} beforeClose={guard}>
      Record
    </SdSideDrawer>,
  );
  act(() => ref.current?.open());
  expect(await screen.findByText('Record')).toBeVisible();
  expect(await ref.current?.requestClose()).toBe(false);
  expect(ref.current?.isOpened).toBe(true);
  await act(async () => {
    expect(await ref.current?.requestClose()).toBe(true);
  });
  await waitFor(() => expect(closed).toHaveBeenCalledTimes(1));
});
it('puts own content and actions into the header', async () => {
  const remove = vi.fn();
  const view = (code?: string) => (
    <SdSideDrawer
      open
      title="Customer"
      headerLeft={code && <span>{`Customer ${code}`}</span>}
      headerRight={
        <button type="button" onClick={remove}>
          Remove
        </button>
      }
    >
      Record
    </SdSideDrawer>
  );
  const { rerender } = render(view());
  // The title stands there until the record has loaded.
  expect(await screen.findByRole('dialog', { name: 'Customer' })).toBeVisible();
  rerender(view('KH-012'));
  expect(screen.getByRole('dialog', { name: 'Customer KH-012' })).toBeVisible();
  expect(screen.queryByText('Customer')).toBeNull();
  const action = screen.getByRole('button', { name: 'Remove' });
  // Enter right after opening must not run an action of the header.
  expect(action).not.toHaveFocus();
  const close = screen.getByRole('button', { name: 'Đóng' });
  expect(action.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(action);
  expect(remove).toHaveBeenCalledTimes(1);
});
it('places its content inside the requested container and detaches on unmount', () => {
  const host = document.createElement('aside');
  document.body.append(host);
  const app = render(
    <SdSideDrawer open container={host} title="Details" autoId="product">
      Product
    </SdSideDrawer>,
  );
  expect(host.querySelector('[data-autoid="components-side-drawer-product"]')).toHaveTextContent('Product');
  app.unmount();
  expect(host).toBeEmptyDOMElement();
  host.remove();
});
