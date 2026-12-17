import { act, render } from '@testing-library/react';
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
