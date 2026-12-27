import '@testing-library/jest-dom/vitest';
import { StrictMode, useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import {
  SdTimeline,
  type SdTimelineItem,
  type SdTimelineLoadArgs,
  type SdTimelineLoadResult,
  type SdTimelineOption,
  type SdTimelineProps,
  type SdTimelineRef,
} from '../index.js';

// 10:30 in the zone of the tests.
const NOW = Date.parse('2026-11-08T03:30:00Z');
const items: SdTimelineItem<{ ref: string }>[] = [
  {
    id: 'c1',
    at: '2026-11-08T03:20:00Z',
    actor: { name: 'Lee Minh' },
    source: 'Web',
    content: { layout: 'comment', data: { text: 'The customer wants it\nin the afternoon.', edited: true } },
    data: { ref: 'dto-c1' },
  },
  {
    id: 'ch1',
    at: '2026-11-08T01:00:00Z',
    content: {
      layout: 'change',
      data: {
        title: 'updated the order',
        changes: [
          { label: 'Note', from: 'morning', to: 'afternoon' },
          { label: 'Voucher', from: 'SALE10', to: null },
          { label: 'Weight', from: 1.5, to: 12000 },
          { label: 'Status', from: { badge: { title: 'Draft' } }, to: { badge: { title: 'Waiting' } } },
          { label: 'Shop', to: 'North' },
        ],
      },
    },
  },
  {
    id: 'e1',
    at: '2026-11-07T09:00:00Z',
    actor: { name: 'An' },
    color: 'primary',
    icon: 'send',
    content: {
      layout: 'event',
      data: { title: 'asked for approval', note: 'It is urgent', badge: { title: 'Sent', color: 'info' } },
    },
  },
  {
    id: 'e2',
    at: '2026-10-01T08:00:00Z',
    content: { layout: 'event', data: { title: 'created the order' } },
  },
];
const wrap = (props: SdTimelineProps<never> | SdTimelineProps<{ ref: string }>) => (
  <SdCoreProvider configuration={{ language: 'en', timeZone: 'Asia/Ho_Chi_Minh' }}>
    <SdTimeline {...(props as SdTimelineProps)} />
  </SdCoreProvider>
);
const show = (props: SdTimelineProps<{ ref: string }> = {}) => {
  const view = render(wrap({ items, ...props }));
  return {
    ...view,
    update: (next: SdTimelineProps<{ ref: string }>) => view.rerender(wrap({ items, ...next })),
  };
};
const region = () => screen.getByRole('region');
const entry = (name: RegExp) => screen.getByRole('article', { name });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('SdTimeline with items', () => {
  it('names the region and says of each entry who did what and when', () => {
    show({ autoId: 'order' });
    expect(region()).toHaveAccessibleName('Activity');
    expect(region()).toHaveAttribute('data-autoid', 'components-timeline-order');
    expect(screen.getAllByRole('article').map((node) => node.getAttribute('aria-label'))).toEqual([
      'Comment by Lee Minh, 10:20 08/11/2026',
      'updated the order, 08:00 08/11/2026',
      'An, asked for approval, Sent, 16:00 07/11/2026',
      'created the order, 15:00 01/10/2026',
    ]);
    const time = within(entry(/^Comment/)).getByText('10 min ago');
    expect(time).toHaveAttribute('datetime', '2026-11-08T03:20:00.000Z');
    expect(time).toHaveAttribute('title', '10:20 08/11/2026 (GMT+7)');
  });

  it('puts a heading above each day, at the level that the page needs', () => {
    const view = show();
    const days = () => screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent);
    expect(days()).toEqual(['Today', 'Yesterday', '01/10/2026']);
    view.update({ headingLevel: 2 });
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBe(3);
  });

  it('shows the whole date and a second line without days', () => {
    show({ groupBy: 'none' });
    expect(screen.queryByRole('heading')).toBeNull();
    expect(entry(/^Comment/)).toHaveTextContent('commentedLee Minh ·10:20 08/11/2026· edited· Web');
  });

  it('reads the times again while they change, and the days at midnight', () => {
    show({ items: [items[0]!] });
    act(() => void vi.advanceTimersByTime(60_000));
    expect(screen.getByText('11 min ago')).toBeVisible();
    act(() => void vi.advanceTimersByTime(60 * 60_000));
    act(() => void vi.advanceTimersByTime(60_000));
    expect(screen.getByText('10:20')).toBeVisible();
    act(() => void vi.advanceTimersByTime(13 * 60 * 60_000));
    expect(screen.getByRole('heading')).toHaveTextContent('Yesterday');
  });

  it('counts the time of a new entry from when it came, not from when the page opened', () => {
    const view = show();
    vi.setSystemTime(NOW + 5 * 60_000);
    const added = { ...items[0]!, id: 'c2', at: NOW + 5 * 60_000 - 1000 };
    view.update({ items: [added, ...items] });
    expect(screen.getByText('just now')).toBeVisible();
    expect(screen.getByText('15 min ago')).toBeVisible();
  });

  it('keeps the entries of an unreadable date and shows a dash for it', () => {
    show({ items: [items[1]!, { ...items[3]!, at: 'soon' }] });
    expect(entry(/^created the order, —$/)).toHaveTextContent('—');
    expect(screen.getAllByRole('heading').length).toBe(1);
  });

  it('shows old and new values: a dash for nothing, badges, and numbers with their decimals', () => {
    show();
    const change = entry(/^updated/);
    expect(
      within(change)
        .getAllByRole('term')
        .map((node) => node.textContent),
    ).toEqual(['Note', 'Voucher', 'Weight']);
    const values = () => within(change).getAllByRole('definition');
    expect(values()[0]!.querySelector('del')).toHaveTextContent('morning');
    expect(values()[1]).toHaveTextContent('SALE10—');
    expect(values()[2]).toHaveTextContent('1.512,000');
    press('+2 more changes');
    expect(values().length).toBe(5);
    expect(values()[3]!.querySelectorAll('.sd-badge').length).toBe(2);
    press('Show less');
    expect(values().length).toBe(3);
  });

  it('frames only what people wrote, and leaves out the source where there is little room', () => {
    const view = show();
    expect(entry(/^Comment/).querySelector('.sd-timeline__comment')).toHaveTextContent(
      'The customer wants it',
    );
    expect(entry(/^An/).querySelector('.sd-timeline__comment')).toBeNull();
    expect(entry(/^An/)).toHaveTextContent('It is urgent');
    expect(entry(/^Comment/)).toHaveTextContent('· edited');
    expect(screen.getByText('· Web')).toBeVisible();
    view.update({ size: 'sm' });
    expect(screen.queryByText('· Web')).toBeNull();
    expect(region()).toHaveAttribute('data-size', 'sm');
  });

  it('marks an entry with the picture of the actor, or with the icon of what happened', () => {
    show({ items: [items[0]!, { ...items[2]!, actor: undefined }, items[3]!] });
    const marker = (name: RegExp) => entry(name).querySelector('.sd-timeline__marker')!;
    expect(marker(/^Comment/)).toHaveTextContent('LM');
    expect(marker(/^asked/)).toHaveAttribute('data-color', 'primary');
    expect(marker(/^asked/).querySelector('svg')).toBeInTheDocument();
    expect(marker(/^created/)).toHaveAttribute('data-color', 'neutral');
  });

  it('folds only a text that is longer than its three lines', () => {
    const high = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (
      this: Element,
    ) {
      return this.textContent.startsWith('The customer') ? 100 : 60;
    });
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(60);
    show();
    expect(screen.getAllByRole('button', { name: 'Show more' }).length).toBe(1);
    press('Show more');
    expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');
    high.mockRestore();
  });

  it('lets the application draw the body, the actions and the empty state', () => {
    const view = show({
      renderContent: (item) => <em>{item.data?.ref ?? item.id}</em>,
      renderActions: (item) => <button type="button">Edit {item.id}</button>,
    });
    expect(entry(/^Comment/)).toHaveTextContent('dto-c1');
    expect(entry(/^Comment/)).not.toHaveTextContent('The customer');
    expect(within(entry(/^An/)).getByRole('button', { name: 'Edit e1' })).toBeInTheDocument();
    view.update({ items: [] });
    expect(screen.getByText('No activity yet.')).toBeVisible();
    view.update({ items: [], emptyText: 'Nobody wrote' });
    expect(screen.getByText('Nobody wrote')).toBeVisible();
    view.update({ items: [], renderEmpty: () => <strong>Write first</strong> });
    expect(screen.getByText('Write first')).toBeVisible();
    expect(screen.queryByText('No activity yet.')).toBeNull();
  });
});

