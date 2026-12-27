import '@testing-library/jest-dom/vitest';
import { Component, StrictMode, type ReactNode } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  SdKeycloakInterceptor,
  SdKeycloakProvider,
  SdKeycloakService,
  useSdKeycloak,
  type SdKeycloakTenantConfig,
} from '../index.js';

const client = vi.hoisted(() => ({
  made: [] as unknown[],
  init: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  updateToken: vi.fn(),
  authenticated: false as boolean | undefined,
  token: undefined as string | undefined,
  onTokenExpired: undefined as (() => void) | undefined,
  onAuthLogout: undefined as (() => void) | undefined,
}));
vi.mock('keycloak-js', () => ({
  default: function Keycloak(config: unknown) {
    client.made.push(config);
    return client;
  },
}));

const config: SdKeycloakTenantConfig = {
  url: 'https://sso.example.com',
  realm: 'demo',
  clientId: 'web',
  secureRoutes: ['/api', 'https://api.example.com/v1'],
};
beforeEach(() => {
  client.made = [];
  client.authenticated = true;
  client.token = 'token-1';
  client.init.mockReset().mockResolvedValue(true);
  client.login.mockReset().mockResolvedValue(undefined);
  client.logout.mockReset().mockResolvedValue(undefined);
  client.updateToken.mockReset().mockImplementation(async () => {
    client.token = 'token-2';
    return true;
  });
  window.history.replaceState(null, '', '/');
});

it('starts once and finds the user without a sign-in page', async () => {
  const service = new SdKeycloakService();
  expect(service.getIsAuthenticated()).toBe(false);
  const loadTenantConfig = vi.fn(() => Promise.resolve(config));
  const both = await Promise.all([service.init({ loadTenantConfig }), service.init({ loadTenantConfig })]);
  expect(both).toEqual([true, true]);
  expect(loadTenantConfig).toHaveBeenCalledOnce();
  expect(client.made).toEqual([{ url: config.url, realm: 'demo', clientId: 'web' }]);
  expect(client.init).toHaveBeenCalledWith({
    onLoad: 'check-sso',
    silentCheckSsoRedirectUri: window.location.origin + '/silent-renew.html',
    checkLoginIframe: false,
  });
  expect(service.getToken()).toBe('token-1');
  expect(service.getIsAuthenticated()).toBe(true);
  expect(service.config).toBe(config);
  await service.logout();
  expect(client.logout).toHaveBeenCalledWith({ redirectUri: window.location.origin });
  await service.login();
  expect(client.login).toHaveBeenCalledOnce();
});

it('names what is missing in the configuration and may start again', async () => {
  const service = new SdKeycloakService();
  await expect(service.init({ ...config, realm: ' ', clientId: '' })).rejects.toThrow('realm, clientId');
  await expect(service.init(null as unknown as SdKeycloakTenantConfig)).rejects.toThrow();
  await expect(service.login()).rejects.toThrow('Call init first');
  await expect(service.init(config)).resolves.toBe(true);
});

it('says when no request will carry the token', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await new SdKeycloakService().init({ ...config, secureRoutes: [] });
  expect(warn).not.toHaveBeenCalled();
  await new SdKeycloakService().init({ ...config, secureRoutes: undefined });
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('secureRoutes'));
});

it('opens the error page when Keycloak does not start, but not from the error page', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const redirect = vi.fn();
  client.init.mockRejectedValue(new Error('offline'));
  const names = { authErrorUrl: '/errors/sign-in.html', silentRenewUrl: 'assets/renew' };
  expect(await new SdKeycloakService({ redirect }).init({ ...config, ...names })).toBe(false);
  expect(redirect).toHaveBeenCalledWith(window.location.origin + '/errors/sign-in.html');
  expect(client.init).toHaveBeenCalledWith(
    expect.objectContaining({ silentCheckSsoRedirectUri: window.location.origin + '/assets/renew.html' }),
  );
  window.history.replaceState(null, '', '/errors/sign-in.html');
  expect(await new SdKeycloakService({ redirect }).init({ ...config, ...names })).toBe(false);
  expect(client.init).toHaveBeenCalledOnce();
  expect(redirect).toHaveBeenCalledOnce();
});

it('renews an ended token, else asks for a sign-in', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await new SdKeycloakService().init(config);
  client.onTokenExpired?.();
  await waitFor(() => expect(client.updateToken).toHaveBeenCalledWith(30));
  expect(client.login).not.toHaveBeenCalled();
  client.updateToken.mockRejectedValue(new Error('session over'));
  client.onTokenExpired?.();
  await waitFor(() => expect(client.login).toHaveBeenCalledOnce());
  expect(warn).toHaveBeenCalledOnce();
});

it('sends a fresh token only with the listed requests', async () => {
  const service = new SdKeycloakService();
  const interceptor = new SdKeycloakInterceptor(service);
  const next = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response());
  const sent = async (url: string, init: RequestInit = {}) => {
    await interceptor.intercept(url, init, next);
    return new Headers(next.mock.lastCall?.[1].headers).get('Authorization');
  };
  expect(await sent('/api/orders')).toBeNull();
  await service.init(config);
  expect(await sent('/api/orders', { headers: { 'X-Test': '1' } })).toBe('Bearer token-2');
  expect(new Headers(next.mock.lastCall?.[1].headers).get('X-Test')).toBe('1');
  expect(await sent('https://api.example.com/v1/orders')).toBe('Bearer token-2');
  client.updateToken.mockClear();
  for (const url of [
    '/apix/orders',
    'https://evil.example.com/api/orders',
    'https://api.example.com.evil.test/v1/orders',
    'https://api.example.com/v2',
  ])
    expect(await sent(url)).toBeNull();
  expect(client.updateToken).not.toHaveBeenCalled();
  client.updateToken.mockRejectedValue(new Error('session over'));
  next.mockClear();
  await expect(sent('/api/orders')).rejects.toThrow('session over');
  expect(next).not.toHaveBeenCalled();
  client.authenticated = false;
  expect(await sent('/api/orders')).toBeNull();
});

class Boundary extends Component<{ children: ReactNode }, { message?: string }> {
  override state: { message?: string } = {};
  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }
  override render() {
    return this.state.message ?? this.props.children;
  }
}
function Header() {
  const { authenticated, logout } = useSdKeycloak();
  return <button onClick={() => void logout()}>{authenticated ? 'Sign out' : 'Sign in'}</button>;
}

it('shows the application after Keycloak has answered', async () => {
  const service = new SdKeycloakService();
  render(
    <StrictMode>
      <SdKeycloakProvider service={service} configuration={config} loading="Loading">
        <Header />
      </SdKeycloakProvider>
    </StrictMode>,
  );
  expect(document.body).toHaveTextContent('Loading');
  expect(await screen.findByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  expect(client.init).toHaveBeenCalledOnce();
  client.authenticated = false;
  act(() => client.onAuthLogout?.());
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
});

it('gives a wrong configuration to the error boundary', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <Boundary>
      <SdKeycloakProvider service={new SdKeycloakService()} configuration={{ ...config, url: '' }}>
        <Header />
      </SdKeycloakProvider>
    </Boundary>,
  );
  await waitFor(() => expect(document.body).toHaveTextContent('Missing configuration: url'));
  expect(() => render(<Header />)).toThrow('useSdKeycloak requires SdKeycloakProvider');
});
