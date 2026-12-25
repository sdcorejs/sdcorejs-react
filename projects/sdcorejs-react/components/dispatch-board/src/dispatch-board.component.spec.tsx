import '@testing-library/jest-dom/vitest';
import { StrictMode, createRef } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/index.js';
// The dialog is loaded with the first question.
import '../../../services/confirm/confirm-dialog.js';
import { deferred, press, release } from '../../calendar/src/calendar.testing.js';
import { NOW, fakeLayout, row, spot, track } from '../../scheduler/src/scheduler.testing.js';
import {
  SdDispatchBoard,
  type SdDispatchBoardHandle,
  type SdDispatchBoardProps,
  type SdDispatchOption,
  type SdDispatchQueueLoadArgs,
  type SdDispatchQueueLoadResult,
} from '../index.js';
import {
  orders,
  tonnes,
  trips,
  trucks,
  type Cargo,
  type Job,
  type Trip,
  type Truck,
} from './dispatch-board.testing.js';

type Props = Partial<SdDispatchBoardProps<Cargo, Cargo, Truck>>;
type Option = SdDispatchOption<Cargo, Cargo, Truck>;

const flush = () => act(async () => void vi.advanceTimersByTime(0));
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

const plain = (more: Omit<Partial<Option>, 'dataSource'> = {}) => ({
  dataSource: { onLoad: vi.fn((): readonly Trip[] => trips()) },
  onAssign: vi.fn<Option['onAssign']>(() => true),
  ...more,
});

async function show(props: Props = {}, width = 1122, strict = false) {
  const layout = fakeLayout(width);
  const ref = createRef<SdDispatchBoardHandle>();
  const spies = {
    ...{ onSelect: vi.fn(), onPlacementChange: vi.fn(), onAssigned: vi.fn(), onAssignError: vi.fn() },
    ...{ onUnassigned: vi.fn(), onLoadError: vi.fn() },
  };
  const option = plain();
  const given = { option, resources: trucks(), queue: orders(), ...spies, ...props };
  const element = (more: Props) => (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdCoreProvider configuration={{ language: 'en', timeZone: 'Asia/Ho_Chi_Minh' }}>
        <SdServicesProvider>
          <button>Outside</button>
          <SdDispatchBoard ref={ref} autoId="day" {...given} {...more} />
        </SdServicesProvider>
      </SdCoreProvider>
    </ConfigProvider>
  );
  const wrap = (more: Props) => (strict ? <StrictMode>{element(more)}</StrictMode> : element(more));
  const view = render(wrap({}));
  await flush();
  return {
    ...{ ...view, ...layout, ...spies, option },
    ref: ref.current!,
    async update(more: Props) {
      view.rerender(wrap(more));
      await flush();
    },
  };
}

const board = () => screen.getByRole('region', { name: 'Dispatch board' });
const cards = () => within(board()).queryAllByRole('article');
const names = () => cards().map((card) => card.getAttribute('aria-label'));
const card = (name: string) => screen.getByRole('article', { name });
const job = (name: string) => within(card(name)).getAllByRole('button')[0]!;
const status = () => board().querySelector('.sd-dispatch-board__status')!.textContent.trim();
const count = () => board().querySelector('.sd-dispatch-board__queue-head .sd-badge')!.textContent;
const cell = (id: string) => document.querySelector<HTMLElement>(`[data-dispatch-resource="${id}"]`)!;
const block = (id: string) => document.querySelector<HTMLElement>(`[data-event-id="${id}"]`);
const banner = () => [...board().querySelectorAll('.sd-inform')].map((inform) => inform.textContent);
const search = () => screen.getByRole('textbox', { name: 'Search jobs' });
const pick = async (name: string) => {
  fireEvent.click(job(name));
  await flush();
};
/** A click on an hour of a row. */
const drop = async (resourceId: string, hour: number) => {
  press(track(resourceId), spot(resourceId, hour));
  release(spot(resourceId, hour));
  await flush();
};
const key = async (target: Element, name: string, more: object = {}) => {
  const passed = fireEvent.keyDown(target, { key: name, ...more });
  await flush();
  return passed;
};

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

