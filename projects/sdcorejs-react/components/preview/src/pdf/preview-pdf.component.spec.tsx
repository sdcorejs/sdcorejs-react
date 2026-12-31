import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../../core/index.js';
import { SdUtilities } from '../../../../utilities/extensions/index.js';
import { explain, keyOf, readOutline, readSource } from './pdf-engine.js';
import { findPdfMatches, mapPdfText, searchPattern } from './pdf-text.js';
import { SdPreviewPdf } from './preview-pdf.component.js';
import type { SdPreviewPdfRef } from './preview-pdf.types.js';

type Item = { str: string; hasEOL?: boolean };
interface Fake {
  pages: Item[][];
  outline?: unknown[];
  /** Errors for the next openings. */
  failures: unknown[];
  /** Pages that cannot be read. */
  broken: Map<number, unknown[]>;
  opened: Record<string, unknown>[];
  destroyed: number;
}
const fake = vi.hoisted(() => ({
  pages: [],
  failures: [],
  broken: new Map(),
  opened: [],
  destroyed: 0,
})) as unknown as Fake;

vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs', () => ({}));
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => {
  class TextLayer {
    textDivs: HTMLElement[] = [];
    options: { container: HTMLElement; textContentSource: { items: Item[] } };
    constructor(options: TextLayer['options']) {
      this.options = options;
    }
    render() {
      for (const { str } of this.options.textContentSource.items) {
        const run = Object.assign(document.createElement('span'), { textContent: str });
        this.options.container.append(run);
        this.textDivs.push(run);
      }
      return Promise.resolve();
    }
    cancel() {}
  }
  const viewport = ({ scale, rotation = 0 }: { scale: number; rotation?: number }) => {
    const size = [600 * scale, 800 * scale];
    if (rotation % 180) size.reverse();
    return { width: size[0], height: size[1], rotation, scale };
  };
  const getDocument = (options: Record<string, unknown>) => {
    fake.opened.push(options);
    const failure = fake.failures.shift();
    const document = {
      numPages: fake.pages.length,
      getPage: (number: number) => {
        const errors = fake.broken.get(number);
        if (errors?.length) return Promise.reject(errors.shift() as Error);
        return Promise.resolve({
          rotate: 0,
          getViewport: viewport,
          render: () => ({ promise: Promise.resolve(), cancel: () => {} }),
          getTextContent: () => Promise.resolve({ items: fake.pages[number - 1] }),
        });
      },
      getMetadata: () => Promise.resolve({ info: { Title: 'Handbook' } }),
      getOutline: () => Promise.resolve(fake.outline ?? null),
      getDestination: (name: string) => Promise.resolve(name === 'chapter-3' ? [{ page: 3 }] : null),
      getPageIndex: ({ page }: { page: number }) => Promise.resolve(page - 1),
      getData: () => Promise.resolve(new Uint8Array([37, 80, 68, 70])),
    };
    const promise = failure ? Promise.reject(failure as Error) : Promise.resolve(document);
    promise.catch(() => {});
    return { promise, destroy: () => Promise.resolve(fake.destroyed++) };
  };
  return { getDocument, TextLayer, GlobalWorkerOptions: { workerSrc: '' } };
});

const named = (name: string, message = '') => Object.assign(new Error(message), { name });
const page = (...lines: string[]): Item[] => lines.map((str) => ({ str, hasEOL: true }));
const file = () => new File(['%PDF'], 'handbook.pdf', { type: 'application/pdf' });
function show(props: Partial<ComponentProps<typeof SdPreviewPdf>> = {}) {
  const ref = createRef<SdPreviewPdfRef>();
  const element = (props: Partial<ComponentProps<typeof SdPreviewPdf>>) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdPreviewPdf ref={ref} autoId="doc" {...props} />
    </SdCoreProvider>
  );
  const view = render(element(props));
  return {
    ...view,
    ref,
    again: (props: Partial<ComponentProps<typeof SdPreviewPdf>>) => view.rerender(element(props)),
  };
}
const part = (name: string) =>
  document.querySelector<HTMLElement>(`[data-autoid="components-preview-pdf-doc-${name}"]`)!;
const pageField = () => screen.findByRole('textbox', { name: /^page \d+ \/ \d+$/i });
const viewer = () => screen.getByRole('group', { name: 'Preview document' });

