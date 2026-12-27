import '@testing-library/jest-dom/vitest';
import { StrictMode, createRef } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import {
  SD_CALENDAR_CONFIGURATION,
  SdCalendar,
  type ISdCalendarConfiguration,
  type SdCalendarCreateArgs,
  type SdCalendarEvent,
  type SdCalendarHandle,
  type SdCalendarLoadArgs,
  type SdCalendarMoveRequest,
  type SdCalendarOption,
  type SdCalendarProps,
} from '../index.js';
import {
  NOW,
  at,
  deferred,
  drag,
  fakeLayout,
  moveTo,
  press,
  release,
  weekEvents,
  type Room,
} from './calendar.testing.js';

type Props = Partial<SdCalendarProps<Room>>;
type Event = SdCalendarEvent<Room>;
/** Lets promises settle, and the end of a drag, which blocks the click that a browser sends after it. */
const flush = () => act(async () => void vi.advanceTimersByTime(0));

const source = (events: () => readonly Event[] | Promise<readonly Event[]> = weekEvents) => ({
  onLoad: vi.fn((args: SdCalendarLoadArgs) => (void args, events())),
});
const calendarOption = (more: Partial<SdCalendarOption<Room>> = {}): SdCalendarOption<Room> => ({
  dataSource: source(),
  ...more,
});

async function show(props: Props = {}, configuration?: ISdCalendarConfiguration, width = 960) {
  const layout = fakeLayout(width);
  const option = props.option ?? calendarOption();
  const ref = createRef<SdCalendarHandle>();
  const element = (more: Props) => (
    <SdCoreProvider configuration={{ language: 'en', timeZone: 'Asia/Ho_Chi_Minh' }}>
      <SD_CALENDAR_CONFIGURATION value={configuration ?? null}>
        <SdCalendar ref={ref} {...props} option={option} {...more} />
      </SD_CALENDAR_CONFIGURATION>
    </SdCoreProvider>
  );
  const view = render(element({}));
  await flush();
  return {
    ...view,
    ...layout,
    ref: ref.current!,
    async update(more: Props) {
      view.rerender(element(more));
      await flush();
    },
  };
}
/** Clicks and waits for what it started. */
async function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
  await flush();
}
const key = async (target: Element, name: string, more: object = {}) => {
  const event = fireEvent.keyDown(target, { key: name, ...more });
  await flush();
  return event;
};
const region = () => screen.getByRole('region', { name: 'Calendar' });
const title = () => document.querySelector('.sd-calendar__title')!.textContent;
const columns = () => [...document.querySelectorAll<HTMLElement>('[data-day-column]')];
const dates = () => columns().map((column) => column.dataset.date);
const column = (date: string) => columns().find((node) => node.dataset.date === date)!;
const block = (id: string) => document.querySelector<HTMLElement>(`[data-event-id="${id}"]`)!;
/** What stands on an event, without the name for a screen reader. */
const seen = (id: string) => block(id).querySelector('.sd-calendar__event-content')!.textContent;
const grid = () => document.querySelector<HTMLElement>('[data-region="time-grid"]')!;
const status = () => screen.getByRole('status').textContent;
const ghost = () => document.querySelector<HTMLElement>('.sd-calendar__ghost');
const proposal = () => document.querySelector<HTMLElement>('.sd-calendar__proposal');

const WEEK = ['19', '20', '21', '22', '23', '24', '25'].map((day) => '2026/10/' + day);
const THURSDAY = 3;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

