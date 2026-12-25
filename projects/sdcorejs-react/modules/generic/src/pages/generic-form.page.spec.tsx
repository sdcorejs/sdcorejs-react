import '@testing-library/jest-dom/vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_CODES, button, codeOf, open, PROPERTIES, recordLink, schemaOf } from '../generic.harness.js';

const LIST = '/generic/tms/order';
const field = (name: RegExp) => screen.findByRole('textbox', { name });
const type = async (name: RegExp, value: string) => {
  const input = await field(name);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe('the form of a record', () => {
  it('leaves system fields and closed fields out of create, and out of what it saves', async () => {
    const { adapter, visited } = open(LIST + '/create', {
      schema: schemaOf({}, [
        ...PROPERTIES,
        { key: 'locked', label: 'Locked', dataType: 'string', insertable: false },
      ]),
    });
    await type(/Code/, 'SO9');
    expect(screen.queryByRole('textbox', { name: /Id|Locked/ })).toBeNull();
    fireEvent.click(await button('Save'));
    await waitFor(() => expect(visited).toEqual([LIST]));
    expect(adapter.create).toHaveBeenCalledOnce();
    const [entity, data] = adapter.create.mock.calls[0]!;
    expect(entity).toBe('order');
    expect(data).toMatchObject({ code: 'SO9' });
    expect(Object.keys(data)).not.toContain('id');
    expect(Object.keys(data)).not.toContain('locked');
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
  });

  it('leaves fields that cannot change out of update', async () => {
    const { adapter } = open(LIST + '/1/update', {
      schema: schemaOf({}, [PROPERTIES[0]!, { ...PROPERTIES[1]!, updatable: false }, PROPERTIES[2]!]),
    });
    await waitFor(() => expect(document.querySelector('.sd-generic-form input')).not.toBeNull());
    expect(screen.queryByRole('textbox', { name: /Code/ })).toBeNull();
    fireEvent.click(await button('Save'));
    await waitFor(() => expect(adapter.update).toHaveBeenCalledExactlyOnceWith('order', '1', { amount: 5 }));
  });

  it('does not save what is not valid', async () => {
    const { adapter, visited } = open(LIST + '/create');
    await field(/Code/);
    fireEvent.click(await button('Save'));
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Code/ })).toBeInvalid());
    expect(adapter.create).not.toHaveBeenCalled();
    expect(visited).toEqual([]);
  });

  it('shows why a record could not be read in place of the form, and saves nothing', async () => {
    const { adapter } = open(LIST + '/1/update', {
      prepare: ({ detail }) => detail.mockRejectedValue(new Error('no such order')),
    });
    expect(await screen.findByText('no such order')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Code/ })).toBeNull();
    const save = await button('Save');
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(adapter.update).not.toHaveBeenCalled();
  });

  it('shows every field of a record for reading, with its title as text', async () => {
    open(LIST + '/1/detail', {
      schema: schemaOf({ detail: { title: 'Order <i>${code}</i>' } }),
    });
    const heading = await screen.findByRole('heading', { level: 1, name: 'Order <i>SO1</i>' });
    expect(heading.querySelector('i')).toBeNull();
    expect(heading).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    const form = document.querySelector<HTMLElement>('.sd-generic-form')!;
    await waitFor(() => expect(form).toHaveTextContent('SO1'));
    expect(form.querySelector('input:not([readonly])')).toBeNull();
  });

  it('goes from the record to its form only when the user may change it', async () => {
    const first = open(LIST + '/1/detail');
    fireEvent.click(await button('Edit'));
    expect(first.visited).toEqual([LIST + '/1/update']);
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Order' })).toHaveFocus();
    first.unmount();
    open(LIST + '/1/detail', { codes: ALL_CODES.filter((code) => code !== codeOf('update')) });
    await screen.findByRole('heading', { level: 1, name: 'Order details' });
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('gives the record to the actions of the application, which can read it again', async () => {
    const run = vi.fn(({ reload }: { reload: () => void }) => reload());
    const { adapter } = open(LIST + '/1/detail', {
      entity: {
        detailActions: [
          { id: 'approve', label: 'Approve', run },
          { id: 'reject', label: 'Reject', visible: ({ row }) => row?.['code'] !== 'SO1', run },
        ],
      },
    });
    const approve = await button('Approve');
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
    adapter.detail.mockResolvedValue({ id: '1', code: 'SO1 approved', amount: 5 });
    adapter.query.mockClear();
    fireEvent.click(approve);
    expect(run).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ row: { id: '1', code: 'SO1', amount: 5 } }),
    );
    await waitFor(() => expect(document.querySelector('.sd-generic-form')).toHaveTextContent('SO1 approved'));
    await waitFor(() => expect(adapter.query).toHaveBeenCalled());
  });

  it('stays with what the user typed when saving fails, and can save again', async () => {
    const { adapter, visited } = open(LIST + '/1/update', {
      prepare: ({ update }) => update.mockRejectedValueOnce(new Error('someone else changed it')),
    });
    await type(/Code/, 'SO1x');
    fireEvent.click(await button('Save'));
    expect(await screen.findByText('someone else changed it')).toBeInTheDocument();
    expect(visited).toEqual([]);
    expect(await field(/Code/)).toHaveValue('SO1x');
    await act(() => new Promise((resolve) => setTimeout(resolve, 320)));
    fireEvent.click(await button('Save'));
    await waitFor(() => expect(visited).toEqual([LIST]));
    expect(adapter.update).toHaveBeenCalledTimes(2);
  });

  it('does not take the user away from another screen when the answer comes late', async () => {
    let answer!: () => void;
    const view = open(LIST + '/1/update', {
      prepare: ({ update }) =>
        update.mockImplementation(async () => {
          await new Promise<void>((resolve) => (answer = resolve));
          return {};
        }),
    });
    await field(/Code/);
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Code/ })).toHaveValue('SO1'));
    fireEvent.click(await button('Save'));
    await waitFor(() => expect(view.adapter.update).toHaveBeenCalled());
    await view.go(LIST + '/2/detail');
    view.adapter.query.mockClear();
    await act(async () => answer());
    await waitFor(() => expect(view.adapter.query).toHaveBeenCalled());
    expect(view.visited).toEqual([]);
    expect(screen.getByRole('heading', { level: 1, name: 'Order details' })).toBeInTheDocument();
  });

  it('leaves the list below a drawer alone and gives the focus back to its link', async () => {
    const { adapter } = open(LIST, { display: 'side-drawer' });
    const link = await recordLink('SO1');
    link.focus();
    fireEvent.click(link);
    const drawer = await screen.findByRole('dialog');
    expect(await within(drawer).findByText('SO1')).toBeVisible();
    expect(link).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(link).toHaveFocus());
    expect(adapter.query).toHaveBeenCalledTimes(1);
  });

  it('closes a drawer before the address changes', async () => {
    const { visited } = open(LIST + '/create', { display: 'side-drawer' });
    const drawer = await screen.findByRole('dialog', { name: 'Create Order' });
    expect(await within(drawer).findByRole('textbox', { name: /Code/ })).toBeVisible();
    fireEvent.click(await button('Cancel'));
    await waitFor(() => expect(visited).toEqual([LIST]));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('heading', { level: 1, name: 'Order' })).toBeVisible();
  });

  it('lets the entity choose how its forms open', async () => {
    const display = vi.fn(({ action }: { action: string }) =>
      action === 'create' ? ('side-drawer' as const) : ('page' as const),
    );
    const view = open(LIST + '/create', { display: 'page', entity: { display } });
    expect(await screen.findByRole('dialog', { name: 'Create Order' })).toBeInTheDocument();
    await view.go(LIST + '/1/detail');
    expect(await screen.findByRole('heading', { level: 1, name: 'Order details' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Create Order' })).toBeNull();
  });
});
