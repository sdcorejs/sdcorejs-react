import { describe, expect, it } from 'vitest';
import { sdGenericRoute, sdGenericUrl, type SdGenericRoute } from './generic-route.js';

describe('the address of a generic screen', () => {
  it('names the screen, and a screen gives the address back', () => {
    const order = { module: 'tms', entity: 'order' };
    const routes: [string, SdGenericRoute][] = [
      ['/generic/tms/order', { ...order, action: 'list' }],
      ['/generic/tms/order/create', { ...order, action: 'create' }],
      ['/generic/tms/order/configuration', { ...order, action: 'configuration' }],
      ['/generic/tms/order/7/detail', { ...order, action: 'detail', id: '7' }],
      ['/generic/tms/order/7/update', { ...order, action: 'update', id: '7' }],
      ['/generic/tms/sales.order_v-2', { module: 'tms', entity: 'sales.order_v-2', action: 'list' }],
    ];
    for (const [url, route] of routes) {
      expect(sdGenericRoute(url)).toEqual(route);
      expect(sdGenericUrl(route)).toBe(url);
      expect(sdGenericRoute('/app' + url, '/app/')).toEqual(route);
      expect(sdGenericUrl(route, '/app/')).toBe('/app' + url);
    }
    expect(sdGenericRoute('/generic/tms/order/?page=2#x')).toEqual(routes[0]![1]);
  });

  it('keeps any id of a record whole', () => {
    const route: SdGenericRoute = { module: 'tms', entity: 'order', action: 'detail', id: 'A/1 ?#ü' };
    expect(sdGenericUrl(route)).toBe('/generic/tms/order/A%2F1%20%3F%23%C3%BC/detail');
    expect(sdGenericRoute(sdGenericUrl(route))).toEqual(route);
  });

  it('is nothing for other addresses, and for names that could reach another path of the backend', () => {
    for (const url of [
      '/',
      '/orders',
      '/generic',
      '/generic/tms',
      '/generic/tms/..%2Fadmin',
      '/generic/tms/a%20b',
      '/generic/tms/a..b',
      '/generic/tms/.order',
      '/generic/tms/%E0%A4%A',
      '/generic/tms/order/7',
      '/generic/tms/order/7/remove',
      '/generic/tms/order/7/detail/more',
      '/other/generic/tms/order',
    ])
      expect(sdGenericRoute(url), url).toBeNull();
    expect(sdGenericRoute('/generic/tms/order', '/app')).toBeNull();
    expect(sdGenericRoute('/apple/generic/tms/order', '/app')).toBeNull();
  });
});
