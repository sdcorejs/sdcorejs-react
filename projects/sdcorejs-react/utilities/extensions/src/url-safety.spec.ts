import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SD_NON_BROWSER_ORIGIN,
  sdIsAllowedOrigin,
  sdIsExternalHttpUrl,
  sdIsPathPrefix,
  sdIsSafeResourceUrl,
  sdMatchesSecureRoute,
  sdOpenExternal,
  sdParseUrl,
  sdResolveBaseOrigin,
} from '../index.js';

const app = 'https://app.example.com';
afterEach(() => void vi.unstubAllGlobals());

it('resolves relative URLs against the given origin, the page, or the fixed one', () => {
  expect(sdResolveBaseOrigin(app)).toBe(app);
  expect(sdResolveBaseOrigin()).toBe(location.origin);
  vi.stubGlobal('location', undefined);
  expect(sdResolveBaseOrigin()).toBe(SD_NON_BROWSER_ORIGIN);
  vi.stubGlobal('location', { origin: 'null' });
  expect(sdResolveBaseOrigin()).toBe(SD_NON_BROWSER_ORIGIN);
});

it('parses without throwing', () => {
  expect(sdParseUrl(' /orders ', app)?.href).toBe(app + '/orders');
  for (const value of ['/orders', '', '  ', null, undefined, 'http://'])
    expect(sdParseUrl(value)).toBeUndefined();
});

it.each([
  ['https://example.com/a', true],
  ['HTTP://example.com', true],
  ['httpfoo', false],
  ['/relative', false],
  ['javascript:fetch(1)//http', false],
  ['https://bank.example@evil.example/x', false],
  [null, false],
])('%s is external: %s', (url, expected) => {
  expect(sdIsExternalHttpUrl(url)).toBe(expected);
});

it('parses an absolute URL with an empty base', () => {
  for (const base of ['', null, undefined])
    expect(sdParseUrl('https://a.example/x', base as string)?.href).toBe('https://a.example/x');
  expect(sdParseUrl('/x', '')).toBeUndefined();
});

it('opens only external URLs, cut off from this page', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  for (const url of ['javascript:alert(1)', '/orders', undefined]) expect(sdOpenExternal(url)).toBeNull();
  expect(open).not.toHaveBeenCalled();
  sdOpenExternal('https://example.com');
  expect(open).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener,noreferrer');
});

it('allows this origin and the listed ones', () => {
  expect(sdIsAllowedOrigin('/api', [], app)).toBe(true);
  expect(sdIsAllowedOrigin('https://cdn.example.com/x', ['https://cdn.example.com/other'], app)).toBe(true);
  expect(sdIsAllowedOrigin('https://cdn.example.com.evil.example', ['https://cdn.example.com'], app)).toBe(
    false,
  );
  expect(sdIsAllowedOrigin('', [app], app)).toBe(false);
});

it('matches whole path segments', () => {
  for (const path of ['/api/v1', '/api/v1/', '/api/v1/users'])
    expect(sdIsPathPrefix('/api/v1/', path)).toBe(true);
  expect(sdIsPathPrefix('/api/v1', '/api/v1beta')).toBe(false);
  expect(sdIsPathPrefix('/', '/anything')).toBe(true);
  expect(sdIsPathPrefix('', '/anything')).toBe(false);
});

describe('secure routes', () => {
  it.each([
    ['/api/v1/users', ['/api/v1'], true],
    ['https://evil.example/api/v1', ['/api/v1'], false],
    ['https://api.example.com/v1/x', ['https://api.example.com/v1'], true],
    ['http://api.example.com/v1/x', ['https://api.example.com/v1'], false],
    ['/api', ['', '  '], false],
    ['/api', undefined, false],
  ])('%s with %j: %s', (url, routes, expected) => {
    expect(sdMatchesSecureRoute(url, routes, app)).toBe(expected);
  });
});

it.each([
  ['/files/a.pdf', true],
  ['https://cdn.example.com/a.png', true],
  ['blob:https://app.example.com/1', true],
  ['data:image/png;base64,AA', true],
  ['data:application/pdf,x', true],
  ['data:text/html,<script>', false],
  ['java\nscript:alert(1)', false],
  ['vbscript:x', false],
  ['file:///etc/passwd', false],
  ['mailto:a@example.com', false],
  ['https://real.example@evil.example', false],
  ['', false],
])('%j is a safe resource: %s', (url, expected) => {
  expect(sdIsSafeResourceUrl(url, app)).toBe(expected);
});
