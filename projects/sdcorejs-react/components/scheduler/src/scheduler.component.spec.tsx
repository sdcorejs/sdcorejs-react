import '@testing-library/jest-dom/vitest';
import { StrictMode, createRef } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SD_CALENDAR_CONFIGURATION, type ISdCalendarConfiguration } from '../../calendar/index.js';
import { deferred, drag, moveTo, press, release } from '../../calendar/src/calendar.testing.js';
import {
  SdScheduler,
  type SdSchedulerCreateArgs,
  type SdSchedulerEvent,
  type SdSchedulerHandle,
  type SdSchedulerLoadArgs,
  type SdSchedulerMoveRequest,
  type SdSchedulerOption,
  type SdSchedulerProps,
} from '../index.js';
import {
  NOW,
  bookings,
  fakeLayout,
  rooms,
  row,
  spot,
  track,
  type Booking,
  type Room,
} from './scheduler.testing.js';

type Props = Partial<SdSchedulerProps<Booking, Room>>;
type Event = SdSchedulerEvent<Booking>;
type Option = SdSchedulerOption<Booking, Room>;
/** Lets promises settle, and the end of a drag, which blocks the click that a browser sends after it. */
const flush = () => act(async () => void vi.advanceTimersByTime(0));

const source = (
  events: (args: SdSchedulerLoadArgs) => readonly Event[] | Promise<readonly Event[]> = () => bookings(),
) => ({ onLoad: vi.fn(events) });
const plain = (more: Partial<Option> = {}): Option => ({ dataSource: source(), ...more });

async function show(props: Props = {}, configuration?: ISdCalendarConfiguration, width = 1122) {
  const layout = fakeLayout(width);
  const given = { option: plain(), resources: rooms(), ...props };
  const ref = createRef<SdSchedulerHandle>();
  const element = (more: Props) => (
    <SdCoreProvider configuration={{ language: 'en', timeZone: 'Asia/Ho_Chi_Minh' }}>
      <SD_CALENDAR_CONFIGURATION value={configuration ?? null}>
        <SdScheduler ref={ref} {...given} {...more} />
      </SD_CALENDAR_CONFIGURATION>
    </SdCoreProvider>
  );
  const view = render(element({}));
  await flush();
  return {
    ...view,
    ...layout,
    option: given.option,
    ref: ref.current!,
    async update(more: Props) {
      view.rerender(element(more));
      await flush();
    },
  };
}
async function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
  await flush();
}
const key = async (target: Element, name: string, more: object = {}) => {
  fireEvent.keyDown(target, { key: name, ...more });
  await flush();
};
const region = () => screen.getByRole('region', { name: 'Resource schedule' });
const title = () => document.querySelector('.sd-calendar__title')!.textContent;
const block = (id: string) => document.querySelector<HTMLElement>(`[data-event-id="${id}"]`)!;
const grid = () => screen.getByRole('grid');
const status = () => screen.getByRole('status').textContent;
const part = (name: string) => document.querySelector<HTMLElement>('.sd-scheduler__' + name);
const parts = (name: string) => [...document.querySelectorAll<HTMLElement>('.sd-scheduler__' + name)];
const days = () => parts('axis-day').map((day) => day.dataset.date);
const names = () => screen.getAllByRole('rowheader').map((header) => header.textContent.trim());
const active = () => document.getElementById(grid().getAttribute('aria-activedescendant') ?? '');

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

