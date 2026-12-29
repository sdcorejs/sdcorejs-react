import '@testing-library/jest-dom/vitest';
import { StrictMode, type ReactNode } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  SD_PERMISSION_PUBLIC,
  SdPermission,
  SdPermissionGuard,
  SdPermissionProvider,
  SdPermissionService,
  useSdPermission,
  type ISdPermissionConfiguration,
} from '../index.js';

beforeEach(() => sessionStorage.clear());
function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const quiet = () => vi.spyOn(console, 'error').mockImplementation(() => {});

it('asks each source once and answers from memory', async () => {
  const loadPermissions = vi.fn(() => Promise.resolve(['ORDER_VIEW', 'ORDER_VIEW', 'ORDER_EDIT']));
  const service = new SdPermissionService({ loadPermissions });
  const listener = vi.fn();
  service.subscribe(listener);
  expect(service.state.loaded).toBe(false);
  expect(service.hasPermission('ORDER_VIEW')).toBe(false);
  const both = await Promise.all([service.loadPermissions(), service.loadPermissions()]);
  expect(both).toEqual([
    ['ORDER_VIEW', 'ORDER_EDIT'],
    ['ORDER_VIEW', 'ORDER_EDIT'],
  ]);
  expect(await service.loadPermissions()).toEqual(['ORDER_VIEW', 'ORDER_EDIT']);
  expect(loadPermissions).toHaveBeenCalledOnce();
  expect(listener).toHaveBeenCalledOnce();
  expect(service.state.loaded).toBe(true);
  expect(service.hasPermission('ORDER_EDIT')).toBe(true);
  expect(service.hasPermission(['ORDER_DELETE', 'ORDER_VIEW'])).toBe(true);
  expect(service.hasPermission(['ORDER_DELETE', ''])).toBe(false);
});

it('refuses an empty permission and says so once', () => {
  const error = quiet();
  const service = new SdPermissionService({ loadPermissions: () => [] });
  for (const permission of [undefined, null, '', '  ', [], ['', '  ']])
    expect(service.hasPermission(permission)).toBe(false);
  expect(error).toHaveBeenCalledOnce();
  expect(service.hasPermission(SD_PERMISSION_PUBLIC)).toBe(true);
  expect(service.hasPermission(['NO', SD_PERMISSION_PUBLIC])).toBe(true);
});

it('keeps sources apart, and the one without a key answers for the others', async () => {
  const service = new SdPermissionService([
    { loadPermissions: () => ['A'] },
    { key: 'crm', loadPermissions: () => Promise.resolve(['B']) },
    { key: 'open', disabled: true, loadPermissions: () => [] },
  ]);
  await service.loadAllPermissions();
  expect(service.hasPermission('A')).toBe(true);
  expect(service.hasPermission('A', 'crm')).toBe(false);
  expect(service.hasPermission('B', 'crm')).toBe(true);
  expect(service.hasPermission('A', 'unknown')).toBe(true);
  expect(service.hasPermission('anything', 'open')).toBe(true);
  expect(
    () =>
      new SdPermissionService([
        { key: 'crm', loadPermissions: () => [] },
        { key: 'crm', loadPermissions: () => [] },
      ]),
  ).toThrow('Duplicate permission configuration key: crm');
});

it('counts a failed request as no permission', async () => {
  const error = quiet();
  const service = new SdPermissionService({ loadPermissions: () => Promise.reject(new Error('offline')) });
  expect(await service.loadPermissions()).toEqual([]);
  expect(error).toHaveBeenCalledWith('[Permission] Loading the permissions failed', expect.any(Error));
});

it('drops an answer that arrives after sign-out', async () => {
  const old = deferred<string[]>();
  const loadPermissions = vi.fn<ISdPermissionConfiguration['loadPermissions']>();
  loadPermissions.mockReturnValueOnce(old.promise).mockReturnValueOnce(['VIEWER']);
  const service = new SdPermissionService({ loadPermissions, persistCache: true });
  const first = service.loadPermissions();
  service.reset();
  old.resolve(['ADMIN']);
  await first;
  expect(service.hasPermission('ADMIN')).toBe(false);
  expect(JSON.stringify({ ...sessionStorage })).not.toContain('ADMIN');
  await service.loadPermissions();
  expect(service.hasPermission('VIEWER')).toBe(true);
  expect(service.hasPermission('ADMIN')).toBe(false);
});

it('keeps the codes for a reload only when asked to', async () => {
  const loadPermissions = vi.fn(() => ['A']);
  await new SdPermissionService({ loadPermissions }).loadPermissions();
  expect(sessionStorage).toHaveLength(0);
  await new SdPermissionService({ loadPermissions, persistCache: true }).loadPermissions();
  const reloaded = new SdPermissionService({ loadPermissions, persistCache: true });
  await reloaded.loadPermissions();
  expect(loadPermissions).toHaveBeenCalledTimes(2);
  expect(reloaded.hasPermission('A')).toBe(true);
  reloaded.invalidate();
  expect(reloaded.hasPermission('A')).toBe(false);
  await reloaded.loadPermissions();
  expect(loadPermissions).toHaveBeenCalledTimes(3);
  reloaded.reset();
  await new SdPermissionService({ loadPermissions, persistCache: true }).loadPermissions();
  expect(loadPermissions).toHaveBeenCalledTimes(4);
});

