import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PageLoader, isNamed, pageSizeOf, type LoadedPage, type PageRequest } from './page-loader.js';

interface Item {
  readonly id: string;
  readonly title: string;
}
type Page = LoadedPage<Item>;

const item = (id: string): Item => ({ id, title: 'Item ' + id });
const settle = () => new Promise((done) => setTimeout(done));

const onError = vi.fn();
const warn = vi.fn();
let loader: PageLoader<Item>;
const ids = () => loader.state.value.items.map(({ id }) => id);

/** Pages that are answered by hand. */
function paged() {
  const calls: { request: PageRequest; answer: (page: Page) => void; fail: (error: unknown) => void }[] = [];
  const onLoad = (request: PageRequest) =>
    new Promise<Page>((answer, fail) => void calls.push({ request, answer, fail }));
  return { calls, source: { pageSize: 2, onLoad } };
}

beforeEach(() => {
  onError.mockReset();
  warn.mockReset();
  loader = new PageLoader<Item>({ onError, warn });
});

describe('a list that comes in pages', () => {
  it('loads the first page, and then one after the other', async () => {
    const { calls, source } = paged();
    loader.load(source, ' tea ');
    expect(loader.state.value).toMatchObject({ status: 'loading', loaded: false, keyword: ' tea ' });
    expect(calls[0]!.request).toMatchObject({ cursor: null, pageSize: 2, keyword: 'tea' });
    calls[0]!.answer({ items: [item('a'), item('b')], nextCursor: 'two', total: 3 });
    await settle();
    expect(loader.state.value).toMatchObject({ status: 'idle', loaded: true, nextCursor: 'two', total: 3 });
    loader.more();
    loader.more();
    expect(loader.state.value.status).toBe('loading-more');
    expect(calls).toHaveLength(2);
    expect(calls[1]!.request.cursor).toBe('two');
    calls[1]!.answer({ items: [item('b'), item('c')], nextCursor: null });
    await settle();
    expect(ids()).toEqual(['a', 'b', 'c']);
    expect(loader.state.value.total).toBe(3);
    expect(warn).toHaveBeenCalledExactlyOnceWith('A second entry with the id "b" was left out.');
    loader.more();
    expect(calls).toHaveLength(2);
  });

  it('keeps what is there while it loads again, and drops a late answer', async () => {
    const { calls, source } = paged();
    loader.load(source, '');
    calls[0]!.answer({ items: [item('a')], nextCursor: null });
    await settle();
    loader.load(source, 'x');
    loader.load(source, 'y');
    expect(calls[1]!.request.signal.aborted).toBe(true);
    expect(ids()).toEqual(['a']);
    calls[2]!.answer({ items: [item('y')], nextCursor: null });
    calls[1]!.answer({ items: [item('x')], nextCursor: null });
    await settle();
    expect(ids()).toEqual(['y']);
    expect(loader.state.value).toMatchObject({ keyword: 'y', generation: 3 });
  });

  it('asks again for the page that failed', async () => {
    const { calls, source } = paged();
    loader.load(source, '');
    calls[0]!.fail(new Error('offline'));
    await settle();
    expect(loader.state.value).toMatchObject({ status: 'error', loaded: false });
    expect(onError).toHaveBeenCalledExactlyOnceWith(new Error('offline'));
    loader.more();
    calls[1]!.answer({ items: [item('a')], nextCursor: 'two' });
    await settle();
    loader.more();
    calls[2]!.fail(new Error('again'));
    await settle();
    expect(loader.state.value).toMatchObject({ status: 'error', loaded: true, nextCursor: 'two' });
    loader.more();
    expect(calls[3]!.request.cursor).toBe('two');
    expect(ids()).toEqual(['a']);
  });

  it('takes an answer that is no page for an error', async () => {
    loader.load({ onLoad: () => null as unknown as Page }, '');
    await settle();
    expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(TypeError));
  });

  it('leaves out what has no name, and what the owner refuses', async () => {
    loader = new PageLoader<Item>({ onError, warn, refuses: ({ id }) => id === 'foreign' });
    const items = [item('a'), { id: ' ', title: 'B' }, null as unknown as Item, item('foreign')];
    loader.load({ onLoad: () => ({ items, nextCursor: null }) }, '');
    await settle();
    expect(ids()).toEqual(['a']);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('changes without a load, and counts along', async () => {
    loader.load({ onLoad: () => ({ items: [item('a'), item('b')], nextCursor: 'x', total: 10 }) }, '');
    await settle();
    loader.change((items) => items.slice(1));
    expect(loader.state.value).toMatchObject({ items: [item('b')], total: 9 });
    loader.change((items) => [item('c'), ...items]);
    expect(ids()).toEqual(['c', 'b']);
    expect(loader.state.value.total).toBe(10);
  });

  it('stops, and forgets', async () => {
    const { calls, source } = paged();
    loader.load(source, '');
    loader.abort();
    expect(loader.state.value.status).toBe('idle');
    calls[0]!.fail(new Error('late'));
    await settle();
    expect(onError).not.toHaveBeenCalled();
    loader.reset();
    expect(loader.state.value).toMatchObject({ items: [], loaded: false, generation: 0 });
    loader.more();
    expect(calls).toHaveLength(1);
  });

  it('has 20 items on a page unless a whole number says otherwise', () => {
    expect([undefined, 0, 2.5, -1, 5].map(pageSizeOf)).toEqual([20, 20, 20, 20, 5]);
    expect([null, 'a', { id: 'a' }, { id: 'a', title: ' ' }, item('a')].map(isNamed)).toEqual([
      ...[false, false, false, false, true],
    ]);
  });
});