describe('SdScheduler on screen', () => {
  it('starts with today, and goes to the week and the month', async () => {
    const onViewChange = vi.fn();
    const onRangeChange = vi.fn();
    await show({ onViewChange, onRangeChange });
    expect(region()).toHaveAttribute('data-view', 'day');
    expect(title()).toBe('Monday, November 9, 2026');
    expect(parts('hour')).toHaveLength(24);
    expect(within(screen.getByRole('group', { name: 'View' })).getAllByRole('button')).toHaveLength(3);
    await click('Week');
    expect(onViewChange).toHaveBeenLastCalledWith('week');
    expect(days()).toHaveLength(7);
    expect(title()).toBe('Nov 9 – 15, 2026');
    await click('Month');
    expect(days()).toHaveLength(30);
    expect(grid()).toHaveAccessibleName('Resource schedule, November 2026');
    await click('Open Thursday Nov 12');
    expect(region()).toHaveAttribute('data-view', 'day');
    expect(status()).toBe('Thursday, November 12, 2026');
    expect(onRangeChange.mock.calls.map(([range]) => range)).toEqual([
      { from: '2026/11/09', to: '2026/11/09', view: 'day' },
      { from: '2026/11/09', to: '2026/11/15', view: 'week' },
      { from: '2026/11/01', to: '2026/11/30', view: 'month' },
      { from: '2026/11/12', to: '2026/11/12', view: 'day' },
    ]);
  });

  it('puts the resources without a group first, and opens and closes the others', async () => {
    const { option } = await show();
    const all = ['Hall 120 seats', 'Floor 3 · 2 resources', 'Lotus 8 seats', 'Iris'];
    expect(names()).toEqual([...all, 'Floor 5 · 2 resources', 'Maple', 'Cedar']);
    const group = screen.getByRole('button', { name: 'Floor 3, 2 resources' });
    expect(group).toHaveAttribute('aria-expanded', 'true');
    expect(group).toHaveAttribute('title', 'Collapse Floor 3');
    fireEvent.click(group);
    expect(names()).toEqual([all[0], all[1], 'Floor 5 · 2 resources', 'Maple', 'Cedar']);
    expect(block('review')).toBeNull();
    await click('Next day');
    expect(group).toHaveAttribute('aria-expanded', 'false');
    expect(vi.mocked(option.dataSource.onLoad).mock.lastCall![0].resourceIds).toEqual([
      ...['hall', 'lotus', 'iris', 'maple', 'cedar'],
    ]);
  });

  it('puts events that overlap below each other, at their hours', async () => {
    await show();
    expect(row('lotus').style.height).toBe('72px');
    expect(row('iris').style.height).toBe('48px');
    expect(block('standup').style.top).toBe(block('review').style.top);
    expect(parseFloat(block('overlap').style.top)).toBeGreaterThan(parseFloat(block('review').style.top));
    expect(block('client').style.insetInlineStart).toContain('* 10');
    expect(block('client').style.inlineSize).toContain('* 1.5');
    expect(block('client')).toHaveAccessibleName('Client visit, Iris, Monday Nov 9, 10:00 to 11:30');
    expect(block('client')).toHaveAccessibleDescription(/^Alt/);
    expect(block('client')).toHaveAttribute('data-color', 'success');
    expect(block('client').querySelector('.sd-scheduler__event-title')).toHaveTextContent(/^Client visit$/);
    expect(block('training')).toHaveTextContent('Training13:00–17:00');
    expect(block('standup')).toHaveAttribute('data-tier', 'sm');
    expect(block('standup').querySelector('.sd-scheduler__event-title')).toBeNull();
    expect(block('workshop')).toHaveAccessibleName('Workshop, Hall, all day, Nov 9 to Nov 10');
    expect(block('workshop')).toHaveAttribute('data-clipped-end', 'true');
    expect(block('tuesday')).toBeNull();
  });

  it('draws a week by days, in the order of their time', async () => {
    const late = { ...bookings()[2]!, id: 'late', start: '2026/11/09 07:00:00', end: '2026/11/09 07:30:00' };
    await show({ view: 'week', option: plain({ dataSource: source(() => [...bookings(), late]) }) });
    const tops = ['late', 'standup', 'review', 'overlap'].map((id) => parseFloat(block(id).style.top));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(new Set(tops).size).toBe(4);
    expect(block('tuesday').style.insetInlineStart).toContain('14.28');
    expect(block('workshop').style.inlineSize).toContain('28.57');
    expect(block('client')).toHaveTextContent('10:00 Client visit');
  });

  it('hides the weekend, and names the days that are left', async () => {
    const onRangeChange = vi.fn();
    await show({ view: 'week', hideWeekends: true, onRangeChange });
    expect(days()).toHaveLength(5);
    expect(title()).toBe('Nov 9 – 13, 2026');
    expect(onRangeChange).toHaveBeenLastCalledWith({ from: '2026/11/09', to: '2026/11/15', view: 'week' });
  });

  it('shades the hours of each resource, holidays and days that are out of bounds', async () => {
    const resources = rooms();
    resources[1] = { ...resources[1]!, workingHours: { 1: [{ from: '10:00', to: '12:00' }] } };
    resources[2] = { ...resources[2]!, workingHours: null };
    const { update } = await show({ resources });
    const shades = (id: string) => [...track(id).querySelectorAll('.sd-scheduler__off')].length;
    expect([shades('lotus'), shades('iris'), shades('maple')]).toEqual([2, 0, 3]);
    await update({
      view: 'week',
      minDate: '2026/11/10',
      holidays: [{ date: '2026/11/12', label: 'Founders day', type: 'off' }],
    });
    // Monday, Thursday and the weekend.
    expect(shades('maple')).toBe(3);
    expect(document.querySelector('[data-date="2026/11/12"]')).toHaveAttribute('title', 'Founders day');
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeDisabled();
  });

  it('marks the time on the day of today only, and opens at the first working hour', async () => {
    await show();
    const scroller = document.querySelector<HTMLElement>('[data-region="scroller"]')!;
    expect(scroller.scrollLeft).toBe(8 * 80);
    expect(part('now')!.style.insetInlineStart).toContain('10.25');
    await act(() => vi.advanceTimersByTimeAsync(15 * 60_000));
    expect(part('now')!.style.insetInlineStart).toContain('* 10.5');
    await click('Next day');
    expect(part('now')).toBeNull();
    await click('Week');
    expect(part('now')).toBeNull();
  });

  it('opens where the application says', async () => {
    await show({}, { scrollTime: '06:30', firstDayOfWeek: 0 });
    expect(document.querySelector('[data-region="scroller"]')!.scrollLeft).toBe(6.5 * 80);
    await click('Week');
    expect(days()[0]).toBe('2026/11/08');
  });

  it('fades the past when it should', async () => {
    const { update } = await show();
    expect(block('standup')).not.toHaveAttribute('data-past');
    await update({ dimPast: true });
    expect(block('standup')).toHaveAttribute('data-past', 'true');
    expect(block('review')).not.toHaveAttribute('data-past');
  });

  it('takes your own content', async () => {
    await show({
      resourceLabel: 'Rooms',
      renderEvent: ({ event, resource, compact }) =>
        `${event.data!.people} of ${resource.data!.seats} ${compact}`,
      renderResource: ({ resource, group }) => `${resource.title} on ${group ?? 'no floor'}`,
    });
    expect(screen.getByRole('columnheader', { name: 'Rooms · 5' })).toBeInTheDocument();
    expect(block('client')).toHaveTextContent('4 of 6 false');
    expect(block('standup')).toHaveTextContent('6 of 8 true');
    expect(names()).toContain('Iris on Floor 3');
  });

  it('says when there are no resources, and loads nothing', async () => {
    const { option, update } = await show({ resources: [] });
    expect(option.dataSource.onLoad).not.toHaveBeenCalled();
    expect(grid()).toHaveTextContent('No resources');
    await update({ resources: [], renderEmpty: ({ from }) => `Nothing on ${from}` });
    expect(grid()).toHaveTextContent('Nothing on 2026/11/09');
    await update({ resources: rooms() });
    expect(block('client')).toBeVisible();
    await update({ resources: [] });
    expect(block('client')).toBeNull();
  });

  it('writes ids for tests with autoId only', async () => {
    const { update } = await show();
    expect(document.querySelector('[data-autoid]')).toBeNull();
    await update({ autoId: 'rooms' });
    expect(region()).toHaveAttribute('data-autoid', 'components-scheduler-rooms');
    expect(row('iris')).toHaveAttribute('data-autoid', 'components-scheduler-rooms-resource-iris');
    expect(block('client')).toHaveAttribute('data-autoid', 'components-scheduler-rooms-event-client');
    expect(document.querySelector('[data-autoid="components-scheduler-rooms-next"]')).toBeInTheDocument();
  });
});

