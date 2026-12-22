import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigProvider } from 'antd';
import { afterEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../core/index.js';
import { SdServicesProvider } from '../provider.js';
import { ValueChannel } from '../subscription.js';
import {
  SdUnsavedChangesService,
  createSdUnsavedChangesCloseGuard,
  useSdUnsavedChanges,
  type SdUnsavedChangesDecision,
  type SdUnsavedChangesHookOptions,
  type SdUnsavedChangesWatcher,
} from './index.js';

afterEach(() => void vi.restoreAllMocks());
const answers = (...decisions: (SdUnsavedChangesDecision | boolean)[]) => {
  const confirm = vi.fn(() => Promise.resolve(decisions.shift() ?? 'cancel'));
  return { confirm };
};
it('asks only when something changed', async () => {
  const adapter = answers('discard');
  const service = new SdUnsavedChangesService({ adapter });
  const source = new ValueChannel(false);
  const discard = vi.fn(() => source.next(false));
  const form = service.register({ id: 'form', isDirty: source, message: 'Order 42 is not saved', discard });
  expect(await service.confirmLeave()).toBe(true);
  expect(adapter.confirm).not.toHaveBeenCalled();
  source.next(true);
  expect([form.dirty, service.dirty.value, service.hasChanges()]).toEqual([true, true, true]);
  expect(await service.confirmLeave({ reason: 'navigation' })).toBe(true);
  expect(adapter.confirm).toHaveBeenCalledWith({
    reason: 'navigation',
    scope: undefined,
    message: 'Order 42 is not saved',
    watchers: [form],
    canSave: false,
  });
  expect(discard).toHaveBeenCalledTimes(1);
  expect(service.dirty.value).toBe(false);
});

it('stays when the user cancels, the question fails or saving fails', async () => {
  const adapter = answers('cancel', false, 'save', 'save');
  const service = new SdUnsavedChangesService({ adapter });
  const save = vi.fn((): Promise<boolean> => Promise.resolve(false));
  const last = vi.fn();
  service.register({ id: 'a', isDirty: () => true, save });
  service.register({ id: 'b', isDirty: () => true, save: last });
  expect(await service.confirmLeave()).toBe(false);
  expect(await service.confirmLeave()).toBe(false);
  expect(await service.confirmLeave()).toBe(false);
  save.mockRejectedValueOnce(new Error('Offline'));
  expect(await service.confirmLeave()).toBe(false);
  expect(last).not.toHaveBeenCalled();
  const broken = {
    confirm: () => {
      throw new Error('No dialog');
    },
  };
  expect(await service.confirmLeave({ adapter: broken })).toBe(false);
  // The failed question does not block the next one.
  expect(await service.confirmLeave({ adapter: answers('discard') })).toBe(true);
});

it('checks one scope and shares its question', async () => {
  const adapter = answers(true);
  const service = new SdUnsavedChangesService({ adapter });
  const [first, second] = [{}, {}];
  const a = service.register({ id: 'form', scope: first, isDirty: true });
  const b = service.register({ id: 'form', scope: second, isDirty: true });
  expect(a).not.toBe(b);
  const asked = [service.confirmLeave({ scope: first }), service.confirmLeave({ scope: first })];
  expect(await Promise.all(asked)).toEqual([true, true]);
  expect(adapter.confirm).toHaveBeenCalledTimes(1);
  expect([a.dirty, b.dirty]).toEqual([false, true]);
  expect(service.hasChanges(first)).toBe(false);
});

it('keeps a manual mark until the source changes', () => {
  const service = new SdUnsavedChangesService();
  const source = new ValueChannel(true);
  const form = service.register({ id: 'form', isDirty: source });
  form.markPristine();
  expect(service.dirty.value).toBe(false);
  source.next(false);
  source.next(true);
  expect(service.dirty.value).toBe(true);
  form.markPristine();
  form.markDirty();
  expect(form.dirty).toBe(true);
});

it('returns the first registration of an id and cleans up the other', () => {
  const service = new SdUnsavedChangesService();
  const [first, second] = [vi.fn(), vi.fn()];
  const form = service.register({ id: 'form', isDirty: true, cleanup: first });
  expect(service.register({ id: 'form', isDirty: false, cleanup: second })).toBe(form);
  expect(second).toHaveBeenCalledTimes(1);
  const list = vi.fn();
  service.registrations.subscribe(list);
  form.destroy();
  form.destroy();
  expect(first).toHaveBeenCalledTimes(1);
  expect([form.destroyed, form.dirty]).toEqual([true, false]);
  expect(list).toHaveBeenLastCalledWith([]);
});

it('guards the page only while there can be changes', () => {
  const page = new EventTarget() as unknown as Window;
  const add = vi.spyOn(page, 'addEventListener');
  /** False when the browser asks before it leaves. */
  function leaves() {
    const event = new Event('beforeunload', { cancelable: true });
    page.dispatchEvent(event);
    return !event.defaultPrevented;
  }
  const service = new SdUnsavedChangesService({ window: page });
  const source = new ValueChannel(false);
  service.register({ id: 'form', isDirty: source });
  expect(add).not.toHaveBeenCalled();
  expect(leaves()).toBe(true);
  source.next(true);
  expect(leaves()).toBe(false);
  source.next(false);
  expect(leaves()).toBe(true);
  let changed = false;
  service.register({ id: 'canvas', isDirty: () => changed });
  expect(leaves()).toBe(true);
  changed = true;
  expect(leaves()).toBe(false);
  service.destroy();
  expect(leaves()).toBe(true);
  expect(() => service.register({ id: 'late', isDirty: true })).toThrow(/destroyed/);
});

it('asks with the browser by default', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const service = new SdUnsavedChangesService();
  service.register({ id: 'form', isDirty: true });
  const guard = createSdUnsavedChangesCloseGuard(service);
  expect(await guard()).toBe(false);
  expect(await guard()).toBe(true);
  expect(confirm).toHaveBeenCalledTimes(2);
  // The buttons of the browser do not say what they do.
  expect(confirm).toHaveBeenCalledWith('Bạn có thay đổi chưa lưu.\n\nBỏ thay đổi?');
  const server = new SdUnsavedChangesService({}, null);
  server.register({ id: 'form', isDirty: true });
  expect(await server.confirmLeave()).toBe(false);
});