describe('SdDispatchBoard on screen', () => {
  it('shows the jobs that wait beside the scheduler', async () => {
    await show({ option: plain({ capacity: tonnes }) });
    expect(screen.getByRole('list', { name: 'Unassigned' })).toBeVisible();
    expect(names()).toEqual(['Order 101', 'Order 102', 'Order 103', 'Order 104']);
    expect(count()).toBe('4');
    expect(job('Order 101')).toHaveAccessibleName('Order 101 Urgent Cold North · 1.2 t');
    expect(job('Order 103')).toHaveAccessibleName('Order 103 Locked West · 0.6 t');
    expect(job('Order 103')).toHaveAttribute('aria-disabled', 'true');
    expect(board()).toHaveAttribute('data-autoid', 'components-dispatch-board-day');
    expect(card('Order 101')).toHaveAttribute('data-autoid', 'components-dispatch-board-day-job-job%2F1');
    expect(block('trip-1')).toBeInTheDocument();
    expect(within(board()).getAllByRole('button', { name: /^(Day|Week|Month)$/ })).toHaveLength(2);
  });

  it('says how much each resource has to do', async () => {
    const { update } = await show({ option: plain({ capacity: tonnes }) });
    expect(cell('a')).toHaveTextContent('Truck A 2.5 t 1.8/2.5 t');
    expect(cell('b')).toHaveTextContent('Truck B 1 t 0/1 t · Free all day');
    await update({ hideCapacity: true });
    expect(cell('a')).toHaveTextContent(/^Truck A 2.5 t$/);
  });

  it('has no bar where the application cannot say it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const capacity = vi.fn<NonNullable<Option['capacity']>>(({ id }) => {
      if (id === 'a') throw new Error('unknown');
      return id === 'b' ? null : { used: 0, max: 0 };
    });
    await show({ option: plain({ capacity }) });
    expect(document.querySelector('.sd-dispatch-board__capacity')).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('option.capacity failed for "a"'),
      expect.any(Error),
    );
  });

  it('draws what the application draws', async () => {
    await show({
      option: plain({ capacity: tonnes }),
      renderJob: ({ job, placing, compact }) => `${job.data!.weight} ${placing} ${compact}`,
      renderResource: ({ resource }) => <b>{resource.id.toUpperCase()}</b>,
      renderEvent: ({ event }) => <i>{event.data!.weight}</i>,
    });
    await pick('Order 102');
    expect(job('Order 102')).toHaveTextContent('0.4 true false');
    expect(job('Order 103')).toHaveTextContent('0.6 false falseLocked');
    expect(cell('a')).toHaveTextContent('A 1.8/2.5 t');
    expect(block('trip-1')).toHaveTextContent('1');
  });

  it('goes through the jobs with the arrow keys, as one stop of Tab', async () => {
    await show();
    const stops = () => cards().map((item) => within(item).getAllByRole('button')[0]!.tabIndex);
    expect(stops()).toEqual([0, -1, -1, -1]);
    act(() => job('Order 101').focus());
    await key(job('Order 101'), 'ArrowDown');
    expect(job('Order 102')).toHaveFocus();
    expect(stops()).toEqual([-1, 0, -1, -1]);
    await key(job('Order 102'), 'End');
    await key(job('Order 104'), 'ArrowDown');
    expect(job('Order 104')).toHaveFocus();
    await key(job('Order 104'), 'Home');
    await key(job('Order 101'), 'ArrowUp');
    expect(job('Order 101')).toHaveFocus();
    expect(await key(job('Order 101'), 'ArrowDown', { altKey: true })).toBe(true);
  });

  it('folds the queue away where there is no room beside the scheduler', async () => {
    const { resize } = await show({}, 800);
    const toggle = screen.getByRole('button', { name: 'Queue (4)' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(names()).toEqual([]);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await pick('Order 102');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(status()).toMatch(/^Placing Order 102|Order 102/);
    await key(track('a'), 'Escape');
    expect(toggle).toHaveFocus();
    resize(1000);
    expect(screen.queryByRole('button', { name: 'Queue (4)' })).toBeNull();
    expect(names()).toHaveLength(4);
  });
});