interface Request {
  args: SdTimelineLoadArgs;
  answer: (count: number, nextCursor: string | null) => Promise<void>;
  fail: () => Promise<void>;
}
/** A backend that answers when the test says so. Entries are named after their request: 1.0, 1.1, 2.0… */
function backend(option: Partial<SdTimelineOption<{ ref: string }>> = {}) {
  const requests: Request[] = [];
  const given: SdTimelineOption<{ ref: string }> = {
    ...option,
    dataSource: {
      onLoad: (args) =>
        new Promise<SdTimelineLoadResult<{ ref: string }>>((resolve, reject) => {
          const number = requests.length + 1;
          requests.push({
            args,
            answer: (count, nextCursor) =>
              act(async () =>
                resolve({
                  items: Array.from({ length: count }, (_, index) => ({
                    id: `${number}.${index}`,
                    at: '2026-11-08T01:00:00Z',
                    content: { layout: 'event', data: { title: `${number}.${index}` } },
                  })),
                  nextCursor,
                }),
              ),
            fail: () => act(async () => reject(new Error('down'))),
          });
        }),
    },
  };
  return { requests, option: given };
}
const titles = () =>
  screen.queryAllByRole('article').map((node) => node.getAttribute('aria-label')!.split(',')[0]);

describe('SdTimeline with a data source', () => {
  it('shows a sketch, then the first page and a button for the next one', async () => {
    const { requests, option } = backend({ pageSize: 2 });
    render(wrap({ option }));
    expect(region()).toHaveAttribute('aria-busy', 'true');
    expect(document.querySelectorAll('.sd-timeline__skeleton').length).toBe(3);
    expect(screen.queryByText('No activity yet.')).toBeNull();
    expect(requests[0]!.args).toMatchObject({ cursor: null, pageSize: 2 });
    await requests[0]!.answer(2, 'next');
    expect(region()).not.toHaveAttribute('aria-busy');
    const more = screen.getByRole('button', { name: 'Show 2 more' });
    more.focus();
    fireEvent.click(more);
    expect(requests[1]!.args.cursor).toBe('next');
    // The button stays, so the focus does too, and a second press does nothing.
    expect(more).toHaveFocus();
    expect(more).toHaveTextContent('Loading…');
    fireEvent.click(more);
    expect(requests.length).toBe(2);
    await requests[1]!.answer(1, null);
    expect(titles()).toEqual(['1.0', '1.1', '2.0']);
    expect(screen.getAllByRole('heading').length).toBe(1);
    expect(screen.queryByRole('button')).toBeNull();
    expect(entry(/^2\.0/)).toHaveFocus();
  });

  it('says that the first page failed, and tries again', async () => {
    const { requests, option } = backend();
    const onLoadError = vi.fn();
    render(wrap({ option, onLoadError }));
    expect(requests[0]!.args.pageSize).toBe(20);
    await requests[0]!.fail();
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load activity.");
    expect(onLoadError).toHaveBeenCalledWith(new Error('down'));
    press('Retry');
    expect(region()).toHaveFocus();
    await requests[1]!.answer(0, null);
    expect(screen.getByText('No activity yet.')).toBeVisible();
  });

  it('keeps the entries when a later page fails, and asks for the same page again', async () => {
    const { requests, option } = backend();
    render(wrap({ option }));
    await requests[0]!.answer(1, 'next');
    press('Show 20 more');
    await requests[1]!.fail();
    expect(titles()).toEqual(['1.0']);
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load more.");
    press('Retry');
    expect(requests[2]!.args.cursor).toBe('next');
  });

  it('reads everything again on reload, cancels the running load and ignores its late answer', async () => {
    const { requests, option } = backend();
    const ref = { current: null as SdTimelineRef | null };
    render(wrap({ option, ref }));
    act(() => ref.current!.reload());
    expect(requests[0]!.args.signal.aborted).toBe(true);
    await requests[0]!.answer(1, null);
    expect(titles()).toEqual([]);
    await requests[1]!.answer(2, null);
    act(() => ref.current!.reload());
    expect(titles()).toEqual(['2.0', '2.1']);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    // The old entries are not the newest ones, and the user hears of it.
    await requests[2]!.fail();
    expect(titles()).toEqual(['2.0', '2.1']);
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load activity.");
  });

  it('starts over with another option, and stops with the page', async () => {
    const first = backend();
    const second = backend();
    let next!: () => void;
    function Page() {
      const [option, set] = useState(first.option);
      next = () => set(second.option);
      return wrap({ option });
    }
    const view = render(
      <StrictMode>
        <Page />
      </StrictMode>,
    );
    expect(first.requests.map(({ args }) => args.signal.aborted)).toEqual([true, false]);
    await first.requests[1]!.answer(1, null);
    expect(titles()).toEqual(['2.0']);
    act(next);
    expect(titles()).toEqual([]);
    view.unmount();
    expect(second.requests.every(({ args }) => args.signal.aborted)).toBe(true);
  });

  it('loads the next page by itself when the end comes near, also when a page was short', async () => {
    const seen: { call: (entries: { isIntersecting: boolean }[]) => void; live: boolean }[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        readonly own;
        constructor(call: (entries: { isIntersecting: boolean }[]) => void) {
          this.own = { call, live: true };
          seen.push(this.own);
        }
        observe() {}
        disconnect() {
          this.own.live = false;
        }
      },
    );
    const { requests, option } = backend({ loadMore: 'auto' });
    render(wrap({ option }));
    await requests[0]!.answer(1, 'a');
    const reach = () =>
      act(() => seen.filter(({ live }) => live).forEach(({ call }) => call([{ isIntersecting: true }])));
    reach();
    expect(requests[1]!.args.cursor).toBe('a');
    await requests[1]!.answer(1, 'b');
    reach();
    expect(requests[2]!.args.cursor).toBe('b');
    await requests[2]!.fail();
    // It does not try a failed page again and again.
    expect(seen.filter(({ live }) => live)).toEqual([]);
  });
});
