import '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { SdSideDrawer, type SdSideDrawerRef } from '../index.js';
it('keeps a refused drawer open, then closes once', async () => {
  const ref = createRef<SdSideDrawerRef>(),
    closed = vi.fn(),
    guard = vi.fn<() => boolean>().mockReturnValueOnce(false).mockReturnValue(true);
  render(
    <SdSideDrawer ref={ref} title="Details" onSdClosed={closed} beforeClose={guard}>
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
