import '@testing-library/jest-dom/vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_CODES, button, codeOf, open, recordLink } from '../generic.harness.js';

const LIST = '/generic/tms/order';
const list = () => document.querySelector<HTMLElement>('.sd-generic-list')!;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe('the generic screens', () => {
  it('open the list of an entity', async () => {
    const { adapter } = open(LIST, { strict: true });
    expect(await screen.findByRole('heading', { level: 1, name: 'Order' })).toBeVisible();
    expect(await recordLink('SO1')).toBeVisible();
    expect(adapter.query).toHaveBeenCalledWith(
      'order',
      expect.objectContaining({ pageNumber: 0, pageSize: 20 }),
    );
  });

  it('refuse a screen and hide its button without the permission', async () => {
    const view = open(LIST, { codes: [codeOf('list'), codeOf('detail')] });
    await recordLink('SO1');
    for (const name of ['Create', 'Import', 'Configure'])
      expect(screen.queryByRole('button', { name: new RegExp(name, 'i') })).toBeNull();
    await view.go(LIST + '/create');
    expect(await screen.findByText('Access denied')).toBeVisible();
    expect(list()).toBeNull();
    await view.go(LIST + '/configuration');
    expect(screen.getByText('Access denied')).toBeVisible();
    await view.go(LIST);
    expect(await recordLink('SO1')).toBeVisible();
  });

  it('refuse a form without the permission of the list below it', async () => {
    const { adapter } = open(LIST + '/1/detail', { codes: [codeOf('detail')] });
    expect(await screen.findByText('Access denied')).toBeVisible();
    expect(adapter.schema).not.toHaveBeenCalled();
  });

  it('wait for the permissions of the user before they show or refuse anything', async () => {
    let answer!: (codes: string[]) => void;
    const { adapter } = open(LIST, {
      codes: () => new Promise((resolve) => (answer = resolve)),
      routes: { loading: <span>one moment</span>, forbidden: <span>no</span> },
    });
    expect(screen.getByText('one moment')).toBeVisible();
    expect(adapter.schema).not.toHaveBeenCalled();
    await act(async () => answer([codeOf('create')]));
    expect(await screen.findByText('no')).toBeVisible();
  });

  it('let everything through while the checks are off', async () => {
    const view = open(LIST, { codes: [], permission: false });
    expect(await button(/Create/)).toBeVisible();
    await view.go(LIST + '/create');
    expect(await screen.findByRole('textbox', { name: /Code/ })).toBeVisible();
  });

  it('show the screen of the application for an address that is none of them, and never ask the backend', () => {
    const { adapter } = open('/generic/tms/..%2Fadmin', {
      permission: false,
      routes: { notFound: <span>nothing here</span> },
    });
    expect(screen.getByText('nothing here')).toBeVisible();
    expect(adapter.schema).not.toHaveBeenCalled();
  });

  it('close the screens of the actions that the entity hides', async () => {
    const view = open(LIST + '/create', { entity: { hiddenDefaults: ['create'] } });
    expect(await screen.findByText('Access denied')).toBeVisible();
    await view.go(LIST + '/1/update');
    expect(await screen.findByRole('textbox', { name: /Code/ })).toHaveValue('SO1');
  });

  it('live below the address that the application chose', async () => {
    const view = open('/app/generic/tms/order', { routes: { basePath: '/app' } });
    fireEvent.click(await recordLink('SO2'));
    expect(view.visited).toEqual(['/app/generic/tms/order/2/detail']);
    expect(await screen.findByRole('heading', { level: 1, name: 'Order details' })).toBeVisible();
  });

  it('open a drawer over the list, which stays as it is', async () => {
    const view = open(LIST, { display: 'side-drawer' });
    fireEvent.click(await recordLink('SO1'));
    const drawer = await screen.findByRole('dialog', { name: 'Order details' });
    await waitFor(() => expect(within(drawer).getByText('SO1')).toBeVisible());
    const table = list().querySelector('table');
    expect(list().style.display).toBe('');
    const reads = view.adapter.query.mock.calls.length;
    await view.go(LIST);
    expect(screen.queryByRole('dialog', { name: 'Order details' })).toBeNull();
    expect(list().querySelector('table')).toBe(table);
    expect(view.adapter.query).toHaveBeenCalledTimes(reads);
  });

  it('show a form in place of the list, and come back to the reloaded list after saving', async () => {
    const view = open(LIST + '/1/update');
    const code = await screen.findByRole('textbox', { name: /Code/ });
    expect(screen.getByRole('heading', { level: 1, name: 'Edit Order' })).toBeVisible();
    expect(list().style.display).toBe('none');
    await waitFor(() => expect(view.adapter.query).toHaveBeenCalled());
    const table = list().querySelector('table');
    expect(table).not.toBeNull();
    view.adapter.query.mockClear();
    fireEvent.change(code, { target: { value: 'SO1b' } });
    fireEvent.blur(code);
    fireEvent.click(await button('Save'));
    await waitFor(() => expect(view.visited).toEqual([LIST]));
    expect(view.adapter.update).toHaveBeenCalledExactlyOnceWith('order', '1', { code: 'SO1b', amount: 5 });
    await waitFor(() => expect(view.adapter.query).toHaveBeenCalled());
    expect(list().style.display).toBe('');
    expect(list().querySelector('table')).toBe(table);
    expect(screen.getByRole('heading', { level: 1, name: 'Order' })).toHaveFocus();
  });

  it('start over for another record', async () => {
    const view = open(LIST + '/1/update');
    const code = await screen.findByRole('textbox', { name: /Code/ });
    fireEvent.change(code, { target: { value: 'changed' } });
    await view.go(LIST + '/2/update');
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Code/ })).toHaveValue('SO2'));
    fireEvent.click(await button('Save'));
    await waitFor(() =>
      expect(view.adapter.update).toHaveBeenCalledExactlyOnceWith('order', '2', { code: 'SO2', amount: 7 }),
    );
  });

  it('say what to add when nobody answers for the permissions', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { SdGenericProvider } = await import('../registry/generic.provider.js');
    const { SdGenericRoutes } = await import('./generic-routes.component.js');
    const { SdCoreProvider, SdNavigationProvider } = await import('../../../../core/index.js');
    const { render } = await import('@testing-library/react');
    expect(() =>
      render(
        <SdCoreProvider>
          <SdNavigationProvider url={LIST} onNavigate={() => undefined}>
            <SdGenericProvider>
              <SdGenericRoutes />
            </SdGenericProvider>
          </SdNavigationProvider>
        </SdCoreProvider>,
      ),
    ).toThrow(/SdPermissionProvider/);
    expect(ALL_CODES).toHaveLength(7);
  });
});