describe('SdScheduler data', () => {
  it('asks for the range and the resources, and again only when they change', async () => {
    const { option, update, ref } = await show();
    const { onLoad } = option.dataSource;
    expect(vi.mocked(onLoad).mock.lastCall![0]).toEqual({
      ...{ from: '2026/11/09', to: '2026/11/09', view: 'day', signal: expect.any(AbortSignal) },
      resourceIds: ['hall', 'lotus', 'iris', 'maple', 'cedar'],
    });
    await update({ resources: rooms().map((room) => ({ ...room, title: room.title + ' 2' })) });
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(names()[3]).toBe('Iris 2');
    await update({ resources: rooms().slice(0, 3) });
    expect(onLoad).toHaveBeenCalledTimes(2);
    await act(async () => ref.reload());
    expect(onLoad).toHaveBeenCalledTimes(3);
  });

  it('gives an old load up, and shows gray blocks before the first one', async () => {
    const first = deferred<readonly Event[]>();
    const answers = [first.promise, bookings()];
    const { option } = await show({ option: plain({ dataSource: source(() => answers.shift()!) }) });
    expect(grid()).toHaveAttribute('aria-busy', 'true');
    expect(parts('skeleton')).toHaveLength(3);
    const { signal } = vi.mocked(option.dataSource.onLoad).mock.lastCall![0];
    await click('Next day');
    expect(signal.aborted).toBe(true);
    await act(async () => first.resolve([{ ...bookings()[6]!, id: 'late' }]));
    expect(block('late')).toBeNull();
    expect(block('tuesday')).toBeVisible();
    expect(parts('skeleton')).toHaveLength(0);
  });

  it('empties the rows while other resources load, but not during a reload', async () => {
    let answer = deferred<readonly Event[]>();
    answer.resolve(bookings());
    const { ref, update } = await show({ option: plain({ dataSource: source(() => answer.promise) }) });
    answer = deferred();
    await act(async () => ref.reload());
    expect(block('client')).toBeVisible();
    await act(async () => answer.resolve(bookings()));
    answer = deferred();
    await update({ resources: rooms().slice(1) });
    expect(block('client')).toBeNull();
  });

  it('offers another try after a failure', async () => {
    const onLoadError = vi.fn();
    const failure = new Error('down');
    const answers = [Promise.reject(failure), Promise.resolve(bookings())];
    const { option } = await show({
      onLoadError,
      option: plain({ dataSource: source(() => answers.shift()!) }),
    });
    expect(onLoadError).toHaveBeenCalledWith(failure);
    expect(status()).toBe('The calendar could not be loaded.');
    expect(document.body).not.toHaveTextContent('down');
    await click('Retry');
    expect(option.dataSource.onLoad).toHaveBeenCalledTimes(2);
    expect(block('client')).toBeVisible();
  });

  it('leaves out what it cannot place, and says so once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const events: Event[] = [
      ...bookings(),
      { ...bookings()[0]!, id: 'lost', resourceId: 'attic' },
      { ...bookings()[0]!, id: 'odd', start: 'soon' },
    ];
    const resources = rooms();
    resources[1] = { ...resources[1]!, workingHours: { 2: [{ from: '12:00', to: '10:00' }] } };
    const { update } = await show({ resources, option: plain({ dataSource: source(() => events) }) });
    await update({ resources, ariaLabel: 'Rooms' });
    expect(warn.mock.calls.map(([text]) => text as string).sort()).toEqual([
      expect.stringContaining('[SdScheduler] The event "lost" has a resourceId that is not in resources.'),
      expect.stringContaining('[SdScheduler] The event "odd" has a date'),
      expect.stringContaining('[SdScheduler] The working hours of "lotus" on weekday 2'),
    ]);
  });

  it('does not complain about the events of the resources before', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const option = plain({
      dataSource: source(({ resourceIds }) =>
        bookings().filter(({ resourceId }) => resourceIds.includes(resourceId)),
      ),
    });
    const { update } = await show({ option });
    await update({ option, resources: rooms().slice(0, 1) });
    await update({ option, resources: rooms().slice(1) });
    expect(option.dataSource.onLoad).toHaveBeenCalledTimes(3);
    expect(warn).not.toHaveBeenCalled();
  });

  it('refuses resources or events without their own id', async () => {
    const { update } = await show({ resources: [rooms()[0]!, rooms()[0]!] });
    expect(region()).toHaveTextContent('The calendar data is invalid.');
    expect(screen.queryByRole('grid')).toBeNull();
    await update({ option: plain({ dataSource: source(() => [bookings()[0]!, bookings()[0]!]) }) });
    expect(region()).toHaveTextContent('The calendar data is invalid.');
  });

  it('loads once in strict mode, and stops when it goes away', async () => {
    fakeLayout();
    const option = plain({ dataSource: source(() => new Promise(() => undefined)) });
    const { unmount } = render(<SdScheduler option={option} resources={rooms()} />, { wrapper: StrictMode });
    await flush();
    const calls = vi.mocked(option.dataSource.onLoad).mock.calls;
    expect(calls.filter(([{ signal }]) => !signal.aborted)).toHaveLength(1);
    unmount();
    expect(calls.filter(([{ signal }]) => !signal.aborted)).toHaveLength(0);
  });
});