it('follows a component and reads its latest callbacks', async () => {
  const adapter = answers('save');
  const configuration = { unsavedChanges: { adapter } };
  let service!: SdUnsavedChangesService;
  function Form(props: SdUnsavedChangesHookOptions) {
    service = useSdUnsavedChanges(props);
    return null;
  }
  const [stale, current] = [vi.fn(), vi.fn()];
  const view = (form: SdUnsavedChangesHookOptions | null) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdServicesProvider configuration={configuration}>{form && <Form {...form} />}</SdServicesProvider>
    </SdCoreProvider>
  );
  const { rerender } = render(view({ id: 'form', isDirty: false, save: stale }));
  expect(service.hasChanges()).toBe(false);
  rerender(view({ id: 'form', isDirty: true, save: current }));
  expect(service.dirty.value).toBe(true);
  let left = false;
  await act(async () => {
    left = await service.confirmLeave();
  });
  expect(left).toBe(true);
  expect(adapter.confirm).toHaveBeenCalledWith(
    expect.objectContaining({ message: expect.stringMatching(/unsaved/i) as string }),
  );
  expect(current).toHaveBeenCalledTimes(1);
  expect(stale).not.toHaveBeenCalled();
  rerender(view(null));
  expect(service.registrations.value).toEqual([]);
});

/** A watcher with its own source. The actions clear it unless they are replaced. */
function part(id: string, options: Partial<SdUnsavedChangesWatcher> = {}, dirty = true) {
  const source = new ValueChannel(dirty);
  const save = vi.fn(() => source.next(false));
  const discard = vi.fn(() => source.next(false));
  return { source, save, discard, watcher: { id, isDirty: source, save, discard, ...options } };
}

it('offers saving only when every changed part can save, and checks the answer again', async () => {
  const adapter = answers('cancel', 'save', 'save', 'save');
  const service = new SdUnsavedChangesService({ adapter });
  const [a, b] = [part('a'), part('b', { save: undefined })];
  service.register(a.watcher);
  const other = service.register(b.watcher);
  await service.confirmLeave();
  expect(adapter.confirm).toHaveBeenLastCalledWith(expect.objectContaining({ canSave: false }));
  // An adapter can still answer with save. Nothing is lost.
  expect(await service.confirmLeave()).toBe(false);
  expect([a.save, b.discard].map((run) => run.mock.calls.length)).toEqual([0, 0]);
  other.destroy();
  let canSave = true;
  const c = part('c');
  service.register({
    ...c.watcher,
    get canSave() {
      return canSave;
    },
  });
  a.save.mockImplementation(() => {
    a.source.next(false);
    canSave = false;
  });
  expect(await service.confirmLeave()).toBe(false);
  expect(adapter.confirm).toHaveBeenLastCalledWith(expect.objectContaining({ canSave: true }));
  expect([a.save, c.save].map((run) => run.mock.calls.length)).toEqual([1, 0]);
  expect(service.hasChanges()).toBe(true);
});

it('asks once more about a part that changed while the question was open', async () => {
  const [a, b, c] = [part('a'), part('b', {}, false), part('c', {}, false)];
  const asked: string[][] = [];
  const during = [() => b.source.next(true), () => c.source.next(true)];
  const service = new SdUnsavedChangesService({
    adapter: {
      confirm({ watchers }) {
        asked.push(watchers.map(({ id }) => id));
        during.shift()?.();
        return 'discard';
      },
    },
  });
  for (const { watcher } of [a, b, c]) service.register(watcher);
  // The third part changed during the second question. Nobody asked about it, so the user stays.
  expect(await service.confirmLeave()).toBe(false);
  expect(asked).toEqual([['a'], ['b']]);
  expect(c.discard).not.toHaveBeenCalled();
  expect(await service.confirmLeave()).toBe(true);
  expect(asked).toHaveLength(3);
});

