import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PATTERN_CATALOG } from './core/pattern-shell/catalog/pattern-catalog.js';
import { forgetPatterns, openPatterns } from './pattern.testing.js';

/** The screens load on demand. Loaded once here, no test waits for them. */
beforeAll(
  () =>
    Promise.all([
      import('./core/mock-api/mock-backend.factory.js'),
      import('./core/pattern-shell/index/index.page.js'),
      import('./features/order/pages/create.page.js'),
      import('./features/order/pages/detail.page.js'),
      import('./features/order/pages/list.page.js'),
      import('./features/order/pages/update.page.js'),
      import('./features/product/pages/create.page.js'),
      import('./features/product/pages/detail.page.js'),
      import('./features/product/pages/list.page.js'),
      import('./features/product/pages/update.page.js'),
      import('../../../services/confirm/confirm-dialog.js'),
    ]),
  120_000,
);
afterEach(forgetPatterns);

/** Looking for roles in a page with a table takes long on a busy computer. */
const heading = (name: string | RegExp) =>
  screen.findByRole('heading', { level: 1, name }, { timeout: 20_000 });
const click = async (name: string | RegExp, scope = screen as Pick<typeof screen, 'findByRole'>) =>
  void fireEvent.click(await scope.findByRole('button', { name }));
/** A command that opens another screen, which is a link that looks like a button. */
const follow = async (name: string) => void fireEvent.click(await screen.findByRole('link', { name }));
const answer = async (name: string) => {
  const question = await screen.findByText('Rời trang khi chưa lưu?');
  await click(name, within(question.closest<HTMLElement>('.ant-modal')!));
  await waitFor(() => expect(screen.queryByText('Rời trang khi chưa lưu?')).toBeNull());
};

