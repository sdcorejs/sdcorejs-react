import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { SdApiService, type SdApiFetch } from '../../../../../services/api/index.js';
import { forgetPatterns, openPatterns } from '../../pattern.testing.js';
import { CustomerService } from './services/customer.service.js';

beforeAll(
  () =>
    Promise.all([
      import('../../core/mock-api/mock-backend.factory.js'),
      import('./pages/list.page.js'),
      import('./pages/profile.page.js'),
      import('./pages/sheet.page.js'),
    ]),
  120_000,
);
afterEach(forgetPatterns);

describe('CustomerService', () => {
  it('reads each relation on its own and stops a read that nobody waits for', async () => {
    const urls: string[] = [];
    const fetch: SdApiFetch = (url, { signal }) => {
      urls.push(url);
      return new Promise((_, reject) =>
        signal?.addEventListener('abort', () => reject(signal.reason as Error), { once: true }),
      );
    };
    const customers = new CustomerService(new SdApiService({ fetch }), '/mock');
    for (const relation of ['orders', 'debts', 'documents', 'activities'] as const) {
      const controller = new AbortController();
      const read = customers[relation]('12', 5, { signal: controller.signal });
      controller.abort();
      await expect(read, relation).rejects.toThrow();
      expect(urls.at(-1)).toBe(`/mock/customers/12/${relation}?limit=5`);
    }
  });

  it('sends pages and filters in the format of the API', async () => {
    const fetch = vi.fn<SdApiFetch>(async () => new Response('{"items":[],"total":2}', { status: 200 }));
    const customers = new CustomerService(new SdApiService({ fetch }), '/mock');
    const filters = [{ field: 'status', operator: 'EQUAL', data: 'OVERDUE' }] as const;
    expect(await customers.debts('12', { filters: [...filters], pageSize: 10, pageNumber: 1 })).toEqual({
      items: [],
      total: 2,
    });
    const query = new URLSearchParams(fetch.mock.lastCall![0].split('?')[1]);
    expect(Object.fromEntries(query)).toEqual({
      filters: JSON.stringify(filters),
      pageSize: '10',
      pageNumber: '1',
    });
  });

  it('shares one read of a record until it is saved', async () => {
    const fetch = vi.fn<SdApiFetch>(async () => new Response('{"id":"3"}', { status: 200 }));
    const customers = new CustomerService(new SdApiService({ fetch }), '/mock');
    await Promise.all([customers.cachedDetail('3'), customers.cachedDetail('3')]);
    expect(fetch).toHaveBeenCalledTimes(1);
    const changes = customers.changes.count.value;
    await customers.update('3', {
      ...{ name: 'A', type: 'individual', tier: 'standard', status: 'active', note: null },
      ...{ email: '', phone: '', address: '', taxCode: null },
    });
    expect(customers.changes.count.value).toBe(changes + 1);
    await customers.cachedDetail('3');
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});

describe('customer profile', () => {
  const card = (key: string) =>
    waitFor(() => {
      const found = document.querySelector<HTMLElement>(`[data-autoid="customer-360-card-${key}"]`);
      expect(found).not.toBeNull();
      return found!;
    });

  it('shows a failed card without the words of the error, and reads only that one again', async () => {
    sessionStorage.setItem(
      'sd-pattern.mock-api',
      JSON.stringify({ reads: { 'customers/12/orders': { mode: 'error-once' } } }),
    );
    openPatterns('/pattern/customer/12/360');
    const orders = await card('orders');
    const retry = await within(orders).findByRole('button', { name: /Thử lại/ });
    expect(orders).toHaveTextContent('Không tải được đơn hàng gần đây');
    expect(orders).not.toHaveTextContent('mô phỏng');
    expect(within(orders).queryByRole('link', { name: /Xem tất cả/ })).toBeNull();
    fireEvent.click(retry);
    await within(orders).findByText('DH2408');
    expect(within(orders).getByRole('link', { name: /Xem tất cả/ })).toHaveAttribute(
      'href',
      expect.stringContaining('tab=orders'),
    );
  });

  it('follows another customer, also one without records', async () => {
    const view = openPatterns('/pattern/customer/12/360');
    await within(await card('orders')).findByText('DH2408');
    act(() => view.browse('/pattern/customer/39/360'));
    await waitFor(async () => expect(await card('orders')).toHaveTextContent('Khách hàng chưa có đơn hàng.'));
    expect(screen.queryByText('DH2408')).toBeNull();
  });

  it('hides the debts from a role that may not see them', async () => {
    sessionStorage.setItem('sd-pattern.role', '"viewer"');
    openPatterns('/pattern/customer/12/360');
    await card('orders');
    expect(document.querySelector('[data-autoid="customer-360-card-debts"]')).toBeNull();
    expect(screen.queryByRole('tab', { name: /Công nợ/ })).toBeNull();
  });
});