it('decides about routes', async () => {
  const error = quiet();
  const portal = vi.fn();
  const crm = vi.fn();
  const service = new SdPermissionService([
    { loadPermissions: () => ['A'], onForbidden: portal },
    { key: 'crm', loadPermissions: () => [], onForbidden: crm },
    { key: 'hr', loadPermissions: () => [] },
  ]);
  expect(await service.canActivate()).toBe(true);
  expect(await service.canActivateChild({ permission: 'A' })).toBe(true);
  expect(await service.canActivateChild({ permission: SD_PERMISSION_PUBLIC })).toBe(true);
  // A page without a declaration may be the "forbidden" page itself.
  expect(await service.canActivateChild({}, '/orders')).toBe(false);
  expect(error).toHaveBeenCalledWith(expect.stringContaining('"/orders"'));
  expect(portal).not.toHaveBeenCalled();
  expect(await service.canActivateChild({ permission: 'A', permissionKey: 'crm' })).toBe(false);
  expect(crm).toHaveBeenCalledOnce();
  expect(await service.canActivateChild({ permission: 'A', permissionKey: 'hr' })).toBe(false);
  expect(portal).toHaveBeenCalledOnce();
});

it('reads the token and its claims', async () => {
  const claims = { name: 'Nguyễn Văn An', roles: ['a?b>c'] };
  const payload = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(claims))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const getToken = vi.fn(() => Promise.resolve<string | null>(`head.${payload}.sign`));
  const service = new SdPermissionService([
    { loadPermissions: () => [], getToken },
    { key: 'crm', loadPermissions: () => [] },
  ]);
  expect(await service.readUnverifiedTokenClaims()).toEqual(claims);
  const error = quiet();
  getToken.mockResolvedValue('broken');
  expect(await service.readUnverifiedTokenClaims()).toBeNull();
  expect(error).toHaveBeenCalledOnce();
  getToken.mockResolvedValue(null);
  expect(await service.getToken()).toBeUndefined();
  expect(await service.readUnverifiedTokenClaims()).toBeNull();
  await expect(service.getToken('crm')).rejects.toThrow('getToken is not configured');
});

const page = (service: SdPermissionService, children: ReactNode) =>
  render(
    <StrictMode>
      <SdPermissionProvider service={service}>{children}</SdPermissionProvider>
    </StrictMode>,
  );

it('shows a part of the page to users with the permission', async () => {
  const service = new SdPermissionService([
    { loadPermissions: () => ['EDIT'] },
    { key: 'crm', loadPermissions: () => ['SELL'] },
  ]);
  page(
    service,
    <>
      <SdPermission permission="EDIT">Edit</SdPermission>
      <SdPermission permission={['REMOVE', 'EDIT']}>Change</SdPermission>
      <SdPermission permission="REMOVE" fallback="Ask an administrator">
        Remove
      </SdPermission>
      <SdPermission permission="SELL" permissionKey="crm">
        Sell
      </SdPermission>
    </>,
  );
  expect(screen.queryByText(/Edit/)).toBeNull();
  await act(() => service.loadAllPermissions());
  expect(document.body).toHaveTextContent('EditChangeAsk an administratorSell');
  act(() => service.reset());
  expect(screen.queryByText(/Sell/)).toBeNull();
});

it('guards a page', async () => {
  const codes = deferred<string[]>();
  const onForbidden = vi.fn();
  const loadPermissions = vi.fn(() => codes.promise);
  const service = new SdPermissionService({ loadPermissions, onForbidden });
  const view = (permission: string) => (
    <StrictMode>
      <SdPermissionProvider service={service}>
        <SdPermissionGuard permission={permission} loading="Loading" fallback="Forbidden">
          Orders
        </SdPermissionGuard>
      </SdPermissionProvider>
    </StrictMode>
  );
  const { rerender, container } = render(view('ORDER_VIEW'));
  expect(container).toHaveTextContent('Loading');
  await act(async () => {
    codes.resolve(['ORDER_VIEW']);
    await codes.promise;
  });
  await waitFor(() => expect(container).toHaveTextContent('Orders'));
  expect(loadPermissions).toHaveBeenCalledOnce();
  expect(onForbidden).not.toHaveBeenCalled();
  rerender(view('ORDER_EDIT'));
  expect(container).toHaveTextContent('Forbidden');
  expect(onForbidden).toHaveBeenCalled();
});

it('only loads without a permission, and refuses a forgotten one', async () => {
  quiet();
  const service = new SdPermissionService({ loadPermissions: () => [] });
  page(
    service,
    <>
      <SdPermissionGuard>Portal</SdPermissionGuard>
      <SdPermissionGuard permission={undefined} fallback="Refused">
        Page
      </SdPermissionGuard>
    </>,
  );
  await waitFor(() => expect(document.body).toHaveTextContent('PortalRefused'));
});

it('makes its own service from a configuration and needs a provider', async () => {
  const configuration: ISdPermissionConfiguration = { loadPermissions: () => ['A'] };
  function Reader() {
    const { hasPermission, loaded, service } = useSdPermission();
    return (
      <button onClick={() => void service.loadAllPermissions()}>
        {String(loaded && hasPermission('A'))}
      </button>
    );
  }
  const { rerender } = render(
    <SdPermissionProvider configuration={configuration}>
      <Reader />
    </SdPermissionProvider>,
  );
  await act(async () => screen.getByRole('button').click());
  expect(screen.getByRole('button')).toHaveTextContent('true');
  rerender(
    <SdPermissionProvider configuration={{ loadPermissions: () => [] }}>
      <Reader />
    </SdPermissionProvider>,
  );
  expect(screen.getByRole('button')).toHaveTextContent('false');
  quiet();
  expect(() => render(<Reader />)).toThrow('useSdPermission requires SdPermissionProvider');
});