describe('SdPatternRoutes', () => {
  it('lists every screen of the catalog, each with an address that opens', async () => {
    openPatterns('/pattern');
    await heading('Pattern');
    const links = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'))
      .filter((href) => href?.startsWith('/pattern/'));
    expect(links).toHaveLength(PATTERN_CATALOG.flatMap(({ routes }) => routes).length);
    expect(links).toContain('/pattern/product');
  });

  it('says that an address or a record does not exist', async () => {
    const view = openPatterns('/pattern/nothing');
    await waitFor(() => expect(view.container.querySelector('[data-state="not-found"]')).not.toBeNull());
    act(() => view.browse('/pattern/product/999/detail'));
    await waitFor(() => expect(view.container.querySelector('[data-state="not-found"]')).not.toBeNull());
    act(() => view.browse('/pattern/product/1/detail'));
    await heading(/Chi tiết sản phẩm #SP-001/);
  });

  it('lets the application draw its own page for a failure, with a way to try again', async () => {
    sessionStorage.setItem(
      'sd-pattern.mock-api',
      JSON.stringify({ reads: { 'products/1': { mode: 'error-once' } } }),
    );
    openPatterns('/pattern/product/1/detail', {
      renderFailure: ({ kind, retry }) => <button onClick={retry}>{'own ' + kind}</button>,
    });
    await click('own unavailable');
    await heading(/Chi tiết sản phẩm #SP-001/);
  });

  it('refuses a screen that the role may not see', async () => {
    sessionStorage.setItem('sd-pattern.role', '"viewer"');
    const view = openPatterns('/pattern/product/create');
    await waitFor(() => expect(view.container.querySelector('[data-state="forbidden"]')).not.toBeNull());
    // Another role opens the same address.
    fireEvent.click(screen.getByRole('radio', { name: /Quản trị/ }));
    await heading('Tạo mới sản phẩm');
  });

  it('shows the code of the open screen', async () => {
    openPatterns('/pattern/product/1/detail');
    await heading(/#SP-001/);
    await click(/Xem source/);
    const drawer = await screen.findByRole('dialog');
    await waitFor(() => expect(drawer).toHaveTextContent('features/product/'));
  });
});

describe('unsaved changes', () => {
  const name = () => screen.findByRole('textbox', { name: /Tên sản phẩm/ });

  it('ask before another screen opens, and count by value', async () => {
    const view = openPatterns('/pattern/product/1/update');
    await heading(/Cập nhật sản phẩm/);
    fireEvent.change(await name(), { target: { value: 'Tên khác' } });
    await follow('Hủy');
    await answer('Ở lại');
    expect(view.url()).toBe('/pattern/product/1/update');
    expect(await name()).toHaveValue('Tên khác');
    fireEvent.change(await name(), { target: { value: 'Nước suối 500ml' } });
    await act(() => new Promise((resolve) => setTimeout(resolve, 320)));
    await follow('Hủy');
    await heading(/Chi tiết sản phẩm #SP-001/);
    expect(view.url()).toBe('/pattern/product/1/detail');
  });

  it('ask also when the browser goes back, and keep the form behind the question', async () => {
    const view = openPatterns('/pattern/product/1/update');
    fireEvent.change(await name(), { target: { value: 'Tên khác' } });
    act(() => view.browse('/pattern/product'));
    await answer('Ở lại');
    // The address of the form is back.
    expect(view.url()).toBe('/pattern/product/1/update');
    expect(await name()).toHaveValue('Tên khác');
    act(() => view.browse('/pattern/product'));
    await answer('Rời trang');
    await heading('Sản phẩm');
  });

  it('are gone after a save', async () => {
    const view = openPatterns('/pattern/product/1/update');
    fireEvent.change(await name(), { target: { value: 'Nước suối 1,5L' } });
    await click('Lưu');
    await heading(/Chi tiết sản phẩm #SP-001/);
    expect(view.url()).toBe('/pattern/product/1/detail');
    expect(await screen.findAllByText('Nước suối 1,5L')).not.toHaveLength(0);
  });
});

describe('order', () => {
  const total = (container: HTMLElement) =>
    container.querySelector('[data-autoid="order-total"]')?.textContent;
  const quantities = () => screen.getAllByRole('textbox', { name: /^Số lượng/ });

  it('opens the detail instead of the form of an order that can no longer change', async () => {
    const view = openPatterns('/pattern/order/2399/update');
    expect(await screen.findAllByText('Đơn ĐH-2399 không còn sửa được.')).not.toHaveLength(0);
    await waitFor(() => expect(view.url()).toBe('/pattern/order/2399/detail'));
  });

  it('shows the errors of the API on the lines', async () => {
    openPatterns('/pattern/order/2400/update');
    await heading(/Cập nhật đơn hàng #ĐH-2400/);
    const [first] = quantities();
    fireEvent.change(first!, { target: { value: '60' } });
    fireEvent.blur(first!);
    await click('Lưu');
    await waitFor(() => expect(quantities()[0]).toBeInvalid());
    await waitFor(() => expect(quantities()[0]).toHaveFocus());
  });

  it('follows another order', async () => {
    const view = openPatterns('/pattern/order/2400/update');
    await heading(/#ĐH-2400/);
    const before = total(view.container);
    act(() => view.browse('/pattern/order/2396/update'));
    await waitFor(() => expect(screen.queryByRole('heading', { level: 1, name: /#ĐH-2400/ })).toBeNull());
    await waitFor(() => expect(view.url()).toMatch(/2396/));
    expect(total(view.container)).not.toBe(before);
    expect(screen.queryByText('Rời trang khi chưa lưu?')).toBeNull();
  });

  for (const [form, query] of [
    ['a plain table', ''],
    ['SdTable', '?lines=table'],
  ] as const)
    it(`adds, changes and removes lines in ${form}`, async () => {
      const view = openPatterns('/pattern/order/create' + query);
      await heading('Tạo mới đơn hàng');
      await waitFor(() => expect(quantities()).toHaveLength(1));
      const type = (field: RegExp, value: string) => {
        const input = screen.getAllByRole('textbox', { name: field })[0]!;
        fireEvent.change(input, { target: { value } });
        fireEvent.blur(input);
      };
      type(/^Số lượng/, '3');
      type(/^Đơn giá/, '1000');
      await waitFor(() => expect(total(view.container)).toMatch(/^3[.,]000$/));
      await click('Thêm dòng');
      await waitFor(() => expect(quantities()).toHaveLength(2));
      expect(quantities()[0]).toHaveValue('3');
      expect(total(view.container)).toMatch(/^3[.,]000$/);
      fireEvent.click(screen.getAllByRole('button', { name: 'Xóa dòng' })[0]!);
      await waitFor(() => expect(quantities()).toHaveLength(1));
      // The first line went, not the last one.
      expect(quantities()[0]).toHaveValue('1');
      expect(total(view.container)).toBe('0');
    });
});