describe('SdScheduler selection', () => {
  it('follows clicks and keys, and ends with an event that is gone', async () => {
    const onSelect = vi.fn();
    const onSelectedIdChange = vi.fn();
    const answers = [bookings(), bookings().slice(0, 2)];
    const option = plain({ dataSource: source(() => answers.shift()!) });
    const { ref } = await show({ onSelect, onSelectedIdChange, option });
    fireEvent.click(block('client'));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'client' }));
    expect(block('client')).toHaveAttribute('data-selected', 'true');
    await key(block('client'), 'Escape');
    expect(onSelectedIdChange).toHaveBeenLastCalledWith(null);
    expect(grid()).toHaveFocus();
    await key(block('client'), 'Enter');
    expect(onSelectedIdChange).toHaveBeenLastCalledWith('client');
    await act(async () => ref.reload());
    expect(onSelectedIdChange).toHaveBeenLastCalledWith(null);
  });

  it('works when read-only, not when disabled, and ends on an empty slot', async () => {
    const onSelect = vi.fn();
    const { update } = await show({ onSelect, readonly: true });
    fireEvent.click(block('client'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    press(track('iris'), spot('iris', 15));
    release(spot('iris', 15));
    await flush();
    expect(block('client')).not.toHaveAttribute('data-selected');
    await update({ onSelect, disabled: true });
    fireEvent.click(block('client'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(block('client')).toHaveAttribute('tabindex', '-1');
  });
});

describe('SdScheduler makes an event', () => {
  const made = (args: SdSchedulerCreateArgs<Room>): Event => ({
    ...{ id: 'new', title: 'New one', start: args.start, end: args.end, allDay: args.allDay },
    resourceId: args.resourceId,
  });
  const creating = (more: Partial<NonNullable<Option['create']>> = {}) => {
    const onCreate = vi.fn<NonNullable<Option['create']>['onCreate']>(made);
    return { onCreate, option: plain({ create: { onCreate, ...more } }) };
  };

  it('from a sweep on one row, and selects it', async () => {
    const { option, onCreate } = creating();
    const onSelect = vi.fn();
    await show({ option, onSelect });
    press(track('iris'), spot('iris', 14));
    moveTo({ ...spot('iris', 14.9), y: 0 });
    expect(part('ghost')).toHaveTextContent('New event14:00–15:00');
    expect(row('iris')).toContainElement(part('ghost'));
    release(spot('iris', 14.9));
    await flush();
    expect(onCreate.mock.lastCall![0]).toMatchObject({
      ...{ start: '2026/11/09 14:00:00', end: '2026/11/09 15:00:00', allDay: false },
      ...{ resourceId: 'iris', resource: { title: 'Iris' }, signal: expect.any(AbortSignal) },
    });
    expect(block('new')).toHaveAttribute('data-selected', 'true');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('of one step from a click, and of whole days in the week', async () => {
    const { option, onCreate } = creating();
    const { update } = await show({ option });
    press(track('iris'), spot('iris', 14.1));
    release(spot('iris', 14.1));
    await flush();
    expect(onCreate.mock.lastCall![0]).toMatchObject({
      ...{ start: '2026/11/09 14:00:00', end: '2026/11/09 14:30:00' },
    });
    await update({ view: 'week' });
    press(track('iris'), spot('iris', 3));
    moveTo(spot('iris', 2));
    release(spot('iris', 1));
    await flush();
    expect(onCreate.mock.lastCall![0]).toMatchObject({
      ...{ start: '2026/11/11', end: '2026/11/12', allDay: true },
    });
  });

  it('not where creatable refuses, out of bounds or without create', async () => {
    const creatable = vi.fn(({ resourceId }: { resourceId: string }) => resourceId !== 'iris');
    const { option, onCreate } = creating({ creatable });
    const { update } = await show({ option });
    press(track('iris'), spot('iris', 14));
    moveTo(spot('iris', 15));
    expect(part('ghost')).toHaveAttribute('data-blocked', 'true');
    expect(track('iris')).toHaveAttribute('data-blocked', 'true');
    release(spot('iris', 15));
    await flush();
    await update({ maxDate: '2026/11/08' });
    press(track('cedar'), spot('cedar', 9));
    release(spot('cedar', 9));
    await flush();
    expect(status()).toBe('Outside the allowed range.');
    expect(onCreate).not.toHaveBeenCalled();
    await update({ option: plain() });
    expect(track('cedar')).not.toHaveAttribute('data-create');
    press(track('cedar'), spot('cedar', 9));
    moveTo(spot('cedar', 10));
    expect(part('ghost')).toBeNull();
  });

  it('one at a time, and drops it for other resources', async () => {
    const answer = deferred<Event>();
    const { option, onCreate } = creating({ onCreate: vi.fn(() => answer.promise) });
    const { update } = await show({ option });
    const tap = async () => {
      press(track('iris'), spot('iris', 14));
      release(spot('iris', 14));
      await flush();
    };
    await tap();
    expect(part('ghost')).toHaveAttribute('data-pending', 'true');
    await tap();
    const create = vi.mocked(option.create!.onCreate);
    expect(create).toHaveBeenCalledTimes(1);
    await update({ resources: rooms().slice(1) });
    expect(create.mock.lastCall![0].signal.aborted).toBe(true);
    await act(async () => answer.resolve(made(create.mock.lastCall![0])));
    expect(block('new')).toBeNull();
    expect(part('ghost')).toBeNull();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('says when it failed, without the text of the error', async () => {
    const { option } = creating({ onCreate: () => Promise.reject(new Error('secret')) });
    await show({ option });
    press(track('iris'), spot('iris', 14));
    release(spot('iris', 14));
    await flush();
    expect(region()).toHaveTextContent('The event could not be created.');
    expect(region()).not.toHaveTextContent('secret');
  });
});

describe('SdScheduler moves', () => {
  type Move = NonNullable<Option['move']>;
  const moving = (more: Partial<Move> = {}, answer: Move['onMove'] = () => true) => {
    const onMove = vi.fn<Move['onMove']>(answer);
    return { onMove, option: plain({ move: { onMove, ...more } }) };
  };
  const last = (onMove: { mock: { lastCall?: unknown[] } }) =>
    onMove.mock.lastCall![0] as SdSchedulerMoveRequest<Booking, Room>;

  it('an event to another time and resource', async () => {
    const { option, onMove } = moving();
    const accepted = vi.fn();
    await show({ option, onMove: accepted });
    press(block('client'), spot('iris', 10.5));
    moveTo(spot('iris', 11));
    expect(block('client')).toHaveAttribute('data-dragging', 'true');
    expect(part('label')).toHaveTextContent(/^10:30 – 12:00$/);
    moveTo(spot('cedar', 9.5));
    expect(row('cedar')).toHaveAttribute('data-drop', 'ok');
    expect(row('cedar')).toContainElement(part('proposal'));
    expect(part('label')).toHaveTextContent('Cedar · 09:00 – 10:30');
    release(spot('cedar', 9.5));
    await flush();
    expect(last(onMove)).toMatchObject({
      ...{ event: { id: 'client' }, source: 'drag', scope: null, resource: { title: 'Cedar' } },
      from: { start: '2026/11/09 10:00:00', resourceId: 'iris' },
      to: { start: '2026/11/09 09:00:00', end: '2026/11/09 10:30:00', resourceId: 'cedar' },
    });
    expect(row('cedar')).toContainElement(block('client'));
    expect(status()).toBe('Moved to Cedar, 09:00');
    expect(accepted).toHaveBeenCalledTimes(1);
  });

  it('nothing over a group, outside, or after Escape', async () => {
    const { option, onMove } = moving();
    await show({ option });
    const from = spot('iris', 10.5);
    const group = row('maple').previousElementSibling!.getBoundingClientRect();
    press(block('client'), from);
    moveTo({ x: from.x, y: group.top + 5 });
    expect(part('proposal')).toBeNull();
    release({ x: from.x, y: group.top + 5 });
    drag(block('client'), from, { x: from.x, y: 700 });
    press(block('client'), from);
    moveTo(spot('cedar', 12));
    fireEvent.keyDown(window, { key: 'Escape' });
    release(spot('cedar', 12));
    await flush();
    expect(onMove).not.toHaveBeenCalled();
    expect(part('proposal')).toBeNull();
  });

  it('keeps the row over the hours, and the time over the resources', async () => {
    const { option } = moving();
    await show({ option });
    press(block('client'), spot('iris', 10.5));
    moveTo({ x: spot('iris', 12.5).x, y: 20 });
    expect(part('label')).toHaveTextContent(/^12:00 – 13:30$/);
    moveTo({ x: 100, y: spot('cedar', 0).y });
    expect(part('label')).toHaveTextContent('Cedar · 12:00 – 13:30');
  });

  it('asks droppable once for each place, and says where it refuses', async () => {
    const droppable = vi.fn<NonNullable<Extract<Move['droppable'], (...args: never[]) => unknown>>>(
      ({ to }) => to.resourceId !== 'cedar',
    );
    const { option, onMove } = moving({ droppable });
    await show({ option });
    press(block('client'), spot('iris', 10.5));
    moveTo(spot('cedar', 10.5));
    moveTo({ ...spot('cedar', 10.5), y: spot('cedar', 10.5).y + 4 });
    // Where it was, and where it is now.
    expect(droppable).toHaveBeenCalledTimes(2);
    expect(row('cedar')).toHaveAttribute('data-drop', 'blocked');
    release(spot('cedar', 10.5));
    await flush();
    expect(onMove).not.toHaveBeenCalled();
    expect(status()).toBe("Can't move to Cedar");
  });

  it('on one axis when it should', async () => {
    const time = moving({ axis: 'time' });
    const { update } = await show({ option: time.option });
    drag(block('client'), spot('iris', 10.5), spot('cedar', 11.5));
    await flush();
    expect(last(time.onMove).to).toMatchObject({ start: '2026/11/09 11:00:00', resourceId: 'iris' });
    const resource = moving({ axis: 'resource' });
    await update({ option: resource.option });
    expect(block('client').querySelector('[data-resize-handle]')).toBeNull();
    drag(block('client'), spot('iris', 10.5), spot('cedar', 14));
    await flush();
    expect(last(resource.onMove).to).toMatchObject({ start: '2026/11/09 10:00:00', resourceId: 'cedar' });
    await key(block('client'), 'ArrowRight', { altKey: true });
    expect(resource.onMove).toHaveBeenCalledTimes(1);
  });

  it('whole days in the week, and keeps the time', async () => {
    const { option, onMove } = moving();
    await show({ option, view: 'week' });
    drag(block('client'), spot('iris', 0), spot('iris', 2));
    await flush();
    expect(last(onMove).to).toMatchObject({ start: '2026/11/11 10:00:00', end: '2026/11/11 11:30:00' });
    drag(block('workshop'), spot('hall', 1), spot('hall', 6));
    await flush();
    expect(last(onMove).to).toMatchObject({ start: '2026/11/14', end: '2026/11/15', allDay: true });
  });

  it('the end of an event by its edge', async () => {
    const { option, onMove } = moving();
    const { update } = await show({ option });
    const edge = (id: string) => block(id).querySelector('[data-resize-handle]')!;
    press(edge('client'), spot('iris', 11.5));
    moveTo(spot('iris', 12.5));
    expect(part('label')).toHaveTextContent('10:00 – 12:30');
    release(spot('iris', 12.5));
    await flush();
    expect(last(onMove)).toMatchObject({ source: 'resize', to: { end: '2026/11/09 12:30:00' } });
    await update({ view: 'week' });
    expect(block('client').querySelector('[data-resize-handle]')).toBeNull();
    drag(edge('workshop'), spot('hall', 1), spot('hall', 3));
    await flush();
    expect(last(onMove).to).toMatchObject({ start: '2026/11/09', end: '2026/11/12' });
  });

  it('with Alt and the arrow keys, also into a closed group', async () => {
    const { option, onMove } = moving({ droppable: ({ resource }) => resource.id !== 'maple' });
    await show({ option });
    act(() => block('client').focus());
    await key(block('client'), 'ArrowRight', { altKey: true });
    expect(last(onMove)).toMatchObject({ source: 'keyboard', to: { start: '2026/11/09 10:15:00' } });
    await key(block('client'), 'ArrowLeft', { altKey: true, shiftKey: true });
    expect(last(onMove)).toMatchObject({ source: 'resize', to: { end: '2026/11/09 11:30:00' } });
    expect(status()).toBe('Changed Client visit to 10:15 – 11:30');
    const group = screen.getByRole('button', { name: 'Floor 5, 2 resources' });
    fireEvent.click(group);
    await key(block('client'), 'ArrowDown', { altKey: true });
    expect(last(onMove).to.resourceId).toBe('cedar');
    expect(group).toHaveAttribute('aria-expanded', 'true');
    expect(block('client')).toHaveFocus();
    // There is no row after the last one.
    await key(block('client'), 'ArrowDown', { altKey: true });
    expect(status()).toBe('Moved to Cedar, 10:15');
  });

  it('from code, and says what happened', async () => {
    const { option, onMove } = moving({}, ({ to }) => {
      if (to.resourceId === 'hall') throw new Error('full');
      return to.resourceId !== 'maple';
    });
    const onMoveError = vi.fn();
    const { ref, update } = await show({ option, onMoveError });
    const start = '2026/11/09 10:00';
    const move = async (id: string, to: { start: string; resourceId?: string }) => {
      let answer: boolean | undefined;
      await act(async () => void (answer = await ref.move(id, to)));
      return answer;
    };
    expect(await move('client', { start, resourceId: 'cedar' })).toBe(true);
    expect(last(onMove)).toMatchObject({ source: 'api', to: { end: '2026/11/09 11:30:00' } });
    expect(await move('client', { start })).toBe(false);
    expect(await move('client', { start, resourceId: 'attic' })).toBe(false);
    expect(await move('client', { start, resourceId: 'maple' })).toBe(false);
    expect(onMoveError.mock.lastCall![0]).toMatchObject({ reason: 'rejected' });
    expect(region()).toHaveTextContent('The event could not be moved.');
    expect(await move('client', { start, resourceId: 'hall' })).toBe(false);
    expect(onMoveError.mock.lastCall![0]).toMatchObject({ reason: 'error', error: new Error('full') });
    expect(await move('client', { start: '2026/11/16 08:00' })).toBe(true);
    expect(title()).toBe('Monday, November 16, 2026');
    await update({ readonly: true });
    expect(await move('client', { start })).toBe(false);
  });

  it('one at a time, and gives it up for another range but not for the same resources', async () => {
    const { option, onMove } = moving({}, () => new Promise<boolean>(() => undefined));
    const { ref, update } = await show({ option });
    await act(async () => void ref.move('client', { start: '2026/11/09 12:00' }));
    expect(block('client')).toHaveAttribute('data-pending', 'true');
    await key(block('review'), 'ArrowRight', { altKey: true });
    expect(onMove).toHaveBeenCalledTimes(1);
    await update({ resources: rooms() });
    expect(last(onMove).signal.aborted).toBe(false);
    await click('Next day');
    expect(last(onMove).signal.aborted).toBe(true);
  });

  it('with a finger only after it rested', async () => {
    const { option } = moving();
    await show({ option });
    press(block('client'), spot('iris', 10.5), 'touch');
    moveTo(spot('iris', 12), 'touch');
    expect(part('proposal')).toBeNull();
    release(spot('iris', 12), 'touch');
    press(block('client'), spot('iris', 10.5), 'touch');
    await act(() => vi.advanceTimersByTimeAsync(400));
    moveTo(spot('iris', 12), 'touch');
    expect(part('label')).toHaveTextContent('11:30 – 13:00');
  });
});

describe('SdScheduler keys of the grid', () => {
  const focus = () => act(() => grid().focus());
  const go = (name: string, more?: object) => key(grid(), name, more);

  it('go over the rows and the hours, and say where they are', async () => {
    const onCreate = vi.fn(() => undefined);
    await show({ option: plain({ create: { onCreate } }) });
    focus();
    expect(active()).toBe(track('hall'));
    expect(active()).toHaveAccessibleName('Hall, Monday Nov 9, 08:00');
    await go('ArrowDown');
    await go('ArrowRight');
    expect(status()).toBe('Lotus, Monday Nov 9, 08:30');
    await go('End');
    expect(status()).toBe('Lotus, Monday Nov 9, 17:00');
    await go('ArrowDown', { ctrlKey: true });
    await go('End', { ctrlKey: true });
    expect(active()).toBe(track('cedar'));
    await go('Enter');
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        start: '2026/11/09 17:00:00',
        end: '2026/11/09 17:30:00',
        resourceId: 'cedar',
      }),
    );
    await go('PageDown');
    expect(title()).toBe('Tuesday, November 10, 2026');
    await go('t');
    expect(title()).toBe('Monday, November 9, 2026');
    expect(status()).toBe('Cedar, Monday Nov 9, 17:00');
  });

  it('go to the day beside at the end, and close a group', async () => {
    await show({ workingHours: null });
    focus();
    await go('ArrowDown');
    await go('Enter', { altKey: true });
    const group = screen.getByRole('button', { name: 'Floor 3, 2 resources' });
    expect(group).toHaveAttribute('aria-expanded', 'false');
    expect(active()).toContainElement(group);
    await go('Enter', { altKey: true });
    expect(group).toHaveAttribute('aria-expanded', 'true');
    await go('Home', { ctrlKey: true });
    await go('End');
    await go('ArrowRight');
    expect(title()).toBe('Tuesday, November 10, 2026');
    expect(status()).toBe('Hall, Tuesday Nov 10, 00:00');
    await go('ArrowLeft');
    expect(status()).toBe('Hall, Monday Nov 9, 23:30');
  });

  it('go over the days of a week', async () => {
    await show({ view: 'week' });
    focus();
    expect(active()).toHaveAccessibleName('Hall, Monday Nov 9');
    await go('ArrowLeft');
    expect(status()).toBe('Hall, Sunday Nov 8');
    await go('Home');
    expect(status()).toBe('Hall, Monday Nov 2');
    await go('PageDown');
    expect(status()).toBe('Hall, Monday Nov 9');
    expect(title()).toBe('Nov 9 – 15, 2026');
  });
});

describe('SdScheduler cells', () => {
  it('take the place of the events in the week, and not on the day', async () => {
    const onCellSelect = vi.fn();
    const onCreate = vi.fn(() => undefined);
    const option = plain({ create: { onCreate }, move: { onMove: () => true } });
    const { update } = await show({
      ...{ option, onCellSelect, view: 'week' },
      renderCell: ({ events, off }) => (off ? 'closed' : events.length || '–'),
    });
    expect(block('client')).toBeNull();
    const cell = (name: string) => screen.getByRole('gridcell', { name });
    expect(cell('Lotus, Monday Nov 9')).toHaveTextContent('3');
    expect(cell('Lotus, Saturday Nov 14')).toHaveTextContent('closed');
    fireEvent.click(cell('Lotus, Monday Nov 9'));
    expect(onCellSelect.mock.lastCall![0]).toMatchObject({ date: '2026/11/09', resource: { id: 'lotus' } });
    fireEvent.click(cell('Lotus, Tuesday Nov 10'));
    await flush();
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ start: '2026/11/10', end: '2026/11/10' }),
    );
    act(() => grid().focus());
    await key(grid(), 'ArrowRight');
    expect(active()).toBe(cell('Hall, Tuesday Nov 10'));
    await key(grid(), 'Enter');
    expect(onCellSelect.mock.lastCall![0]).toMatchObject({ date: '2026/11/10', resource: { id: 'hall' } });
    await update({ option, view: 'day', renderCell: () => 'cell' });
    expect(block('client')).toBeVisible();
    await update({ option, view: 'week', renderCell: () => 'cell', cellViews: ['month'] });
    expect(block('client')).toBeVisible();
  });
});

describe('SdScheduler without much room', () => {
  it('has short titles and narrow hours', async () => {
    const { resize } = await show({}, undefined, 380);
    expect(region()).toHaveAttribute('data-compact', 'true');
    expect(title()).toBe('Nov 9, 2026');
    expect(document.querySelector('[data-region="scroller"]')!.scrollLeft).toBe(8 * 64);
    await click('Week');
    expect(title()).toBe('Nov 9 – Nov 15, 2026');
    resize(600);
    expect(region()).not.toHaveAttribute('data-compact');
  });
});