// jsdom has no layout.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
let width: number;
beforeEach(() => {
  width = 1000;
  Object.assign(fake, {
    pages: [
      page('Receiving goods', 'Check the pallet'),
      page('Pallets and labels'),
      page('Đường dẫn kho'),
      page('The last pallet'),
    ],
    outline: undefined,
    failures: [],
    broken: new Map(),
    opened: [],
    destroyed: 0,
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private changed: () => void) {}
      observe() {
        this.changed();
      }
      disconnect() {}
    },
  );
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
});

describe('SdPreviewPdf', () => {
  it('opens a file and tells about it', async () => {
    const onLoaded = vi.fn();
    show({ source: file(), onLoaded });
    expect(screen.getByRole('status')).toHaveTextContent('Loading document...');
    expect(await pageField()).toHaveValue('1');
    expect(onLoaded).toHaveBeenCalledTimes(1);
    expect(onLoaded).toHaveBeenCalledWith({
      totalPages: 4,
      meta: expect.objectContaining({ title: 'Handbook', numPages: 4 }),
    });
    expect(screen.getByRole('region', { name: 'handbook.pdf' })).toBeInTheDocument();
    expect(fake.opened[0]!.data).toEqual(new Uint8Array([37, 80, 68, 70]));
  });

  it('shows that there is no document', () => {
    show();
    expect(screen.getByRole('status')).toHaveTextContent('No document');
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
  });

  it('turns pages with the keys, the field and the ref', async () => {
    const onPageChange = vi.fn();
    const { ref } = show({ source: file(), scrollMode: 'page', startPage: 2, onPageChange });
    const field = await pageField();
    expect(field).toHaveValue('2');
    fireEvent.keyDown(viewer(), { key: 'PageDown' });
    expect(field).toHaveValue('3');
    fireEvent.keyDown(viewer(), { key: 'End' });
    fireEvent.keyDown(viewer(), { key: 'ArrowRight' });
    expect(field).toHaveValue('4');
    await userEvent.clear(field);
    await userEvent.type(field, '1{Enter}');
    expect(field).toHaveValue('1');
    await userEvent.type(field, '9{Enter}');
    expect(field).toHaveValue('1');
    act(() => ref.current!.goToPage(3));
    expect(field).toHaveValue('3');
    expect(onPageChange.mock.calls.flat()).toEqual([3, 4, 1, 3]);
    expect(document.querySelectorAll('[data-pdf-page]')).toHaveLength(1);
  });

  it('has the focus in the search field before the next key', async () => {
    show({ source: file(), initialZoom: 1 });
    await pageField();
    fireEvent.keyDown(viewer(), { key: 'f', ctrlKey: true });
    const field = screen.getByRole('search').querySelector('input')!;
    expect(field).toHaveFocus();
    viewer().focus();
    fireEvent.keyDown(viewer(), { key: 'f', ctrlKey: true });
    expect(field).toHaveFocus();
  });

  it('tells a page once while the pages scroll', async () => {
    const onPageChange = vi.fn();
    const { ref } = show({ source: file(), initialZoom: 1, onPageChange });
    await pageField();
    act(() => ref.current!.goToPage(3));
    fireEvent.scroll(viewer());
    act(() => ref.current!.prevPage());
    expect(onPageChange.mock.calls.flat()).toEqual([3, 2]);
  });

  it('draws only the pages near the visible part', async () => {
    fake.pages = Array.from({ length: 200 }, (_, index) => page('Page ' + index));
    show({ source: file(), initialZoom: 1 });
    await pageField();
    await waitFor(() => expect(document.querySelectorAll('[data-pdf-page]').length).toBeGreaterThan(0));
    expect(document.querySelectorAll('[data-pdf-page]').length).toBeLessThan(5);
    const stage = viewer();
    stage.scrollTop = 100 * 816;
    fireEvent.scroll(stage);
    expect(await pageField()).toHaveValue('101');
    expect(document.querySelector('[data-pdf-page="101"]')).toBeInTheDocument();
    expect(document.querySelector('[data-pdf-page="1"]')).not.toBeInTheDocument();
  });

  it('zooms, fits and rotates', async () => {
    const onZoomChange = vi.fn();
    const { ref } = show({ source: file(), onZoomChange, initialZoom: 1 });
    await pageField();
    await waitFor(() => expect(onZoomChange).toHaveBeenCalledWith(1));
    fireEvent.keyDown(viewer(), { key: '+' });
    expect(ref.current!.zoom).toBeCloseTo(1.1);
    fireEvent.keyDown(viewer(), { key: '0' });
    expect(ref.current!.zoom).toBeCloseTo(568 / 800);
    act(() => ref.current!.setZoom('page-width'));
    expect(ref.current!.zoom).toBeCloseTo(968 / 600);
    fireEvent.keyDown(viewer(), { key: 'r' });
    expect(ref.current!.zoom).toBeCloseTo(968 / 800);
    // These belong to the browser.
    fireEvent.keyDown(viewer(), { key: '-', ctrlKey: true });
    expect(ref.current!.zoom).toBeCloseTo(968 / 800);
    act(() => ref.current!.setZoom(99));
    expect(ref.current!.zoom).toBe(4);
    expect(part('zoom-in')).toBeDisabled();
  });

  it('asks a loader again after a network failure, and then keeps the address out of the message', async () => {
    const onLoadError = vi.fn();
    const load = vi.fn(async () => 'https://files.example/a.pdf?signature=secret');
    fake.failures = Array.from({ length: 3 }, () =>
      named(
        'ResponseException',
        'Unexpected response (403) for https://files.example/a.pdf?signature=secret',
      ),
    );
    const { ref } = show({ source: { key: 7, load }, onLoadError, startPage: 3 });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Tried reloading 2 times');
    expect(load).toHaveBeenCalledTimes(3);
    expect(onLoadError).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(onLoadError.mock.calls)).not.toMatch(/secret|https/);
    expect(document.body.innerHTML).not.toContain('secret');
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await pageField()).toHaveValue('3');
    expect(ref.current!.totalPages).toBe(4);
  });

  it('does not open the document again for a new function with the same key', async () => {
    const load = vi.fn(async () => file());
    const { again } = show({ source: { key: 'a', load } });
    await pageField();
    again({ source: { key: 'a', load: async () => file() } });
    again({ source: { key: 'a', load } });
    expect(fake.opened).toHaveLength(1);
    again({ source: { key: 'b', load } });
    await pageField();
    expect(fake.opened).toHaveLength(2);
    expect(fake.destroyed).toBe(1);
  });

  it('gets a new address when a page can no longer be read', async () => {
    fake.broken.set(2, [named('ResponseException')]);
    const load = vi.fn(async () => 'https://files.example/a.pdf');
    const { ref } = show({ source: { key: 1, load }, scrollMode: 'page', initialZoom: 1.5, sidebar: 'none' });
    await pageField();
    act(() => ref.current!.goToPage(2));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(await pageField()).toHaveValue('2');
    expect(ref.current!.zoom).toBe(1.5);
  });

  it.each([
    [named('PasswordException'), 'password', 'Document is protected'],
    [named('InvalidPDFException'), 'invalid', 'Failed to load document'],
    [new Error('odd'), 'unknown', 'An error occurred'],
  ] as const)('explains %s', async (failure, reason, text) => {
    const onLoadError = vi.fn();
    fake.failures = [failure];
    show({ source: file(), onLoadError });
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(onLoadError).toHaveBeenCalledWith(expect.objectContaining({ reason }));
    expect(screen.getByRole('button', { name: 'Download original' })).toBeInTheDocument();
  });

  it('refuses an address that can run code', async () => {
    const onLoadError = vi.fn();
    show({ source: 'javascript:alert(1)', onLoadError });
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load document');
    expect(fake.opened).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Open in new tab' })).not.toBeInTheDocument();
  });

  it('finds text, goes through the results and closes with Escape', async () => {
    const onSearchChange = vi.fn();
    const outer = vi.fn();
    const { ref } = show({ source: file(), onSearchChange });
    document.addEventListener('keydown', outer);
    await pageField();
    fireEvent.keyDown(viewer(), { key: 'f', ctrlKey: true });
    const input = screen.getByRole('textbox', { name: 'Search in document...' });
    await waitFor(() => expect(input).toHaveFocus());
    await userEvent.type(input, 'pallet{Enter}');
    const count = within(screen.getByRole('search')).getByRole('status');
    await waitFor(() => expect(count).toHaveTextContent('1 / 3'));
    expect(onSearchChange).toHaveBeenLastCalledWith({
      term: 'pallet',
      total: 3,
      current: 1,
      truncated: false,
    });
    await userEvent.keyboard('{Enter}');
    expect(count).toHaveTextContent('2 / 3');
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    expect(count).toHaveTextContent('3 / 3');
    await userEvent.click(part('search-whole'));
    await waitFor(() => expect(count).toHaveTextContent('/ 2'));
    await userEvent.click(part('tab-search'));
    const results = screen.getByRole('tabpanel');
    await userEvent.click(within(results).getByRole('button', { name: /The last pallet/ }));
    expect(ref.current!.page).toBe(4);
    outer.mockClear();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
    expect(viewer()).toHaveFocus();
    expect(onSearchChange).toHaveBeenLastCalledWith({ term: '', total: 0, current: 0, truncated: false });
    document.removeEventListener('keydown', outer);
  });

  it('starts the first page below the find bar while there are matches', async () => {
    show({ source: file(), initialZoom: 1 });
    await pageField();
    const first = () => screen.getByRole('group', { name: 'page 1 / 4' }).style.top;
    fireEvent.keyDown(viewer(), { key: 'f', ctrlKey: true });
    const input = screen.getByRole('textbox', { name: 'Search in document...' });
    const before = first();
    await userEvent.type(input, 'nothing{Enter}');
    expect(first()).toBe(before);
    await userEvent.clear(input);
    await userEvent.type(input, 'pallet{Enter}');
    await waitFor(() => expect(first()).toBe(parseFloat(before) + 64 + 'px'));
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(first()).toBe(before);
  });
  it('returns the number of results and finds decomposed Vietnamese', async () => {
    fake.pages = [[{ str: 'Đươ' }, { str: '\u0300ng dẫn'.normalize('NFD'), hasEOL: true }, { str: 'kho' }]];
    const { ref } = show({ source: file() });
    await pageField();
    let found: number | undefined;
    await act(async () => {
      found = await ref.current!.search('đường DẪN kho');
    });
    expect(found).toBe(1);
    await act(async () => {
      found = await ref.current!.search('đường', { caseSensitive: true });
    });
    expect(found).toBe(0);
  });

  it('walks the outline with the keyboard', async () => {
    const child = { title: 'Pallets', dest: [{ page: 2 }], items: [] };
    fake.outline = [
      { title: 'Goods', dest: [{ page: 1 }], items: [child] },
      { title: 'Named', dest: 'chapter-3', items: [] },
      { title: 'Site', url: 'https://example.com/', items: [] },
      { title: 'Bad', url: 'javascript:alert(1)', dest: null, items: [] },
    ];
    const { ref } = show({ source: file(), sidebar: 'outline', scrollMode: 'page' });
    await pageField();
    const tree = await screen.findByRole('tree');
    expect(
      within(tree)
        .getAllByRole('treeitem')
        .map((item) => item.textContent),
    ).toEqual(['Goods1', 'Pallets2', 'Named3', 'Site', 'Bad']);
    const goods = within(tree).getByRole('treeitem', { name: /Goods/ });
    goods.focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(goods).toHaveAttribute('aria-expanded', 'false');
    expect(within(tree).queryByText('Pallets')).not.toBeInTheDocument();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    expect(ref.current!.page).toBe(2);
    expect(within(tree).getByRole('treeitem', { name: /Pallets/ })).toHaveAttribute('aria-selected', 'true');
    expect(within(tree).getByRole('treeitem', { name: 'Site' })).toHaveAttribute(
      'href',
      'https://example.com/',
    );
    expect(within(tree).getByRole('treeitem', { name: 'Bad' })).not.toHaveAttribute('href');
  });

  it('saves the bytes that are open under the name of the file', async () => {
    const save = vi.spyOn(SdUtilities, 'download').mockImplementation(() => {});
    const onDownload = vi.fn();
    const { ref, again } = show({
      source: 'https://files.example/2026/b%C3%A1o%20c%C3%A1o.pdf?x=1',
      onDownload,
    });
    await pageField();
    expect(await ref.current!.download()).toBe(true);
    expect(save.mock.calls[0]![0]).toBeInstanceOf(File);
    expect(onDownload).toHaveBeenCalledWith({ fileName: 'báo cáo.pdf' });
    again({ source: 'https://files.example/2026/b%C3%A1o%20c%C3%A1o.pdf?x=1', downloadable: false });
    expect(await ref.current!.download()).toBe(false);
    expect(part('download')).not.toBeInTheDocument();
    expect(part('open-new-tab')).not.toBeInTheDocument();
  });

  it('saves the bytes of a file that does not open', async () => {
    const save = vi.spyOn(SdUtilities, 'download').mockImplementation(() => {});
    fake.failures = [named('InvalidPDFException', 'No PDF')];
    const { ref } = show({ source: { data: new Uint8Array([1, 2, 3]) }, title: 'report' });
    await userEvent.click(await screen.findByRole('button', { name: 'Download original' }));
    const saved = save.mock.calls[0]![0] as File;
    expect([saved.name, saved.size]).toEqual(['report.pdf', 3]);
    expect(await ref.current!.download()).toBe(true);
  });

  it('moves controls into the menu when there is little room', async () => {
    width = 400;
    const { ref } = show({ source: file(), scrollMode: 'page' });
    await pageField();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(part('zoom-in')).not.toBeInTheDocument();
    const more = screen.getByRole('button', { name: 'More options' });
    await userEvent.click(more);
    const menu = screen.getByRole('menu', { name: 'More options' });
    await userEvent.keyboard('{End}');
    expect(within(menu).getAllByRole('menuitem').at(-1)).toHaveFocus();
    expect(ref.current!.page).toBe(1);
    await userEvent.keyboard('{Escape}');
    expect(more).toHaveFocus();
    await userEvent.click(more);
    await userEvent.click(screen.getByRole('menuitem', { name: /Last page/ }));
    expect(ref.current!.page).toBe(4);
    // The panel covers the document, so it closes after a choice.
    await userEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));
    await userEvent.click(screen.getByRole('button', { name: 'page 2 / 4' }));
    expect(ref.current!.page).toBe(2);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });
});