describe('placing a job', () => {
  it('gives it to the resource and the hour that were clicked', async () => {
    const answer = deferred<boolean>();
    const option = plain({ onAssign: vi.fn(() => answer.promise) });
    const { onSelect, onPlacementChange, onAssigned } = await show({ option });
    await drop('b', 10);
    expect(option.onAssign).not.toHaveBeenCalled();
    act(() => job('Order 101').focus());
    await pick('Order 101');
    const [first] = orders();
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({ kind: 'job', item: first });
    expect(onPlacementChange).toHaveBeenCalledExactlyOnceWith(first);
    expect(job('Order 101')).toHaveAttribute('aria-pressed', 'true');
    expect(banner()).toHaveLength(1);
    await drop('b', 10);
    const slot = { resourceId: 'b', start: '2026/11/09 10:00:00', end: '2026/11/09 11:30:00', allDay: false };
    expect(option.onAssign).toHaveBeenCalledExactlyOnceWith(first, slot, expect.any(AbortSignal));
    expect(status()).toBe('Assigning Order 101 to Truck B…');
    expect(banner()).toEqual(['Assigning Order 101 to Truck B…']);
    expect(cell('b')).toHaveAttribute('data-pending', 'true');
    // One at a time.
    await pick('Order 102');
    await drop('c', 12);
    expect(option.onAssign).toHaveBeenCalledTimes(1);
    answer.resolve(true);
    await flush();
    expect(names()).toEqual(['Order 102', 'Order 103', 'Order 104']);
    expect(onAssigned).toHaveBeenCalledExactlyOnceWith({
      ...{ job: first, resourceId: 'b', start: slot.start, end: slot.end },
    });
    expect(onPlacementChange).toHaveBeenLastCalledWith(null);
    expect(status()).toBe('Assigned Order 101 to Truck B, 10:00–11:30');
    expect(banner()).toEqual([]);
    expect(job('Order 102')).toHaveFocus();
    expect(option.dataSource.onLoad).toHaveBeenCalledTimes(2);
  });

  it('puts the block that comes back on the scheduler, and counts it', async () => {
    const trip: Trip = {
      ...{ id: 'trip-3', title: 'Order 102', resourceId: 'b', data: { weight: 0.95 } },
      ...{ start: '2026/11/09 10:00:00', end: '2026/11/09 11:00:00' },
    };
    const option = plain({ capacity: tonnes, onAssign: () => trip });
    await show({ option });
    await pick('Order 102');
    await drop('b', 10);
    expect(block('trip-3')).toBeInTheDocument();
    expect(cell('b')).toHaveTextContent('0.95/1 t · Near capacity');
    expect(option.dataSource.onLoad).toHaveBeenCalledTimes(1);
  });

  it('shows who does not accept it', async () => {
    const option = plain({
      capacity: tonnes,
      assignable: ({ data }, resource) =>
        resource.id === 'c' ? false : data!.weight <= resource.data!.payload || 'too heavy',
    });
    await show({ option });
    expect(row('b').querySelector('[data-refused]')).toBeNull();
    await pick('Order 101');
    expect(cell('a')).toHaveTextContent('1.8/2.5 t');
    expect(cell('b')).toHaveTextContent('Truck B 1 t Not accepted: too heavy');
    expect(cell('c')).toHaveTextContent(/^Truck C 5 t$/);
    expect(cell('c')).toHaveAttribute('data-refused');
    await drop('b', 10);
    await drop('c', 10);
    expect(option.onAssign).not.toHaveBeenCalled();
    await drop('a', 10);
    expect(option.onAssign).toHaveBeenCalledTimes(1);
  });

  it('refuses everywhere while the question fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const option = plain({
      assignable: () => {
        throw new Error('no data');
      },
    });
    const { ref } = await show({ option });
    await pick('Order 101');
    expect(document.querySelectorAll('[data-refused]')).toHaveLength(3);
    const slot = { resourceId: 'a', start: '2026/11/09', end: '2026/11/09', allDay: true };
    await expect(ref.assign('job-2', slot)).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('option.assignable failed'), expect.any(Error));
  });

  it('stops with a second click, with Escape, and when the job is gone', async () => {
    const { onPlacementChange, update } = await show();
    await pick('Order 101');
    await pick('Order 101');
    expect(status()).toBe('Stopped placing Order 101');
    await pick('Order 102');
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    expect(await key(track('a'), 'Escape')).toBe(false);
    document.removeEventListener('keydown', outside);
    expect(outside).not.toHaveBeenCalled();
    expect(job('Order 102')).toHaveFocus();
    // The next one is for the dialog around the board.
    expect(await key(job('Order 102'), 'Escape')).toBe(true);
    await pick('Order 104');
    act(() => (document.activeElement as HTMLElement).blur());
    expect(await key(document.body, 'Escape')).toBe(false);
    expect(status()).toBe('Stopped placing Order 104');
    await pick('Order 104');
    await update({ queue: orders().slice(0, 2) });
    expect(onPlacementChange).toHaveBeenLastCalledWith(null);
    expect(banner()).toEqual([]);
  });

  it('says that it failed, and tries again', async () => {
    const error = new Error('offline');
    const onAssign = vi.fn<Option['onAssign']>();
    onAssign.mockRejectedValueOnce(error).mockReturnValueOnce(false).mockReturnValueOnce(true);
    const option = plain({ onAssign });
    const { onAssignError, onAssigned } = await show({ option });
    await pick('Order 102');
    await drop('a', 10);
    const text = 'Could not assign Order 102. The job went back to the queue.';
    expect(status()).toBe(text);
    const slot = { resourceId: 'a', start: '2026/11/09 10:00:00', end: '2026/11/09 11:00:00', allDay: false };
    expect(onAssignError).toHaveBeenLastCalledWith({ job: orders()[1], slot, reason: 'error', error });
    expect(names()).toHaveLength(4);
    const retry = () => screen.getByRole('button', { name: 'Try again' });
    fireEvent.click(retry());
    await flush();
    expect(onAssignError).toHaveBeenLastCalledWith({ job: orders()[1], slot, reason: 'rejected' });
    fireEvent.click(retry());
    await flush();
    expect(onAssign.mock.calls.map(([, at]) => at)).toEqual([slot, slot, slot]);
    expect(onAssigned).toHaveBeenCalledTimes(1);
    expect(names()).toHaveLength(3);
    expect(banner()).toEqual([]);
    expect(option.dataSource.onLoad).toHaveBeenCalledTimes(2);
  });

  it('says nothing when the application cancels', async () => {
    const { onAssigned, onAssignError } = await show({ option: plain({ onAssign: () => 'cancel' }) });
    await pick('Order 102');
    await drop('a', 10);
    expect(status()).toBe('');
    expect(names()).toHaveLength(4);
    expect(onAssigned).not.toHaveBeenCalled();
    expect(onAssignError).not.toHaveBeenCalled();
    expect(job('Order 102')).toHaveAttribute('aria-pressed', 'true');
  });

  it('drops the answer after another option or other resources', async () => {
    const answers = [deferred<boolean>(), deferred<boolean>()];
    const signals: AbortSignal[] = [];
    const onAssign: Option['onAssign'] = (_job, _slot, signal) => answers[signals.push(signal) - 1]!.promise;
    const option = plain({ onAssign });
    const { onAssigned, update } = await show({ option });
    await pick('Order 102');
    await drop('a', 10);
    await update({ resources: trucks() });
    expect(signals[0]!.aborted).toBe(false);
    await update({ resources: trucks().slice(0, 2) });
    expect(signals[0]!.aborted).toBe(true);
    expect(board()).not.toHaveAttribute('data-busy');
    await drop('a', 10);
    await update({ option: plain({ onAssign }) });
    expect(signals[1]!.aborted).toBe(true);
    answers.forEach(({ resolve }) => resolve(true));
    await flush();
    expect(onAssigned).not.toHaveBeenCalled();
    expect(names()).toHaveLength(4);
  });

  it('does nothing while it is locked', async () => {
    const { update, onSelect, ref } = await show({ readonly: true });
    await pick('Order 101');
    expect(onSelect).not.toHaveBeenCalled();
    expect(job('Order 101')).toBeEnabled();
    await update({ readonly: false });
    await pick('Order 103');
    expect(onSelect).not.toHaveBeenCalled();
    await pick('Order 101');
    await update({ disabled: true });
    expect(banner()).toEqual([]);
    expect(job('Order 101')).toBeDisabled();
    expect(search()).toBeDisabled();
    expect(ref.place('job-2')).toBe(false);
  });

  it('is done by the application too', async () => {
    const { ref, onAssigned, onPlacementChange } = await show();
    let changed = false;
    act(() => void (changed = ref.place('job-2')));
    expect(changed).toBe(true);
    expect(onPlacementChange).toHaveBeenLastCalledWith(orders()[1]);
    act(() => void (changed = ref.place(null)));
    expect(changed).toBe(true);
    expect([ref.place(null), ref.place('job-3'), ref.place('nobody')]).toEqual([false, false, false]);
    const slot = { resourceId: 'c', start: '2026/11/09', end: '2026/11/10', allDay: true };
    let accepted: Promise<boolean>;
    act(() => void (accepted = ref.assign('job-2', slot)));
    await flush();
    await expect(accepted!).resolves.toBe(true);
    expect(onAssigned).toHaveBeenCalledTimes(1);
    expect(status()).toBe('Assigned Order 102 to Truck C, Nov 9–Nov 10');
    await expect(ref.assign('job-2', slot)).resolves.toBe(false);
    await expect(ref.assign('job-4', { ...slot, resourceId: 'x' })).resolves.toBe(false);
  });
});

