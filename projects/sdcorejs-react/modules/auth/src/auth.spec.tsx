import '@testing-library/jest-dom/vitest';
import { StrictMode } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  SdAuthGuard,
  SdAuthProvider,
  SdAuthService,
  SdPortalGuard,
  useSdAuth,
  type ISdAuthConfiguration,
  type SdAuthInfo,
} from '../index.js';

const an: SdAuthInfo = { id: '1', username: 'an', firstName: 'An' };
function Who() {
  const { authInfo, signout } = useSdAuth();
  return <button onClick={() => void signout()}>{authInfo?.firstName ?? 'Nobody'}</button>;
}
const open = (configuration: ISdAuthConfiguration) =>
  render(
    <StrictMode>
      <SdAuthProvider configuration={configuration}>
        <Who />
      </SdAuthProvider>
    </StrictMode>,
  );
const quiet = () => vi.spyOn(console, 'error').mockImplementation(() => {});

it('shows the user from a promise', async () => {
  const authInfo = vi.fn(() => Promise.resolve(an));
  open({ guard: { authInfo } });
  expect(screen.getByRole('button')).toHaveTextContent('Nobody');
  await waitFor(() => expect(screen.getByRole('button')).toHaveTextContent('An'));
  expect(authInfo).toHaveBeenCalledOnce();
});

it('follows a source of users and lets go of it', async () => {
  const unsubscribe = vi.fn();
  let emit: (info: SdAuthInfo | undefined) => void = () => {};
  const { unmount } = open({
    guard: {
      authInfo: () => ({
        subscribe(observer) {
          emit = (info) => (typeof observer === 'function' ? observer(info) : observer?.next?.(info));
          return { unsubscribe };
        },
      }),
    },
  });
  act(() => emit(an));
  expect(screen.getByRole('button')).toHaveTextContent('An');
  act(() => emit(undefined));
  expect(screen.getByRole('button')).toHaveTextContent('Nobody');
  await act(async () => {});
  expect(unsubscribe).not.toHaveBeenCalled();
  unmount();
  await waitFor(() => expect(unsubscribe).toHaveBeenCalledOnce());
});

it('has no user when the application cannot say who it is', async () => {
  const error = quiet();
  open({ guard: { authInfo: () => Promise.reject(new Error('offline')) } });
  await waitFor(() => expect(error).toHaveBeenCalledOnce());
  open({
    guard: {
      authInfo: () => {
        throw new Error('broken');
      },
    },
  });
  await waitFor(() => expect(error).toHaveBeenCalledTimes(2));
  for (const button of screen.getAllByRole('button')) expect(button).toHaveTextContent('Nobody');
});

it('signs out through the application and then tells the listeners', async () => {
  const calls: string[] = [];
  const service = new SdAuthService({
    action: {
      signout: () => Promise.resolve().then(() => calls.push('application')),
      changePassword: () => calls.push('password'),
    },
  });
  const stop = service.onSignout(() => calls.push('listener'));
  service.onChangePassword(() => calls.push('changed'));
  await service.signout();
  await service.changePassword();
  expect(calls).toEqual(['application', 'listener', 'password', 'changed']);
  stop();
  await service.signout();
  expect(calls).toHaveLength(5);
  const failing = new SdAuthService({ action: { signout: () => Promise.reject(new Error('offline')) } });
  const listener = vi.fn();
  failing.onSignout(listener);
  await expect(failing.signout()).rejects.toThrow('offline');
  expect(listener).not.toHaveBeenCalled();
  const without = new SdAuthService();
  without.onSignout(listener);
  await without.signout();
  await without.changePassword();
  expect(listener).not.toHaveBeenCalled();
});

it('guards a page and the portal', async () => {
  const error = quiet();
  const auth = vi.fn((url: string) => Promise.resolve(url === '/orders'));
  const service = new SdAuthService({ guard: { auth, portal: () => Promise.reject(new Error('offline')) } });
  const view = (url: string) => (
    <SdAuthProvider service={service}>
      <SdAuthGuard url={url} loading="Loading" fallback="Sign in">
        Orders
      </SdAuthGuard>
      <SdPortalGuard fallback=" No portal">Portal</SdPortalGuard>
    </SdAuthProvider>
  );
  const { container, rerender } = render(view('/orders'));
  expect(container).toHaveTextContent('Loading');
  await waitFor(() => expect(container).toHaveTextContent('Orders No portal'));
  expect(error).toHaveBeenCalledOnce();
  rerender(view('/secret'));
  await waitFor(() => expect(container).toHaveTextContent('Sign in'));
  expect(auth.mock.calls).toEqual([['/orders'], ['/secret']]);
});

it('refuses when the check is missing or answers something else', async () => {
  const error = quiet();
  expect(await new SdAuthService().canActivate('auth', '/orders')).toBe(false);
  expect(error).toHaveBeenCalledWith(expect.stringContaining('guard.auth is not configured'));
  const loose = new SdAuthService({ guard: { portal: () => 'yes' as unknown as boolean } });
  expect(await loose.canActivate('portal', '/')).toBe(false);
  expect(() => render(<Who />)).toThrow('useSdAuth requires SdAuthProvider');
});