describe('PDF helpers', () => {
  it('reads runs as one text and leads back to them', () => {
    const map = mapPdfText([
      { str: 'Kho' },
      { type: 'beginMarkedContent' },
      { str: ' he\u0323', hasEOL: true },
      { str: 'thống' },
    ]);
    expect(map.text).toBe('Kho hẹ thống');
    expect(map.runs).toEqual([0, 3, 8]);
    expect(map.toRaw?.[5]).toBe(5);
    expect(map.toRaw?.[6]).toBe(7);
  });
  it('matches spaces, case and whole words', () => {
    const find = (text: string, ...options: Parameters<typeof searchPattern>) =>
      findPdfMatches(text, searchPattern(...options)!, 10).map(({ start }) => start);
    expect(find('a  b A\nB', ' a b ', false, false)).toEqual([0, 5]);
    expect(find('a.b axb', 'a.b', false, false)).toEqual([0]);
    expect(find('kho khóa kho', 'kho', false, true)).toEqual([0, 9]);
    expect(find('Kho kho', 'kho', true, false)).toEqual([4]);
    expect(searchPattern('  ', false, false)).toBeUndefined();
  });
  it('knows the same document', () => {
    const data = new Uint8Array([1]);
    expect(keyOf({ url: 'a.pdf' })).toBe(keyOf({ url: 'a.pdf' }));
    expect(keyOf({ data })).toBe(keyOf(data));
    expect(keyOf(new Uint8Array([1]))).not.toBe(keyOf(data));
    expect(keyOf(null)).toBe('');
  });
  it('copies the bytes it is given', async () => {
    const data = new Uint8Array([1, 2, 3]).subarray(1);
    const { data: copy } = (await readSource(data)) as { data: Uint8Array };
    expect([...copy]).toEqual([2, 3]);
    expect(copy.buffer).not.toBe(data.buffer);
  });
  it('takes addresses out of messages', () => {
    expect(explain(new Error('Bad object at https://a.b/c?token=1 in file')).message).toBe(
      'Bad object at … in file',
    );
    expect(explain(new TypeError('Failed to fetch'))).toMatchObject({
      reason: 'network',
      message: undefined,
      renewable: true,
    });
  });
  it('stops at an outline entry that holds itself', async () => {
    const loop: { title: string; dest: null; items: unknown[] } = { title: 'Loop', dest: null, items: [] };
    loop.items.push(loop, { title: 'Leaf', dest: [1], items: [] });
    const items = await readOutline({ numPages: 3, getOutline: async () => [loop] } as never, () => true);
    expect(items).toEqual([
      { id: '0', title: 'Loop', page: null, children: [{ id: '0.1', title: 'Leaf', page: 2, children: [] }] },
    ]);
  });
});