describe('the menu with suggestions', () => {
  const suggestions = [
    { resourceId: 'a', start: '2026/11/09 10:00:00', end: '2026/11/09 11:00:00', note: '3 km' },
    { resourceId: 'b', start: '2026/11/09', end: '2026/11/09' },
    { resourceId: 'gone', start: '2026/11/09', end: '2026/11/09' },
  ];
  const assignable: Option['assignable'] = (_job, { id }) => id !== 'b' || 'no driver';
  const items = () => within(screen.getByRole('menu')).getAllByRole('menuitem');
  const texts = () => items().map((item) => item.textContent);

  it('opens with the menu key, and gives the job to the choice', async () => {
    const answer = deferred<typeof suggestions>();
    const suggest = vi.fn(() => answer.promise);
    const option = plain({ suggest, assignable, capacity: tonnes });
    await show({ option });
    act(() => job('Order 102').focus());
    await key(job('Order 102'), 'F10', { shiftKey: true });
    expect(suggest).toHaveBeenCalledExactlyOnceWith(orders()[1], expect.any(AbortSignal));
    expect(texts()).toEqual(['Finding suggestions…']);
    expect(screen.getByRole('menu', { name: 'Assign to…' })).toHaveFocus();
    answer.resolve(suggestions);
    await flush();
    expect(texts()).toEqual([
      'Truck A · 1.8/2.5 t · 10:00–11:00 · 3 km',
      'Truck B · 0/1 t (Free all day) · Nov 9 · Not accepted: no driver',
    ]);
    expect(items()[0]).toHaveFocus();
    expect(items()[1]).toBeDisabled();
    fireEvent.click(items()[0]!);
    await flush();
    const { resourceId, start, end } = suggestions[0]!;
    const slot = { resourceId, start, end, allDay: false };
    expect(option.onAssign).toHaveBeenCalledExactlyOnceWith(orders()[1], slot, expect.any(AbortSignal));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(names()).toEqual(['Order 101', 'Order 103', 'Order 104']);
    expect(job('Order 103')).toHaveFocus();
  });

  it('gives the focus back to the card, and stops the question', async () => {
    const signals: AbortSignal[] = [];
    const suggest: Option['suggest'] = (_job, signal) => (signals.push(signal), new Promise(() => {}));
    await show({ option: plain({ suggest }) });
    const button = within(card('Order 102')).getByRole('button', { name: 'Assign to…' });
    expect(button).toHaveAccessibleDescription('Order 102');
    expect(button).toHaveAttribute('tabindex', '-1');
    fireEvent.click(button);
    await flush();
    await key(screen.getByRole('menu'), 'Escape');
    expect(signals[0]!.aborted).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(job('Order 102')).toHaveFocus();
    fireEvent.contextMenu(job('Order 104'));
    await flush();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    const outside = screen.getByRole('button', { name: 'Outside' });
    act(() => outside.focus());
    fireEvent.pointerDown(outside);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(outside).toHaveFocus();
    expect(within(card('Order 103')).getByRole('button', { name: 'Assign to…' })).toBeDisabled();
  });

  it('says that there are none, or that it failed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const suggest = vi.fn<NonNullable<Option['suggest']>>();
    suggest.mockReturnValueOnce([]).mockRejectedValueOnce(new Error('offline'));
    await show({ option: plain({ suggest }) });
    for (const text of ['No suggestions', 'Could not load suggestions']) {
      fireEvent.contextMenu(job('Order 102'));
      await flush();
      expect(texts()).toEqual([text]);
      await key(screen.getByRole('menu'), 'Escape');
    }
  });

  it('is not there without suggestions', async () => {
    await show();
    expect(within(card('Order 101')).getAllByRole('button')).toHaveLength(1);
    expect(fireEvent.contextMenu(job('Order 101'))).toBe(true);
    expect(job('Order 101')).not.toHaveAttribute('aria-keyshortcuts');
  });
});