it('runs a callback once when it leaves its source dirty', async () => {
  const adapter = answers('discard');
  const service = new SdUnsavedChangesService({ adapter });
  const discard = vi.fn();
  service.register({ id: 'form', isDirty: true, discard });
  expect(await service.confirmLeave()).toBe(true);
  expect(discard).toHaveBeenCalledTimes(1);
  expect(adapter.confirm).toHaveBeenCalledTimes(1);
});

it('stays while a save is still running', async () => {
  let finish!: (saved: boolean) => void;
  const service = new SdUnsavedChangesService({ adapter: answers('save') });
  const form = part('form');
  service.register({
    ...form.watcher,
    save: () => {
      form.source.next(false);
      return new Promise<boolean>((resolve) => (finish = resolve));
    },
  });
  const first = service.confirmLeave();
  await waitFor(() => expect(form.source.value).toBe(false));
  expect(await service.confirmLeave()).toBe(false);
  finish(true);
  expect(await first).toBe(true);
});

it('asks one question when the adapter asks again before it returns', async () => {
  const form = part('form');
  const nested: Promise<boolean>[] = [];
  const confirm = vi.fn(() => {
    if (confirm.mock.calls.length < 3) nested.push(service.confirmLeave());
    return 'discard' as const;
  });
  const service = new SdUnsavedChangesService({ adapter: { confirm } });
  service.register(form.watcher);
  expect(await service.confirmLeave()).toBe(true);
  expect(await Promise.all(nested)).toEqual([true]);
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(form.discard).toHaveBeenCalledTimes(1);
});

it('protects the page when a watcher fails to say whether it changed', async () => {
  const page = new EventTarget() as unknown as Window;
  const adapter = answers('discard');
  const service = new SdUnsavedChangesService({ window: page, adapter, message: 'Unsaved' });
  service.register({
    id: 'broken',
    message: 'Broken',
    isDirty: () => {
      throw new Error('Not ready');
    },
  });
  const named = part('named', { message: 'Order 42 is not saved' });
  service.register(named.watcher);
  expect([service.dirty.value, service.hasChanges()]).toEqual([true, true]);
  const event = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
  const text = vi.fn();
  Object.defineProperty(event, 'returnValue', { set: text });
  page.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(text).toHaveBeenCalledWith('Order 42 is not saved');
  expect(await service.confirmLeave()).toBe(false);
  expect(adapter.confirm).not.toHaveBeenCalled();
});

it('asks with the confirm dialog of the provider', async () => {
  const user = userEvent.setup();
  let service!: SdUnsavedChangesService;
  function Form(props: SdUnsavedChangesHookOptions) {
    service = useSdUnsavedChanges(props);
    return null;
  }
  const [save, discard] = [vi.fn(), vi.fn()];
  const view = (form: Partial<SdUnsavedChangesHookOptions>) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <ConfigProvider theme={{ token: { motion: false } }}>
        <SdServicesProvider>
          <Form id="form" isDirty discard={discard} {...form} />
        </SdServicesProvider>
      </ConfigProvider>
    </SdCoreProvider>
  );
  const { rerender } = render(view({ save }));
  async function answer(name: string | null) {
    let leave!: Promise<boolean>;
    act(() => void (leave = service.confirmLeave({ reason: 'navigation' })));
    const dialog = await screen.findByRole('dialog', undefined, { timeout: 20_000 });
    expect(dialog).toHaveAccessibleName('Leave without saving?');
    const buttons = within(dialog).getAllByRole('button');
    await waitFor(() => expect(buttons[0]).toHaveFocus());
    // A blocked Back button also reports a move in the history.
    act(() => void window.dispatchEvent(new PopStateEvent('popstate')));
    if (name) await user.click(within(dialog).getByRole('button', { name }));
    else await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    return { leave: await leave, buttons: buttons.map(({ textContent }) => textContent) };
  }
  const three = ['Stay', 'Discard changes', 'Save and leave'];
  expect(await answer(null)).toEqual({ leave: false, buttons: three });
  expect(await answer('Stay')).toEqual({ leave: false, buttons: three });
  expect([save, discard].map((run) => run.mock.calls.length)).toEqual([0, 0]);
  expect((await answer('Save and leave')).leave).toBe(true);
  expect(save).toHaveBeenCalledTimes(1);
  // Invalid fields cannot be saved.
  rerender(view({ save, canSave: false }));
  expect(await answer('Discard changes')).toEqual({ leave: true, buttons: three.slice(0, 2) });
  expect(discard).toHaveBeenCalledTimes(1);
}, 60_000);