describe('SdCalendar on screen', () => {
  it('starts with this week and goes to every other view', async () => {
    const onViewChange = vi.fn();
    await show({ onViewChange });
    expect(region()).toHaveAttribute('data-view', 'week');
    expect(dates()).toEqual(WEEK);
    expect(title()).toBe('Oct 19 – 25, 2026');
    expect(within(screen.getByRole('group', { name: 'View' })).getAllByRole('button')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Week' })).toHaveAttribute('aria-pressed', 'true');

    await click('Month');
    expect(onViewChange).toHaveBeenLastCalledWith('month');
    expect(screen.getByRole('grid', { name: 'October 2026' })).toBeVisible();
    expect(screen.getAllByRole('gridcell')).toHaveLength(35);
    await click('Day');
    expect(dates()).toEqual(['2026/10/22']);
    expect(status()).toBe('Thursday, October 22, 2026');
    await click('Agenda');
    expect(screen.getByRole('group', { name: 'Friday, Oct 23' })).toHaveTextContent('Report deadline');
  });

  it('only tells the application of another day or view', async () => {
    const [onDateChange, onViewChange] = [vi.fn(), vi.fn()];
    await show({ date: '2026/10/22', view: 'week', onDateChange, onViewChange });
    await click('Week');
    await click('Today');
    expect(onDateChange).not.toHaveBeenCalled();
    expect(onViewChange).not.toHaveBeenCalled();
    // The day of the week that is already the current one.
    await click(/^Thursday Oct 22/);
    expect(onDateChange).not.toHaveBeenCalled();
    expect(onViewChange).toHaveBeenCalledExactlyOnceWith('day');
    await click('Next week');
    expect(onDateChange).toHaveBeenCalledExactlyOnceWith('2026/10/29');
    expect(onViewChange).toHaveBeenCalledOnce();
  });

  it('offers only the given views, and starts with the first when the wanted one is not there', async () => {
    await show({ views: ['agenda', 'day'] });
    expect(region()).toHaveAttribute('data-view', 'agenda');
    expect(screen.queryByRole('button', { name: 'Month' })).toBeNull();
  });

  it('puts events that overlap side by side, and long ones above the grid', async () => {
    await show();
    expect(block('client').style.getPropertyValue('--sd-calendar-columns')).toBe('2');
    expect(block('one-on-one').style.getPropertyValue('--sd-calendar-column')).toBe('1');
    expect(block('client').style.top).toContain('9.5');
    expect(block('client')).toHaveAttribute('data-size', 'md');
    expect(block('client')).toHaveAccessibleName('Client visit, Thursday Oct 22, 09:30 to 10:30');
    expect(block('client')).toHaveAccessibleDescription(/Enter/);
    expect(block('leave')).toHaveClass('sd-calendar__bar');
    expect(block('leave').style.gridColumn).toBe('4 / 6');
    expect(block('night')).toHaveTextContent('22:00 Night shift');
    expect(block('night')).toHaveAttribute('data-color', 'custom');
    expect(block('night').style.getPropertyValue('--sd-calendar-event-color')).toBe('rebeccapurple');
    expect(block('old')).toBeNull();
  });

  it('marks today, the time and the hours without work', async () => {
    await show({ holidays: [{ date: '2026/10/20', label: 'Founders day', type: 'off' }] });
    expect(column('2026/10/22')).toHaveAttribute('data-today', 'true');
    const now = column('2026/10/22').querySelector<HTMLElement>('.sd-calendar__now')!;
    expect(now.style.top).toContain('10.66');
    await act(() => vi.advanceTimersByTimeAsync(20 * 60_000));
    expect(now.style.top).toContain('* 11)');
    expect(column('2026/10/24')).toHaveAttribute('data-off', 'true');
    expect(column('2026/10/20')).toHaveAttribute('data-off', 'true');
    expect(document.querySelector('[data-holiday="off"]')).toHaveTextContent('Founders day');
    expect(column('2026/10/21').querySelectorAll('.sd-calendar__off')).toHaveLength(3);
    expect(document.querySelector('[data-zone]')).toHaveTextContent('GMT+7');
  });

  it('opens at the working day, and only when a time grid opens', async () => {
    const { update } = await show({ scrollTime: '10:00' });
    const scroller = document.querySelector('[data-region="scroller"]')!;
    expect(scroller.scrollTop).toBe(9.5 * 48);
    scroller.scrollTop = 0;
    await update({ date: '2026/11/05' });
    expect(scroller.scrollTop).toBe(0);
  });

  it('takes the defaults of the application, and a prop before them', async () => {
    const { update } = await show(
      {},
      {
        firstDayOfWeek: 0,
        workingHours: null,
        holidays: [{ date: '2026/10/19', label: 'Local day', type: 'off' }],
      },
    );
    expect(dates()[0]).toBe('2026/10/18');
    expect(document.querySelector('.sd-calendar__off')).toBeNull();
    expect(document.querySelector('.sd-calendar__holiday')).toHaveTextContent('Local day');
    await update({ firstDayOfWeek: 1, hideWeekends: true });
    expect(dates()).toEqual(WEEK.slice(0, 5));
  });

  it('draws a month with bars over several days, three lines a day and a button for the rest', async () => {
    await show({ view: 'month', holidays: [{ date: '2026/10/22', label: 'Team day', type: 'observance' }] });
    const cell = screen.getByRole('gridcell', { name: /^Thursday Oct 22, Team day, 4 events/ });
    expect(cell).toHaveAttribute('aria-current', 'date');
    expect(within(cell).getByRole('button', { name: '+3 more' })).toBeInTheDocument();
    const friday = screen.getByRole('gridcell', { name: /^Friday Oct 23/ });
    expect(friday.querySelectorAll('.sd-calendar__chip[data-bar]')).toHaveLength(3);
    expect(friday.querySelector('[data-event-id="leave"]')).toHaveAttribute('data-join-start', 'true');
    expect(screen.getByRole('gridcell', { name: /^Thursday Oct 1,/ })).not.toHaveAttribute(
      'data-out-of-month',
    );
    expect(screen.getByRole('gridcell', { name: /^Monday Sep 28/ })).toHaveAttribute('data-out-of-month');
  });

  it('shows the custom content of the application', async () => {
    const { update } = await show({
      renderEvent: ({ event, compact }) => `${event.data!.room}${compact ? '' : ' (large)'}`,
      renderDayCell: ({ date, events }) => `${date}: ${events.length}`,
      renderAgendaItem: ({ event }) => 'Room ' + event.data!.room,
      renderEmpty: ({ from }) => 'Nothing from ' + from,
    });
    expect(block('review')).toHaveTextContent('Orchid (large)');
    expect(seen('standup')).toBe('Lotus');
    await update({ view: 'month' });
    expect(screen.getByRole('gridcell', { name: /^Thursday Oct 22/ })).toHaveTextContent('2026/10/22: 4');
    await update({ view: 'agenda' });
    expect(block('client')).toHaveTextContent('Room Daisy');
    await update({ view: 'agenda', date: '2027/01/01' });
    expect(region()).toHaveTextContent('Nothing from 2027/01/01');
    await update({ view: 'agenda', date: '2027/01/01', renderEmpty: undefined });
    expect(region()).toHaveTextContent('No events in these 14 days.');
  });

  it('has names for tests, once for an event of several days', async () => {
    await show({ autoId: 'team', view: 'month' });
    expect(region()).toHaveAttribute('data-autoid', 'components-calendar-team');
    expect(document.querySelectorAll('[data-autoid="components-calendar-team-event-leave"]')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Next month' })).toHaveAttribute(
      'data-autoid',
      'components-calendar-team-next',
    );
  });
});

describe('SdCalendar and its data', () => {
  it('loads each range once, also in strict mode, and says which one it is', async () => {
    const onRangeChange = vi.fn();
    const option = calendarOption();
    const onLoad = vi.mocked(option.dataSource.onLoad);
    const { update } = await show({ option, onRangeChange });
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(onLoad.mock.lastCall![0]).toMatchObject({ from: '2026/10/19', to: '2026/10/25', view: 'week' });
    await click('Next week');
    expect(onLoad.mock.lastCall![0]).toMatchObject({ from: '2026/10/26', to: '2026/11/01' });
    expect(status()).toBe('Oct 26 – Nov 1, 2026');
    await click('Today');
    expect(onLoad).toHaveBeenCalledTimes(3);
    // Another day of the same week.
    await update({ date: '2026/10/20' });
    expect(onLoad).toHaveBeenCalledTimes(3);
    await update({ date: '2026/10/20', option: calendarOption() });
    expect(onRangeChange).toHaveBeenCalledTimes(3);
  });

  it('works in strict mode', async () => {
    fakeLayout();
    const option = calendarOption();
    render(
      <StrictMode>
        <SdCoreProvider configuration={{ language: 'en', timeZone: 'Asia/Ho_Chi_Minh' }}>
          <SdCalendar option={option} />
        </SdCoreProvider>
      </StrictMode>,
    );
    await flush();
    expect(block('client')).toBeVisible();
  });

  it('drops a late answer, and keeps the old events only for the same range', async () => {
    const calls: { args: SdCalendarLoadArgs; answer: ReturnType<typeof deferred<readonly Event[]>> }[] = [];
    const option: SdCalendarOption<Room> = {
      dataSource: {
        onLoad(args) {
          const answer = deferred<readonly Event[]>();
          calls.push({ args, answer });
          return answer.promise;
        },
      },
    };
    const { ref } = await show({ option });
    expect(document.querySelectorAll('.sd-calendar__skeleton')).toHaveLength(5);
    expect(screen.getByRole('progressbar')).toBeVisible();
    await click('Next week');
    expect(calls[0]!.args.signal.aborted).toBe(true);
    await act(async () => calls[0]!.answer.resolve(weekEvents()));
    expect(screen.getByRole('progressbar')).toBeVisible();
    await act(async () => calls[1]!.answer.resolve([]));
    expect(screen.queryByRole('progressbar')).toBeNull();
    await click('Previous week');
    expect(document.querySelector('.sd-calendar__skeleton')).toBeNull();
    await act(async () => calls[2]!.answer.resolve(weekEvents()));
    act(() => ref.reload());
    expect(block('client')).toBeVisible();
    expect(grid()).toHaveAttribute('aria-busy', 'true');
  });

  it('says when a load failed, and tries again', async () => {
    const onLoadError = vi.fn();
    const events = vi.fn<() => readonly Event[]>(weekEvents).mockImplementationOnce(() => {
      throw new Error('offline');
    });
    await show({ option: { dataSource: source(events) }, onLoadError });
    expect(onLoadError).toHaveBeenCalledWith(new Error('offline'));
    expect(status()).toBe('The calendar could not be loaded.');
    await click('Retry');
    expect(block('client')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('refuses events that share an id, and leaves out one without a readable time', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const [first] = weekEvents();
    const { update } = await show({ option: { dataSource: source(() => [first!, first!]) } });
    expect(region()).toHaveTextContent('The calendar data is invalid.');
    const broken = { ...first!, id: 'broken', start: 'soon' };
    await update({ option: { dataSource: source(() => [first!, broken]) } });
    expect(block('standup')).toBeVisible();
    expect(block('broken')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.lastCall![0]).toMatch(/^\[SdCalendar\].*broken/);
  });

  it('stays inside the bounds', async () => {
    await show({ minDate: '2026/10/20', maxDate: 'TODAY' });
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled();
    expect(column('2026/10/19')).toHaveAttribute('data-out-of-range', 'true');
    expect(column('2026/10/22')).not.toHaveAttribute('data-out-of-range');
    expect(column('2026/10/23')).toHaveAttribute('data-out-of-range', 'true');
  });
});

describe('SdCalendar selection', () => {
  it('selects with a click or Enter, and lets go with Escape or a press next to it', async () => {
    const onSelect = vi.fn();
    const onSelectedIdChange = vi.fn();
    await show({ onSelect, onSelectedIdChange });
    fireEvent.click(block('client'));
    expect(block('client')).toHaveAttribute('data-selected', 'true');
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'client' }));
    await key(block('client'), 'Escape');
    expect(onSelectedIdChange).toHaveBeenLastCalledWith(null);
    expect(grid()).toHaveFocus();
    await key(block('review'), 'Enter');
    expect(onSelectedIdChange).toHaveBeenLastCalledWith('review');
    press(column('2026/10/20'), at(1, 9));
    release(at(1, 9));
    expect(onSelectedIdChange).toHaveBeenLastCalledWith(null);
  });

  it('forgets an event that is not loaded any more, but not before the first load ended', async () => {
    const onSelectedIdChange = vi.fn();
    const answer = deferred<readonly Event[]>();
    const { update } = await show({
      option: { dataSource: source(() => answer.promise) },
      selectedId: 'client',
      onSelectedIdChange,
    });
    await act(async () => answer.resolve(weekEvents()));
    expect(onSelectedIdChange).not.toHaveBeenCalled();
    expect(block('client')).toHaveAttribute('data-selected', 'true');
    await update({ selectedId: 'client', option: { dataSource: source(() => []) } });
    expect(onSelectedIdChange).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('does nothing while disabled, and still goes to other weeks', async () => {
    const onSelect = vi.fn();
    const create = { onCreate: vi.fn() };
    await show({ option: calendarOption({ create }), disabled: true, onSelect });
    expect(block('client')).toHaveAttribute('tabindex', '-1');
    fireEvent.click(block('client'));
    press(column('2026/10/20'), at(1, 9));
    release(at(1, 9));
    await flush();
    expect(onSelect).not.toHaveBeenCalled();
    expect(create.onCreate).not.toHaveBeenCalled();
    await click('Next week');
    expect(dates()[0]).toBe('2026/10/26');
  });
});

describe('SdCalendar creates', () => {
  const created: Event = {
    id: 'new',
    title: 'New one',
    start: '2026/10/20 09:00:00',
    end: '2026/10/20 09:30:00',
  };

  it('one slot with a click, and what was swept over', async () => {
    const answer = deferred<Event | void>();
    const onCreate = vi.fn((args: SdCalendarCreateArgs) => (void args, answer.promise));
    const onSelectedIdChange = vi.fn();
    await show({ option: calendarOption({ create: { onCreate } }), onSelectedIdChange });
    press(column('2026/10/20'), at(1, 9.2));
    release(at(1, 9.2));
    await flush();
    expect(onCreate.mock.lastCall![0]).toMatchObject({
      start: '2026/10/20 09:00:00',
      end: '2026/10/20 09:30:00',
      allDay: false,
    });
    expect(ghost()).toHaveAttribute('data-pending', 'true');
    expect(ghost()).toHaveTextContent('09:00 – 09:30');
    // One at a time.
    press(column('2026/10/21'), at(2, 9));
    release(at(2, 9));
    expect(onCreate).toHaveBeenCalledTimes(1);
    await act(async () => answer.resolve(created));
    expect(ghost()).toBeNull();
    expect(block('new')).toHaveAttribute('data-selected', 'true');
    expect(onSelectedIdChange).toHaveBeenLastCalledWith('new');

    press(column('2026/10/21'), at(2, 9.2));
    moveTo(at(2, 10.7));
    expect(ghost()).toHaveTextContent('09:00 – 11:00');
    release(at(2, 10.7));
    await flush();
    expect(onCreate.mock.lastCall![0]).toMatchObject({ end: '2026/10/21 11:00:00' });
  });

  it('not with Escape, not where creatable refuses, and not outside the bounds', async () => {
    const onCreate = vi.fn();
    const creatable = ({ start }: { start: string }) => !start.startsWith('2026/10/21');
    await show({ option: calendarOption({ create: { onCreate, creatable } }), minDate: '2026/10/20' });
    press(column('2026/10/20'), at(1, 9));
    moveTo(at(1, 11));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    release(at(1, 11));
    expect(ghost()).toBeNull();
    press(column('2026/10/21'), at(2, 9));
    moveTo(at(2, 11));
    expect(ghost()).toHaveAttribute('data-blocked', 'true');
    expect(grid()).toHaveAttribute('data-blocked', 'true');
    release(at(2, 11));
    press(column('2026/10/19'), at(0, 9));
    release(at(0, 9));
    await flush();
    expect(status()).toBe('Outside the allowed range.');
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('says when it failed', async () => {
    const onCreate = vi.fn().mockRejectedValue(new Error('no'));
    await show({ option: calendarOption({ create: { onCreate } }) });
    press(column('2026/10/20'), at(1, 9));
    release(at(1, 9));
    await flush();
    expect(region()).toHaveTextContent('The event could not be created.');
    expect(document.querySelector('[data-band]')).toHaveTextContent('The event could not be created.');
    await click('Dismiss');
    expect(document.querySelector('[data-band]')).toBeNull();
  });

  it('with the arrow keys and Enter', async () => {
    const onCreate = vi.fn();
    await show({ option: calendarOption({ create: { onCreate } }) });
    const slot = () => document.getElementById(grid().getAttribute('aria-activedescendant')!);
    act(() => grid().focus());
    expect(slot()).toHaveAccessibleName('Thursday Oct 22, 08:00');
    await key(grid(), 'ArrowDown');
    expect(slot()).toHaveAccessibleName('Thursday Oct 22, 08:30');
    expect(status()).toBe('Thursday Oct 22, 08:30');
    await key(grid(), 'End');
    expect(slot()).toHaveAccessibleName('Thursday Oct 22, 17:00');
    await key(grid(), 'ArrowRight');
    await key(grid(), 'Enter');
    expect(onCreate.mock.lastCall![0]).toMatchObject({ start: '2026/10/23 17:00:00' });
    for (let step = 0; step < 3; step++) await key(grid(), 'ArrowRight');
    expect(dates()[0]).toBe('2026/10/26');
    expect(slot()).toHaveAccessibleName('Monday Oct 26, 17:00');
    await key(grid(), 'PageUp');
    expect(slot()).toHaveAccessibleName('Monday Oct 19, 17:00');
    await key(grid(), 't');
    expect(slot()).toHaveAccessibleName('Thursday Oct 22, 17:00');
  });
});

describe('SdCalendar moves', () => {
  type Request = SdCalendarMoveRequest<Room>;
  type Answer = boolean | 'cancel' | void;
  const moving = (answer: (request: Request) => Answer | Promise<Answer> = () => true) => {
    const onMove = vi.fn(answer);
    return { onMove, option: calendarOption({ move: { onMove } }) };
  };

  it('an event with the mouse, after a few pixels, and shows where it goes', async () => {
    const answer = deferred<Answer>();
    const { option, onMove } = moving(() => answer.promise);
    const done = vi.fn();
    const onSelect = vi.fn();
    await show({ option, onMove: done, onSelect });
    press(block('client'), at(THURSDAY, 10));
    moveTo({ ...at(THURSDAY, 10), x: at(THURSDAY, 10).x + 3 });
    expect(proposal()).toBeNull();
    moveTo(at(1, 12));
    expect(proposal()).toHaveTextContent('Client visit11:30 – 12:30');
    expect(column('2026/10/20')).toContainElement(proposal());
    expect(block('client')).toHaveAttribute('data-dragging', 'true');
    release(at(1, 12));
    fireEvent.click(block('client'));
    expect(onSelect).not.toHaveBeenCalled();
    await flush();
    expect(onMove.mock.lastCall![0]).toMatchObject({
      event: { id: 'client' },
      from: { start: '2026/10/22 09:30:00' },
      to: { start: '2026/10/20 11:30:00', end: '2026/10/20 12:30:00', allDay: false },
      source: 'drag',
      scope: null,
    });
    expect(column('2026/10/20')).toContainElement(block('client'));
    expect(block('client')).toHaveAttribute('data-pending', 'true');
    expect(status()).toBe('Saving Client visit');
    await act(async () => answer.resolve(true));
    expect(block('client')).not.toHaveAttribute('data-pending');
    expect(column('2026/10/20')).toContainElement(block('client'));
    expect(status()).toBe('Moved Client visit to Tuesday Oct 20, 11:30');
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('nothing with Escape, outside the grid, or to where it was', async () => {
    const { option, onMove } = moving();
    await show({ option });
    press(block('client'), at(THURSDAY, 10));
    moveTo(at(1, 12));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(proposal()).toBeNull();
    release(at(1, 12));
    press(block('client'), at(THURSDAY, 10));
    moveTo({ x: 900, y: 500 });
    expect(proposal()).toBeNull();
    release({ x: 900, y: 500 });
    drag(block('client'), at(THURSDAY, 10), { ...at(THURSDAY, 10), y: at(THURSDAY, 10).y + 5 });
    await flush();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('with a finger that rested, and scrolls with one that did not', async () => {
    const { option, onMove } = moving();
    await show({ option });
    press(block('client'), at(THURSDAY, 10), 'touch');
    moveTo(at(1, 12), 'touch');
    release(at(1, 12), 'touch');
    expect(proposal()).toBeNull();
    press(block('client'), at(THURSDAY, 10), 'touch');
    act(() => void vi.advanceTimersByTime(400));
    expect(proposal()).toHaveTextContent('09:30 – 10:30');
    moveTo(at(1, 12), 'touch');
    release(at(1, 12), 'touch');
    await flush();
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('goes back when it was refused, and says why', async () => {
    const { option } = moving(() => false);
    const onMoveError = vi.fn();
    const { ref } = await show({ option, onMoveError });
    let answer: boolean | undefined;
    await act(async () => (answer = await ref.move('client', { start: '2026/10/20 08:00' })));
    expect(answer).toBe(false);
    expect(column('2026/10/22')).toContainElement(block('client'));
    expect(block('client')).toHaveAttribute('data-failed', 'true');
    expect(region()).toHaveTextContent('The event could not be moved.');
    expect(onMoveError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ reason: 'rejected' }));
  });

  it('with a method, which answers whether it was accepted', async () => {
    const { option, onMove } = moving((request) => {
      if (request.to.start.startsWith('2026/10/21')) throw new Error('no');
      return request.to.start.startsWith('2026/10/19') ? 'cancel' : undefined;
    });
    const onMoveError = vi.fn();
    const { ref } = await show({ option, onMoveError, maxDate: '2026/10/30' });
    const move = async (id: string, start: string) => {
      let answer: boolean | undefined;
      await act(async () => (answer = await ref.move(id, { start })));
      return answer;
    };
    expect(await move('client', '2026/10/20 08:00')).toBe(true);
    expect(onMove.mock.lastCall![0].source).toBe('api');
    expect(await move('client', '2026/10/20 08:00')).toBe(false);
    expect(await move('nobody', '2026/10/20 08:00')).toBe(false);
    expect(await move('client', '2026/11/05 08:00')).toBe(false);
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(await move('client', '2026/10/19 08:00')).toBe(false);
    expect(status()).toBe('Change cancelled');
    expect(onMoveError).not.toHaveBeenCalled();
    expect(await move('client', '2026/10/21 08:00')).toBe(false);
    expect(onMoveError).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'error', error: new Error('no') }),
    );
  });

  it('with Alt and the arrow keys, and gives the focus back', async () => {
    const { option, onMove } = moving();
    await show({ option });
    act(() => block('client').focus());
    await key(block('client'), 'ArrowRight', { altKey: true });
    expect(onMove.mock.lastCall![0]).toMatchObject({
      to: { start: '2026/10/23 09:30:00' },
      source: 'keyboard',
    });
    expect(block('client')).toHaveFocus();
    await key(block('client'), 'ArrowDown', { altKey: true });
    expect(onMove.mock.lastCall![0].to.start).toBe('2026/10/23 09:45:00');
    await key(block('client'), 'ArrowDown', { altKey: true, shiftKey: true });
    expect(onMove.mock.lastCall![0]).toMatchObject({
      to: { start: '2026/10/23 09:45:00', end: '2026/10/23 11:00:00' },
      source: 'resize',
    });
    expect(status()).toBe('Changed Client visit to 09:45 – 11:00');
    // A bar only goes to other days.
    act(() => block('leave').focus());
    await key(block('leave'), 'ArrowDown', { altKey: true });
    expect(onMove).toHaveBeenCalledTimes(3);
    await key(block('leave'), 'ArrowLeft', { altKey: true });
    expect(onMove.mock.lastCall![0].to).toEqual({ start: '2026/10/21', end: '2026/10/22', allDay: true });
  });

  it('the end of an event by its edge, to 15 minutes or more', async () => {
    const { option, onMove } = moving();
    await show({ option });
    const edge = block('client').querySelector('[data-resize-handle]')!;
    press(edge, at(THURSDAY, 10.5));
    moveTo(at(THURSDAY, 12));
    expect(block('client')).toHaveTextContent('09:30 – 12:00');
    release(at(THURSDAY, 12));
    await flush();
    expect(onMove.mock.lastCall![0]).toMatchObject({
      to: { end: '2026/10/22 12:00:00' },
      source: 'resize',
    });
    drag(block('client').querySelector('[data-resize-handle]')!, at(THURSDAY, 12), at(THURSDAY, 3));
    await flush();
    expect(onMove.mock.lastCall![0].to.end).toBe('2026/10/22 09:45:00');
  });

  it('asks which ones of a series, and reloads after a change of more than one', async () => {
    const { option, onMove } = moving();
    const series = weekEvents().map((event) =>
      event.id === 'client'
        ? { ...event, occurrence: { seriesId: 'weekly', originalStart: '2026/10/22' } }
        : event,
    );
    const { onLoad } = (option.dataSource = source(() => series));
    await show({ option });
    expect(block('client')).toHaveAccessibleName(/, repeats$/);
    drag(block('client'), at(THURSDAY, 10), at(1, 12));
    await flush();
    const question = screen.getByRole('alertdialog', {
      name: '“Client visit” repeats. Apply the change to:',
    });
    expect(within(question).getByRole('button', { name: 'This event' })).toHaveFocus();
    expect(column('2026/10/20')).toContainElement(block('client'));
    await key(question, 'Escape');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onMove).not.toHaveBeenCalled();
    expect(block('client')).toHaveFocus();
    expect(status()).toBe('Change cancelled');

    drag(block('client'), at(THURSDAY, 10), at(1, 12));
    await flush();
    await click('This and following events');
    expect(onMove.mock.lastCall![0].scope).toBe('following');
    expect(onLoad).toHaveBeenCalledTimes(2);
  });

  it('gives a move up when the week or the source changes, or the calendar is locked', async () => {
    const { option, onMove } = moving(() => new Promise<boolean>(() => undefined));
    const { ref, update } = await show({ option });
    const start = () => act(async () => void ref.move('client', { start: '2026/10/20 08:00' }));
    const signal = () => onMove.mock.lastCall![0].signal;
    await start();
    expect(signal().aborted).toBe(false);
    await update({ readonly: true });
    expect(signal().aborted).toBe(true);
    expect(column('2026/10/22')).toContainElement(block('client'));
    await start();
    expect(onMove).toHaveBeenCalledTimes(1);
    await update({});
    await start();
    expect(onMove).toHaveBeenCalledTimes(2);
    await click('Next week');
    expect(signal().aborted).toBe(true);
  });

  it('only what movable allows', async () => {
    const onMove = vi.fn();
    const movable = ({ id }: Event) => id !== 'client';
    await show({ option: calendarOption({ move: { movable, onMove } }) });
    expect(block('client')).not.toHaveAttribute('data-movable');
    expect(block('review')).toHaveAttribute('data-movable', 'true');
    await key(block('client'), 'ArrowRight', { altKey: true });
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe('SdCalendar without much room', () => {
  it('draws a week as a day with the days above it, and loads only that day', async () => {
    const option = calendarOption();
    const { resize } = await show({ option }, undefined, 380);
    expect(option.dataSource.onLoad).toHaveBeenCalledTimes(1);
    expect(vi.mocked(option.dataSource.onLoad).mock.lastCall![0]).toMatchObject({ view: 'day' });
    expect(dates()).toEqual(['2026/10/22']);
    expect(title()).toBe('October 2026');
    expect(screen.queryByRole('button', { name: 'Week' })).toBeNull();
    const strip = document.querySelector<HTMLElement>('.sd-calendar__strip')!;
    expect(within(strip).getAllByRole('button')).toHaveLength(7);
    expect(within(strip).getByRole('button', { current: 'date' })).toHaveAccessibleName('Thursday Oct 22');
    fireEvent.click(within(strip).getByRole('button', { name: 'Tuesday Oct 20' }));
    await flush();
    expect(dates()).toEqual(['2026/10/20']);
    resize(900);
    await flush();
    expect(dates()).toEqual(WEEK);
  });

  it('goes to the next day and the next week with a swipe', async () => {
    await show({}, undefined, 380);
    press(column('2026/10/22'), { x: 90, y: 300 }, 'touch');
    moveTo({ x: 20, y: 305 }, 'touch');
    release({ x: 20, y: 305 }, 'touch');
    await flush();
    expect(dates()).toEqual(['2026/10/23']);
    press(document.querySelector('.sd-calendar__strip-day')!, { x: 90, y: 60 }, 'touch');
    release({ x: 170, y: 62 }, 'touch');
    await flush();
    expect(dates()).toEqual(['2026/10/16']);
  });

  it('draws dots in the month', async () => {
    await show({ view: 'month' }, undefined, 380);
    const cell = screen.getByRole('gridcell', { name: /^Thursday Oct 22/ });
    expect(cell.querySelectorAll('.sd-calendar__cell-dot')).toHaveLength(3);
    expect(cell.querySelector('.sd-calendar__chip')).toBeNull();
  });
});

describe('SdCalendar month keys', () => {
  it('go from day to day, over hidden weekends, and to other months', async () => {
    await show({ hideWeekends: true });
    await click('Month');
    const focused = () => (document.activeElement as HTMLElement).dataset.date;
    act(() => screen.getByRole('gridcell', { name: /^Thursday Oct 22/ }).focus());
    const go = (name: string, more?: object) => key(document.activeElement!, name, more);
    await go('ArrowRight');
    await go('ArrowRight');
    expect(focused()).toBe('2026/10/26');
    await go('End');
    expect(focused()).toBe('2026/10/30');
    await go('PageDown');
    expect(focused()).toBe('2026/11/30');
    expect(title()).toBe('November 2026');
    await go('ArrowUp');
    expect(focused()).toBe('2026/11/23');
    await go('Enter');
    expect(region()).toHaveAttribute('data-view', 'day');
    expect(dates()).toEqual(['2026/11/23']);
  });
});