describe('returning a block', () => {
  const question = async () => {
    await act(() => vi.dynamicImportSettled());
    await wait(100);
    return screen.getByRole('dialog');
  };
  const confirm = async (name: string) => {
    fireEvent.click(within(await question()).getByRole('button', { name }));
    await wait(1);
  };

  it('asks first, and puts the job on top', async () => {
    const back: Job = { id: 'job-90', title: 'Order 90', data: { weight: 1 } };
    const onUnassign = vi.fn<NonNullable<Option['onUnassign']>>(() => back);
    const option = plain({ onUnassign, capacity: tonnes });
    const { onUnassigned } = await show({ option });
    option.dataSource.onLoad.mockReturnValue(trips().slice(1));
    const target = block('trip-1')!;
    expect(await key(target, 'Delete')).toBe(false);
    expect(await question()).toHaveTextContent('Return Order 90 to the queue?');
    await confirm('Return to queue');
    expect(onUnassign).toHaveBeenCalledExactlyOnceWith(trips()[0], expect.any(AbortSignal));
    expect(names()).toEqual(['Order 90', 'Order 101', 'Order 102', 'Order 103', 'Order 104']);
    expect(block('trip-1')).toBeNull();
    expect(cell('a')).toHaveTextContent('0.8/2.5 t');
    expect(status()).toBe('Returned Order 90 to the queue');
    expect(onUnassigned).toHaveBeenCalledExactlyOnceWith({ event: trips()[0], job: back });
  });

  it('keeps the block when the answer is no', async () => {
    const onUnassign = vi.fn<NonNullable<Option['onUnassign']>>(() => false);
    const { ref, onUnassigned } = await show({ option: plain({ onUnassign }) });
    let accepted: Promise<boolean>;
    act(() => void (accepted = ref.unassign('trip-2')));
    await flush();
    await confirm('Cancel');
    await expect(accepted!).resolves.toBe(false);
    expect(onUnassign).not.toHaveBeenCalled();
    act(() => void (accepted = ref.unassign('trip-2')));
    await flush();
    await confirm('Return to queue');
    await expect(accepted!).resolves.toBe(false);
    expect(status()).toBe('Could not return Order 91 to the queue.');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(onUnassigned).not.toHaveBeenCalled();
    await expect(ref.unassign('nobody')).resolves.toBe(false);
  });

  it('is not offered without a handler', async () => {
    await show();
    expect(await key(block('trip-1')!, 'Delete')).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the queue', () => {
  it('finds jobs, and follows the application', async () => {
    const onKeywordChange = vi.fn();
    const { update } = await show({ onKeywordChange });
    fireEvent.change(search(), { target: { value: 'south' } });
    expect(onKeywordChange).toHaveBeenLastCalledWith('south');
    expect(names()).toEqual(['Order 102']);
    expect(count()).toBe('1/4');
    fireEvent.change(search(), { target: { value: 'nothing' } });
    expect(screen.getByText('No matching jobs')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(names()).toHaveLength(4);
    await update({ queue: [] });
    expect(screen.getByText('Everything is assigned')).toBeVisible();
    await update({ queue: [{ id: '', title: 'x' }, ...orders().slice(2)], keyword: '104' });
    expect(names()).toEqual(['Order 104']);
  });

  it('keeps its changes until the application gives other jobs', async () => {
    const { ref, update } = await show();
    const slot = { resourceId: 'c', start: '2026/11/09', end: '2026/11/09', allDay: true };
    act(() => void ref.assign('job-2', slot));
    await flush();
    await update({ queue: orders() });
    expect(names()).toEqual(['Order 101', 'Order 103', 'Order 104']);
    await update({ queue: orders().slice(1) });
    expect(names()).toEqual(['Order 102', 'Order 103', 'Order 104']);
  });

  it('comes in pages from a data source', async () => {
    const pages: Record<string, SdDispatchQueueLoadResult<Cargo>> = {
      first: { items: orders().slice(0, 2), nextCursor: 'two', total: 3 },
      two: { items: [orders()[3]!], nextCursor: null },
    };
    const onLoad = vi.fn(({ cursor }: SdDispatchQueueLoadArgs) => pages[cursor ?? 'first']!);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const option = plain({ queue: { pageSize: 2, onLoad } });
    const { ref } = await show({ option, queue: orders() });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('`queue` is left out'));
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(count()).toBe('3');
    fireEvent.click(screen.getByRole('button', { name: 'Show 1 more' }));
    await flush();
    expect(names()).toEqual(['Order 101', 'Order 102', 'Order 104']);
    expect(screen.queryByRole('button', { name: /^Show/ })).toBeNull();
    fireEvent.change(search(), { target: { value: 'no' } });
    await wait(200);
    fireEvent.change(search(), { target: { value: 'nor' } });
    await wait(299);
    expect(onLoad).toHaveBeenCalledTimes(2);
    await wait(1);
    expect(onLoad.mock.lastCall![0]).toMatchObject({ cursor: null, pageSize: 2, keyword: 'nor' });
    act(() => ref.reload());
    await flush();
    expect(onLoad).toHaveBeenCalledTimes(4);
    expect(option.dataSource.onLoad).toHaveBeenCalledTimes(2);
  });

  it('counts along with what was placed', async () => {
    const onLoad = () => ({ items: orders().slice(0, 2), nextCursor: 'two' });
    await show({ option: plain({ queue: { onLoad } }), queue: undefined });
    expect(count()).toBe('2+');
    await pick('Order 101');
    await drop('c', 9);
    expect(count()).toBe('1+');
    expect(names()).toEqual(['Order 102']);
  });

  it('says that a page did not come, and asks again', async () => {
    const onLoad = vi.fn<(args: SdDispatchQueueLoadArgs) => Promise<SdDispatchQueueLoadResult<Cargo>>>();
    const error = new Error('offline');
    onLoad
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({ items: orders().slice(0, 2), nextCursor: 'x' });
    onLoad.mockRejectedValueOnce(error).mockResolvedValueOnce({ items: [orders()[2]!], nextCursor: null });
    const { onLoadError } = await show({ option: plain({ queue: { onLoad } }), queue: undefined });
    expect(count()).toBe('–');
    expect(status()).toBe('Could not load the queue.');
    expect(onLoadError).toHaveBeenLastCalledWith({ source: 'queue', error });
    const again = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      await flush();
    };
    await again();
    expect(names()).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Show 20 more' }));
    await flush();
    expect(names()).toHaveLength(2);
    await again();
    expect(names()).toHaveLength(3);
  });

  it('loads twice only because React does in development', async () => {
    const signals: AbortSignal[] = [];
    const onLoad = ({ signal }: SdDispatchQueueLoadArgs) => {
      signals.push(signal);
      return { items: orders(), nextCursor: null };
    };
    await show({ option: plain({ queue: { onLoad } }), queue: undefined }, 1122, true);
    expect(signals.map(({ aborted }) => aborted)).toEqual([true, false]);
    expect(names()).toHaveLength(4);
  });
});

it('tells about the scheduler', async () => {
  const error = new Error('offline');
  const option = plain({ move: { onMove: () => true }, capacity: tonnes });
  const { onSelect, onLoadError, ref } = await show({ option });
  const target = block('trip-1')!;
  press(target, spot('a', 8.5));
  release(spot('a', 8.5));
  fireEvent.click(target);
  await flush();
  expect(onSelect).toHaveBeenLastCalledWith({ kind: 'event', item: trips()[0] });
  await key(block('trip-1')!, 'ArrowDown', { altKey: true });
  expect(cell('b')).toHaveTextContent('1/1 t · Near capacity');
  expect(cell('a')).toHaveTextContent('0.8/2.5 t');
  option.dataSource.onLoad.mockImplementationOnce(() => {
    throw error;
  });
  act(() => ref.reload());
  await flush();
  expect(onLoadError).toHaveBeenLastCalledWith({ source: 'schedule', error });
});
