import type {} from '@testing-library/jest-dom/vitest';
import { createRef, StrictMode, type ReactNode } from 'react';
import { ConfigProvider } from 'antd';
import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import {
  SdFileExplorer,
  type SdFileExplorerConfig,
  type SdFileExplorerItem,
  type SdFileExplorerListArgs,
  type SdFileExplorerOption,
  type SdFileExplorerProps,
  type SdFileExplorerRef,
  type SdFileExplorerUploadArgs,
} from '../index.js';

type Item = SdFileExplorerItem;
const folder = (
  id: string,
  name: string,
  parentId: string | null = null,
  more: Partial<Item> = {},
): Item => ({
  id,
  name,
  parentId,
  kind: 'folder',
  ...more,
});
const file = (id: string, name: string, parentId: string | null = null, more: Partial<Item> = {}): Item => ({
  id,
  name,
  parentId,
  kind: 'file',
  size: 2048,
  ...more,
});
const storage = () => [
  file('plan', 'Plan.docx'),
  folder('hr', 'HR'),
  folder('sales', 'Sales', null, { hasChildren: false }),
  file('photo', 'Photo.png', null, { thumbnailUrl: 'https://cdn.test/small.png' }),
  folder('contracts', 'Contracts', 'hr'),
  file('policy', 'Policy.pdf', 'hr'),
  file('a', 'Agreement.pdf', 'contracts'),
];

/** The width of the explorer. jsdom measures nothing. */
let resize: (width: number) => void;
beforeEach(() => {
  resize = () => undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(report: ResizeObserverCallback) {
        this.report = report;
      }
      report: ResizeObserverCallback;
      observe(target: Element) {
        if (!target.classList.contains('sd-file-explorer')) return;
        resize = (width) =>
          act(() => this.report([{ contentRect: { width } } as ResizeObserverEntry], this as never));
      }
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

async function setup(
  option: Partial<SdFileExplorerOption> | ((files: Item[]) => Partial<SdFileExplorerOption>) = {},
  props: Partial<SdFileExplorerProps> = {},
) {
  const files = storage();
  const list = vi.fn(({ parentId }: SdFileExplorerListArgs) =>
    Promise.resolve(files.filter((item) => item.parentId === parentId)),
  );
  const ref = createRef<SdFileExplorerRef>();
  const settings = typeof option === 'function' ? option(files) : option;
  const ui = (more: Partial<SdFileExplorerOption> = {}, shown = true) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <ConfigProvider theme={{ token: { motion: false } }}>
        {shown && (
          <SdFileExplorer
            ref={ref}
            {...props}
            option={{ list, autoId: 'docs', ...settings, ...more } as SdFileExplorerConfig}
          />
        )}
      </ConfigProvider>
    </SdCoreProvider>
  );
  const view = render(ui());
  await act(async () => {});
  return {
    user: userEvent.setup(),
    files,
    list,
    ref,
    update: async (more?: Partial<SdFileExplorerOption>, shown?: boolean) => {
      view.rerender(ui(more, shown));
      await act(async () => {});
    },
    ...view,
  };
}
const row = (name: string) =>
  screen.getByText(name, { selector: '.sd-file-explorer__name' }).closest('[data-item-id]')!;
const names = () =>
  [...document.querySelectorAll('.sd-file-explorer__scroller [data-item-id] .sd-file-explorer__name')].map(
    (element) => element.textContent,
  );
const node = (name: string) => screen.getByRole('treeitem', { name });
const nodes = () => within(screen.getByRole('tree', { name: 'Folder tree' })).getAllByRole('treeitem');
const trail = () => within(screen.getByRole('navigation', { name: 'Folder path' })).getAllByRole('listitem');
/** Ant Design gives each overlay the same id in a test, so the name of a dialog can come from a tooltip. */
const findDialog = (title: string) =>
  waitFor(() => {
    const found = screen
      .getAllByRole('dialog')
      .find((dialog) => dialog.querySelector('.ant-modal-title, .ant-drawer-title')?.textContent === title);
    expect(found).toBeVisible();
    return found!;
  });
function defer<V>() {
  let resolve!: (value: V) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<V>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const settle = () => act(async () => {});

describe('folders', () => {
  it('shows folders before files and opens them from the list, the tree and the path', async () => {
    const { user, list } = await setup();
    expect(names()).toEqual(['HR', 'Sales', 'Plan.docx', 'Photo.png']);
    expect(screen.getByText('4 items')).toBeVisible();
    expect(list).toHaveBeenCalledTimes(1);

    await user.click(screen.getByText('HR', { selector: '.sd-file-explorer__name' }));
    expect(names()).toEqual(['Contracts', 'Policy.pdf']);
    expect(node('HR')).toHaveAttribute('aria-selected', 'true');
    expect(node('HR')).toHaveAttribute('aria-expanded', 'true');
    // The row is gone, so the list takes the focus.
    expect(document.activeElement).toHaveClass('sd-file-explorer__scroller');

    await user.click(node('Contracts'));
    expect(names()).toEqual(['Agreement.pdf']);
    expect(trail().map((item) => item.textContent)).toEqual(['All files', 'HR', 'Contracts']);
    await user.click(within(trail()[0]!).getByRole('button'));
    expect(names()).toHaveLength(4);
    // Each folder is asked for once.
    expect(list.mock.calls.map(([{ parentId }]) => parentId)).toEqual([null, 'hr', 'contracts']);
  });

  it('moves through the tree with the keyboard', async () => {
    const { user } = await setup();
    expect(nodes().map((item) => item.tabIndex)).toEqual([0, -1, -1]);
    act(() => nodes()[0]!.focus());
    await user.keyboard('{ArrowDown}');
    expect(node('HR')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    await settle();
    await user.keyboard('{ArrowRight}');
    expect(node('Contracts')).toHaveFocus();
    expect(node('Contracts')).toHaveAttribute('aria-level', '3');
    await user.keyboard('{ArrowLeft}');
    expect(node('HR')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(node('HR')).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{End}{Enter}');
    expect(node('Sales')).toHaveAttribute('aria-selected', 'true');
    expect(node('Sales')).not.toHaveAttribute('aria-expanded');
    await user.keyboard('{Home}');
    expect(nodes()[0]).toHaveFocus();
  });

  it('says why a folder does not load and tries again', async () => {
    let fails = true;
    const { user } = await setup((files) => ({
      list: ({ parentId }) => {
        if (parentId === 'hr' && fails) throw new Error('No access');
        return files.filter((item) => item.parentId === parentId);
      },
    }));
    await user.click(node('HR'));
    expect(screen.getByText('Unable to load this folder')).toBeVisible();
    expect(screen.getByText('No access')).toBeVisible();
    fails = false;
    await user.click(
      within(document.querySelector<HTMLElement>('.sd-file-explorer__scroller')!).getByRole('button', {
        name: 'Retry',
      }),
    );
    expect(names()).toEqual(['Contracts', 'Policy.pdf']);
  });

  it('keeps the old items while it lists again, and forgets closed folders', async () => {
    const answers = defer<Item[]>();
    const { user, ref, list, files, container } = await setup();
    await user.click(node('HR'));
    await user.click(node('All files'));
    await user.click(screen.getByRole('button', { name: 'Collapse HR' }));
    list.mockClear();
    list.mockReturnValueOnce(answers.promise);
    act(() => ref.current!.reload());
    expect(names()).toHaveLength(4);
    expect(container.querySelector('.sd-file-explorer__refresh')).not.toBeNull();
    await act(async () => answers.resolve([files[0]!]));
    expect(names()).toEqual(['Plan.docx']);
    expect(list.mock.calls.map(([{ parentId }]) => parentId)).toEqual([null]);
  });

  it('works in strict mode and stops everything when it goes away', async () => {
    const signals: AbortSignal[] = [];
    const list = ({ signal }: SdFileExplorerListArgs) => {
      signals.push(signal);
      return new Promise<Item[]>(() => undefined);
    };
    const view = render(
      <StrictMode>
        <SdFileExplorer option={{ list }} />
      </StrictMode>,
    );
    expect(signals.map(({ aborted }) => aborted)).toEqual([true, false]);
    view.unmount();
    expect(signals[1]!.aborted).toBe(true);
  });

  it('takes new functions on every render without starting over', async () => {
    const { user, update, list } = await setup();
    await user.click(node('HR'));
    const next = vi.fn(() => []);
    await update({ list: next });
    expect(names()).toEqual(['Contracts', 'Policy.pdf']);
    expect(next).not.toHaveBeenCalled();
    await user.click(node('Contracts'));
    expect(next).toHaveBeenCalledOnce();
    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.getByText('This folder is empty')).toBeVisible();
  });
});

describe('views', () => {
  it('switches between a list and a grid', async () => {
    const { user } = await setup();
    expect(screen.getByRole('table', { name: 'All files' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Grid view' }));
    expect(screen.getByRole('button', { name: 'Grid view' })).toHaveAttribute('aria-pressed', 'true');
    const cards = within(screen.getByRole('list', { name: 'All files' })).getAllByRole('listitem');
    expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
      'HR, Folder',
      'Sales, Folder',
      'Plan.docx, Document',
      'Photo.png, Image',
    ]);
    expect(cards[3]!.querySelector('img')).toHaveAttribute('src', 'https://cdn.test/small.png');
  });

  it('adds columns of the page to the list', async () => {
    await setup(
      {},
      {
        columns: [
          { id: 'owner', title: 'Owner', width: '90px', render: ({ item, index }) => `${index}: ${item.id}` },
          { id: 'owner', title: 'Again', render: () => 'never' },
        ],
      },
    );
    expect(screen.getByRole('columnheader', { name: 'Owner' })).toBeVisible();
    expect(screen.queryByText('Again')).toBeNull();
    expect(screen.getByText('2: plan')).toBeVisible();
  });

  it('puts the tree behind a button when it is narrow', async () => {
    const { user } = await setup();
    resize(600);
    expect(screen.queryByRole('columnheader', { name: 'Modified' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Open folder tree' }));
    expect(nodes()[0]).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Open folder tree' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await user.click(screen.getByRole('button', { name: 'Open folder tree' }));
    await user.click(node('HR'));
    expect(screen.getByRole('button', { name: 'Open folder tree' })).toBeVisible();
    expect(names()).toEqual(['Contracts', 'Policy.pdf']);
  });
});

describe('search', () => {
  it('looks through the names on show without accents', async () => {
    const { user } = await setup((files) => {
      files.push(file('report', 'Báo cáo Đợt 1.xlsx'));
      return {};
    });
    const box = screen.getByRole('searchbox');
    await user.type(box, ' bao cao dot');
    expect(names()).toEqual(['Báo cáo Đợt 1.xlsx']);
    expect(screen.getByRole('table', { name: 'Search results' })).toBeVisible();
    await user.type(box, 'x');
    expect(screen.getByText('No results for "bao cao dotx"')).toBeVisible();
    await user.keyboard('{Escape}');
    expect(box).toHaveValue('');
    expect(names()).toHaveLength(5);
  });

  it('asks the server once the user stops typing, and only shows the last answer', async () => {
    vi.useFakeTimers();
    const answers: { keyword: string; signal: AbortSignal; resolve: (items: Item[]) => void }[] = [];
    await setup({
      search: ({ keyword, signal }) => new Promise((resolve) => answers.push({ keyword, signal, resolve })),
    });
    const box = screen.getByRole('searchbox');
    const type = async (value: string) => {
      fireEvent.change(box, { target: { value } });
      await act(() => vi.advanceTimersByTimeAsync(300));
    };
    fireEvent.change(box, { target: { value: 'a' } });
    expect(screen.getByText('Searching')).toBeVisible();
    await type('ag');
    await type('agr');
    expect(answers.map(({ keyword, signal }) => [keyword, signal.aborted])).toEqual([
      ['ag', true],
      ['agr', false],
    ]);
    await act(async () => answers[0]!.resolve([file('old', 'Old.pdf')]));
    expect(names()).toEqual([]);
    await act(async () => answers[1]!.resolve([file('a', 'Agreement.pdf', 'contracts')]));
    expect(names()).toEqual(['Agreement.pdf']);
    vi.useRealTimers();
  });

  it('opens a folder of the results and ends the search', async () => {
    const { user } = await setup({ search: () => [folder('contracts', 'Contracts', 'hr')] });
    await user.type(screen.getByRole('searchbox'), 'con');
    await waitFor(() => expect(names()).toEqual(['Contracts']));
    await user.click(row('Contracts'));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(names()).toEqual(['Agreement.pdf']);
  });
});

describe('opening a file', () => {
  it('reports the file once and shows its image and facts', async () => {
    const onOpen = vi.fn();
    const preview = vi.fn(() => Promise.resolve('https://cdn.test/photo.png'));
    const { user } = await setup({ preview }, { onOpen });
    await user.click(row('Photo.png'));
    const drawer = await findDialog('Photo.png');
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onOpen.mock.calls[0]![0]).toMatchObject({ item: { id: 'photo' }, path: [] });
    expect(within(drawer).getByRole('img', { name: 'Photo.png' })).toHaveAttribute(
      'src',
      'https://cdn.test/photo.png',
    );
    expect(within(drawer).getByText('2 KB')).toBeVisible();
    expect(document.querySelector('.sd-file-explorer__scroller')).toHaveAttribute('inert');
    // The folders stay usable.
    expect(node('HR').closest('[inert]')).toBeNull();

    fireEvent.error(within(drawer).getByRole('img', { name: 'Photo.png' }));
    expect(within(drawer).getByText('Unable to load the preview')).toBeVisible();
    await user.click(within(drawer).getByRole('button', { name: 'Retry' }));
    expect(preview).toHaveBeenCalledTimes(2);
    expect(onOpen).toHaveBeenCalledOnce();
    await user.click(node('HR'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('does not load a file that it cannot show', async () => {
    const preview = vi.fn();
    const { user } = await setup({ preview, download: () => undefined });
    act(() => (row('Plan.docx') as HTMLElement).focus());
    await user.keyboard('{Enter}');
    const drawer = await findDialog('Plan.docx');
    expect(preview).not.toHaveBeenCalled();
    expect(within(drawer).getByText('No preview available')).toBeVisible();
    expect(within(drawer).getByText('Download the file to view its content.')).toBeVisible();
    fireEvent.keyDown(within(drawer).getByText('No preview available'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(row('Plan.docx')).toHaveFocus());
  });

  it('shows the small image without a preview, and the reason when it fails', async () => {
    const { user, update } = await setup();
    await user.click(row('Photo.png'));
    expect(await screen.findByRole('img', { name: 'Photo.png' })).toHaveAttribute(
      'src',
      'https://cdn.test/small.png',
    );
    await update({ preview: () => Promise.reject(new Error('Gone')) });
    await user.click(row('Photo.png'));
    expect(await screen.findByText('Gone')).toBeVisible();
  });
});

describe('sharing', () => {
  it('shows a link to copy', async () => {
    const copy = vi.fn(() => Promise.resolve());
    const { user } = await setup({ share: ({ item }) => ` https://share.test/${item.id} ` });
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(copy);
    await user.click(screen.getByRole('button', { name: 'Share Plan.docx' }));
    const dialog = await findDialog('Share "Plan.docx"');
    expect(within(dialog).getByLabelText('Share link')).toHaveValue('https://share.test/plan');
    await user.click(within(dialog).getByRole('button', { name: 'Copy link' }));
    expect(copy).toHaveBeenCalledWith('https://share.test/plan');
    expect(await within(dialog).findByRole('button', { name: 'Link copied' })).toBeVisible();
  });

  it('leaves the link selected when the browser refuses to copy', async () => {
    const { user } = await setup({ share: () => 'https://share.test/1' });
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('no'));
    await user.click(screen.getByRole('button', { name: 'Share Plan.docx' }));
    await user.click(await screen.findByRole('button', { name: 'Copy link' }));
    await waitFor(() => expect(screen.getByText(/Press Ctrl\+C/)).toBeVisible());
    expect(screen.getByLabelText('Share link')).toHaveFocus();
  });

  it('treats an empty link as an error and tries again', async () => {
    const share = vi.fn(() => '  ');
    const { user } = await setup({ share });
    await user.click(screen.getByRole('button', { name: 'Share Plan.docx' }));
    await waitFor(() => expect(screen.getByText('Unable to create the share link')).toBeVisible());
    share.mockReturnValue('https://share.test/2');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByDisplayValue('https://share.test/2')).toBeVisible();
  });
});

describe('uploads', () => {
  const doc = (name: string) => new File(['x'], name);
  const pick = async (...files: File[]) => {
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files } });
    await settle();
  };
  const cards = () => within(screen.getByRole('list', { name: 'Transfer queue' })).getAllByRole('listitem');

  it('sends three files at a time and lists the folder again', async () => {
    const calls: (SdFileExplorerUploadArgs & ReturnType<typeof defer<void>>)[] = [];
    const { user, list } = await setup({
      upload: (args) => {
        const call = { ...args, ...defer<void>() };
        calls.push(call);
        return call.promise;
      },
    });
    await pick(doc('1.txt'), doc('2.txt'), doc('3.txt'), doc('4.txt'));
    expect(calls.map((call) => call.file.name)).toEqual(['1.txt', '2.txt', '3.txt']);
    expect(within(cards()[3]!).getByText('Waiting')).toBeVisible();
    act(() => calls[0]!.progress(30, 120));
    expect(within(cards()[0]!).getByRole('progressbar', { name: '1.txt: 25%' })).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
    act(() => calls[1]!.progress(30));
    expect(within(cards()[1]!).getByRole('progressbar', { name: '2.txt: Uploading' })).not.toHaveAttribute(
      'aria-valuenow',
    );

    // A cancelled upload gives its place to the next one.
    await user.click(screen.getByRole('button', { name: 'Cancel 3.txt' }));
    expect(calls[2]!.signal.aborted).toBe(true);
    expect(calls).toHaveLength(4);
    act(() => calls[2]!.progress(1, 1));
    expect(within(cards()[2]!).getByText('Cancelled')).toBeVisible();

    list.mockClear();
    await act(async () => calls[0]!.resolve());
    expect(within(cards()[0]!).getByText('Completed')).toBeVisible();
    expect(list).toHaveBeenCalledOnce();
    await act(async () => calls[1]!.reject(new Error('Too large')));
    expect(within(cards()[1]!).getByText('Too large')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Retry 2.txt' }));
    expect(calls.at(-1)!.file.name).toBe('2.txt');
    await user.click(screen.getByRole('button', { name: 'Clear finished' }));
    expect(cards()).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Collapse transfers' }));
    expect(screen.queryByRole('list', { name: 'Transfer queue' })).toBeNull();
  });

  it('keeps the folder of the drop, and leaves dropped folders out', async () => {
    const upload = vi.fn();
    const { user } = await setup({ upload });
    await user.click(node('HR'));
    const entry = (name: string, isDirectory: boolean) => ({
      kind: 'file',
      webkitGetAsEntry: () => ({ isDirectory }),
      getAsFile: () => doc(name),
    });
    const dataTransfer = { types: ['Files'], files: [], items: [entry('a.txt', false), entry('box', true)] };
    const list = screen.getByRole('table');
    fireEvent.dragEnter(list, { dataTransfer });
    expect(screen.getByText('Drop files to upload to HR')).toBeVisible();
    fireEvent.dragLeave(list, { dataTransfer });
    expect(screen.queryByText('Drop files to upload to HR')).toBeNull();
    fireEvent.drop(list, { dataTransfer });
    await settle();
    expect(upload).toHaveBeenCalledOnce();
    expect(upload.mock.calls[0]![0]).toMatchObject({ parentId: 'hr', file: { name: 'a.txt' } });
  });

  it('asks the rule of the folder', async () => {
    const onUpload = vi.fn();
    const { user } = await setup({
      capabilities: { upload: { onUpload, uploadable: ({ parentId }) => parentId === 'hr' } },
    });
    const button = () => screen.getByRole('button', { name: /Upload files/ });
    expect(button()).toBeDisabled();
    await pick(doc('1.txt'));
    expect(onUpload).not.toHaveBeenCalled();
    await user.click(node('HR'));
    expect(button()).toBeEnabled();
  });
});

describe('downloads', () => {
  it('saves a file that comes back and says when the browser took over', async () => {
    const clicked: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this.download);
    });
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:1', revokeObjectURL: vi.fn() }));
    const { user } = await setup({
      download: ({ item }) => Promise.resolve(item.id === 'plan' ? new Blob(['x']) : undefined),
    });
    await user.click(screen.getByRole('button', { name: 'Download Plan.docx' }));
    await user.click(screen.getByRole('button', { name: 'Download Photo.png' }));
    expect(clicked).toEqual(['Plan.docx']);
    expect(screen.getByText('Completed')).toBeVisible();
    expect(screen.getByText('Sent to browser')).toBeVisible();
  });
});

describe('new folder', () => {
  it('creates a folder in the one on show, and keeps the dialog open after an error', async () => {
    const createFolder = vi.fn<NonNullable<SdFileExplorerOption['createFolder']>>(() =>
      Promise.reject(new Error('The name is taken')),
    );
    const { user, list } = await setup({ createFolder });
    await user.click(node('HR'));
    await user.click(screen.getByRole('button', { name: 'New folder' }));
    const dialog = await findDialog('Create folder in HR');
    const input = within(dialog).getByLabelText('Folder name');
    await waitFor(() => expect(input).toHaveFocus());
    expect(within(dialog).getByRole('button', { name: 'Create' })).toBeDisabled();
    await user.type(input, ' 2027 {Enter}');
    expect(createFolder).toHaveBeenCalledWith({ parentId: 'hr', name: '2027' });
    expect(await within(dialog).findByText('The name is taken')).toBeVisible();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    list.mockClear();
    createFolder.mockResolvedValue(undefined);
    await user.type(input, '{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(list.mock.calls.map(([{ parentId }]) => parentId)).toEqual(['hr']);
  });
});

describe('selection', () => {
  const box = (name: string) => screen.getByRole('checkbox', { name });

  it('runs actions of the page on the selected files', async () => {
    const approve = vi.fn();
    const remove = vi.fn();
    const { user } = await setup({
      selector: {
        disabled: (item) => item.id === 'photo',
        actions: [
          { title: 'Approve', onClick: approve },
          { title: 'More', children: [{ title: 'Delete', color: 'error', click: remove }] },
          { title: 'Hidden', hidden: (items) => items.length > 0, onClick: () => undefined },
        ],
      },
    });
    expect(screen.queryByRole('checkbox', { name: 'Select HR' })).toBeNull();
    expect(box('Select Photo.png')).toBeDisabled();
    await user.click(box('Select all visible files (1)'));
    const band = screen.getByRole('group', { name: 'File selection' });
    expect(band).toHaveTextContent('1 file selected');
    // Below the files, so the row under the mouse stays there after the first tick.
    expect(row('Plan.docx').compareDocumentPosition(band)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(band).queryByRole('button', { name: 'Hidden' })).toBeNull();
    await user.click(within(band).getByRole('button', { name: 'Approve' }));
    expect(approve.mock.calls[0]![0].map(({ id }: Item) => id)).toEqual(['plan']);
    expect(Object.isFrozen(approve.mock.calls[0]![0])).toBe(true);
    await user.click(within(band).getByRole('button', { name: /More/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(remove).toHaveBeenCalledOnce();
    await user.click(within(band).getByRole('button', { name: 'Deselect all' }));
    expect(screen.queryByRole('group', { name: 'File selection' })).toBeNull();
    expect(box('Select all visible files (1)')).toHaveFocus();
  });

  it('reports each change to a page that picks files', async () => {
    const selector = { mode: 'picker', onSelect: vi.fn(), onSelectAll: vi.fn(), onClear: vi.fn() } as const;
    const { user } = await setup({ selector });
    await user.click(box('Select Plan.docx'));
    expect(selector.onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'plan' }), [
      expect.objectContaining({ id: 'plan' }),
    ]);
    expect(box('Select all visible files (2)')).toBePartiallyChecked();
    await user.click(box('Select all visible files (2)'));
    expect(selector.onSelectAll.mock.calls[0]![0]).toHaveLength(2);
    await user.click(node('HR'));
    expect(selector.onClear).toHaveBeenCalledOnce();
    // The row itself still opens.
    expect(names()).toEqual(['Contracts', 'Policy.pdf']);
  });

  it('forgets a file that is gone', async () => {
    const { user, ref, files } = await setup({ selector: { mode: 'picker' } });
    await user.click(box('Select Plan.docx'));
    files.splice(0, 1);
    await act(async () => ref.current!.reload());
    expect(screen.queryByRole('group', { name: 'File selection' })).toBeNull();
  });

  it('offers what the option can do', async () => {
    const download = vi.fn();
    const { user } = await setup({ selector: {}, share: () => 'x', download, move: { onMove: vi.fn() } });
    await user.click(box('Select all visible files (2)'));
    const band = screen.getByRole('group', { name: 'File selection' });
    expect(
      within(band)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['', 'Move to…', 'Share', 'Download']);
    expect(within(band).getByRole('button', { name: 'Share' })).toBeDisabled();
    await user.click(within(band).getByRole('button', { name: 'Download' }));
    await settle();
    expect(download).toHaveBeenCalledTimes(2);
  });

  it('leaves the checkboxes out when a selection leads nowhere', async () => {
    const { update } = await setup({ selector: {} });
    expect(screen.queryByRole('checkbox')).toBeNull();
    await update({ selector: { mode: 'picker', visible: false } });
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});

describe('commands', () => {
  it('shows actions on files and folders, and does not open the item', async () => {
    const onOpen = vi.fn();
    const rename = vi.fn();
    const { user } = await setup(
      {
        share: () => 'x',
        fileCommands: [{ title: 'Rename', prefixIcon: 'edit', onClick: rename }],
        folderCommands: [{ title: 'Folder', children: [{ title: 'Archive', click: rename }] }],
      },
      { onOpen },
    );
    // The buttons to share and save give way.
    expect(screen.queryByRole('button', { name: 'Share Plan.docx' })).toBeNull();
    await user.click(within(row('Plan.docx') as HTMLElement).getByRole('button', { name: 'Rename' }));
    expect(rename).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'plan' }));
    expect(onOpen).not.toHaveBeenCalled();
    await user.click(within(node('HR')).getByRole('button', { name: 'Folder' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Archive' }));
    expect(rename).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'hr' }));
    expect(names()).toHaveLength(4);
    expect(within(nodes()[0]!).queryByRole('button')).toBeNull();
  });

  it('leaves out an action that cannot run', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await setup({
      fileCommands: [
        { title: 'Nothing' } as never,
        { onClick: () => undefined },
        { title: 'Fine', onClick: () => undefined },
      ],
    });
    expect(within(row('Plan.docx') as HTMLElement).getAllByRole('button')).toHaveLength(1);
    expect(warn.mock.calls.map(([text]) => text)).toEqual([
      expect.stringContaining('fileCommands[0] is left out'),
      expect.stringContaining('fileCommands[1] is left out'),
    ]);
  });

  it('opens a drawer when it is narrow, and runs the action once the drawer is gone', async () => {
    const order: string[] = [];
    const { user } = await setup({
      fileCommands: [
        {
          title: 'Rename',
          onClick: ({ id }) => void order.push(id + (screen.queryByRole('dialog') ? ' early' : '')),
        },
        { title: 'Busy', loading: true, onClick: () => undefined },
        { title: 'Tags', children: [{ title: 'Red', onClick: ({ id }) => void order.push('red ' + id) }] },
      ],
    });
    resize(500);
    await user.click(screen.getByRole('button', { name: 'Actions for Plan.docx (In progress)' }));
    const drawer = await findDialog('Plan.docx');
    expect(within(drawer).getByRole('button', { name: /Busy/ })).toBeDisabled();
    expect(within(drawer).getByRole('group', { name: 'Tags' })).toBeVisible();
    await user.click(within(drawer).getByRole('button', { name: 'Rename' }));
    await waitFor(() => expect(order).toEqual(['plan']));
    await user.click(screen.getByRole('button', { name: /Actions for Photo.png/ }));
    await user.click(await screen.findByRole('button', { name: 'Red' }));
    await waitFor(() => expect(order).toEqual(['plan', 'red photo']));
  });

  it('has the buttons of a row in the drawer', async () => {
    const { user } = await setup({ share: () => 'https://share.test/1', download: () => undefined });
    resize(500);
    await user.click(screen.getByRole('button', { name: 'Actions for Plan.docx' }));
    const drawer = await findDialog('Plan.docx');
    expect(within(drawer).getByRole('button', { name: 'Download' })).toBeEnabled();
    await user.click(within(drawer).getByRole('button', { name: 'Share' }));
    expect(await findDialog('Share "Plan.docx"')).toBeVisible();
  });
});

describe('moving files', () => {
  it('has the command to move in the drawer when it is narrow', async () => {
    const { user } = await setup({ move: { onMove: vi.fn() } });
    resize(500);
    expect(screen.queryByRole('button', { name: 'Move to…: Plan.docx' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Actions for Plan.docx' }));
    await user.click(within(await findDialog('Plan.docx')).getByRole('button', { name: 'Move to…' }));
    expect(await findDialog('Move to…')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    // Nothing of a closed dialog stays on the page.
    await waitFor(() => expect(document.querySelector('.ant-modal, .ant-drawer')).toBeNull());
    expect(screen.getByRole('button', { name: 'Actions for Plan.docx' })).toHaveFocus();
  });
  const mover = (files: Item[], result?: () => boolean | void | Promise<boolean | void>) => {
    const onMove = vi.fn<NonNullable<SdFileExplorerOption['move']>['onMove']>(({ items, targetFolder }) => {
      if (result) return result();
      for (const { id } of items)
        files.splice(
          files.findIndex((item) => item.id === id),
          1,
          {
            ...files.find((item) => item.id === id)!,
            parentId: targetFolder?.id ?? null,
          },
        );
    });
    return onMove;
  };

  it('moves a file to a folder from the dialog', async () => {
    let onMove!: ReturnType<typeof mover>;
    const { user, list } = await setup((files) => ({ move: { onMove: (onMove = mover(files)) } }));
    await user.click(node('HR'));
    await user.click(node('All files'));
    await user.click(
      within(row('Plan.docx') as HTMLElement).getByRole('button', { name: 'Move to…: Plan.docx' }),
    );
    const dialog = await findDialog('Move to…');
    const submit = within(dialog).getByRole('button', { name: 'Move' });
    // The file is in this folder already.
    expect(submit).toBeDisabled();
    await user.click(within(dialog).getByRole('treeitem', { name: 'HR' }));
    expect(submit).toBeEnabled();
    list.mockClear();
    await user.click(submit);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onMove.mock.calls[0]![0]).toMatchObject({
      items: [{ id: 'plan' }],
      targetFolder: { id: 'hr' },
      source: 'menu',
    });
    expect(list.mock.calls.map(([{ parentId }]) => parentId).sort()).toEqual(['hr', null]);
    expect(names()).toEqual(['HR', 'Sales', 'Photo.png']);
    expect(screen.getByText('Files moved.')).toBeVisible();
    // The row that opened the dialog is gone.
    expect(row('HR')).toHaveFocus();
  });

  it('moves the whole selection with a drag onto a folder', async () => {
    let onMove!: ReturnType<typeof mover>;
    const { user } = await setup((files) => ({
      selector: { mode: 'picker' },
      move: { movable: ({ targetFolder }) => targetFolder?.id !== 'sales', onMove: (onMove = mover(files)) },
    }));
    await user.click(screen.getByRole('checkbox', { name: 'Select all visible files (2)' }));
    const data = new Map<string, string>();
    const dataTransfer = {
      get types() {
        return [...data.keys()];
      },
      files: [],
      dropEffect: '',
      effectAllowed: '',
      setData: (type: string, value: string) => void data.set(type, value),
      getData: (type: string) => data.get(type) ?? '',
    };
    const name = screen.getByText('Plan.docx');
    const start = createEvent.dragStart(name, { dataTransfer });
    fireEvent(name, start);
    expect(start.defaultPrevented).toBe(false);
    const over = (target: Element) => {
      const event = createEvent.dragOver(target, { dataTransfer });
      fireEvent(target, event);
      return event.defaultPrevented;
    };
    expect(over(row('Sales'))).toBe(false);
    expect(over(row('Photo.png'))).toBe(false);
    expect(over(node('HR'))).toBe(true);
    expect(node('HR')).toHaveAttribute('data-over');
    fireEvent.drop(node('HR'), { dataTransfer });
    await settle();
    expect(onMove.mock.calls[0]![0]).toMatchObject({
      items: [{ id: 'plan' }, { id: 'photo' }],
      source: 'drag',
    });
    expect(names()).toEqual(['HR', 'Sales']);
    expect(node('HR')).not.toHaveAttribute('data-over');
  });

  it('does not take files of another explorer', async () => {
    const onMove = vi.fn();
    await setup({ move: { onMove } });
    const dataTransfer = {
      types: ['application/x-sd-file-explorer-move'],
      files: [],
      getData: () => 'other',
      dropEffect: '',
    };
    fireEvent.drop(node('HR'), { dataTransfer });
    await settle();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('lists again after a failed list, and never moves twice', async () => {
    let onMove!: ReturnType<typeof mover>;
    const { user, ref, list, files } = await setup((all) => ({ move: { onMove: (onMove = mover(all)) } }));
    list.mockRejectedValueOnce(new Error('offline'));
    const target = files[1]!;
    let moved: boolean | undefined;
    await act(async () => {
      moved = await ref.current!.moveFiles([files[0]!], target);
    });
    expect(moved).toBe(false);
    expect(screen.getByText('Files moved, but the list could not be refreshed.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Retry refresh' }));
    expect(await screen.findByText('Files moved.')).toBeVisible();
    expect(onMove).toHaveBeenCalledOnce();
  });

  it('cancels with Escape and says so', async () => {
    let signal!: AbortSignal;
    const { ref, files } = await setup({
      move: {
        onMove: (request) => {
          signal = request.signal;
          return new Promise(() => undefined);
        },
      },
    });
    act(() => void ref.current!.moveFiles([files[0]!], files[1]!));
    expect(screen.getByText('Moving files…')).toBeVisible();
    act(() => screen.getByRole('searchbox').focus());
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
    expect(signal.aborted).toBe(true);
    expect(screen.getByText('Move cancelled.')).toBeVisible();
  });

  it('refuses what cannot move', async () => {
    const onMove = vi.fn();
    const { ref, files } = await setup({ move: { onMove } });
    const [plan, hr] = files as [Item, Item];
    const { moveFiles } = ref.current!;
    const results = await act(() =>
      Promise.all([
        moveFiles([], hr),
        moveFiles([plan, plan], hr),
        moveFiles([hr], null),
        moveFiles([plan], null),
        moveFiles([{ ...plan }], hr),
        moveFiles([plan], { ...hr }),
      ]),
    );
    expect(results).toEqual([false, false, false, false, false, false]);
    expect(onMove).not.toHaveBeenCalled();
  });
});

it('ignores keys of a dialog that a cell of the page opens', async () => {
  const { user } = await setup(
    {},
    {
      columns: [
        { id: 'x', title: 'X', render: ({ index }): ReactNode => (index ? null : <button>Inside</button>) },
      ],
    },
  );
  await user.click(screen.getByRole('button', { name: 'Inside' }));
  expect(names()).toHaveLength(4);
});

it('has test ids', async () => {
  const { container } = await setup({ upload: () => undefined, createFolder: () => undefined });
  const ids = [...container.querySelectorAll('[data-autoid]')].map((element) =>
    element.getAttribute('data-autoid'),
  );
  expect(ids).toEqual(
    expect.arrayContaining([
      'components-file-explorer-docs',
      'components-file-explorer-docs-search',
      'components-button-file-explorer-docs-upload',
      'components-file-explorer-docs-tree-root',
      'components-file-explorer-docs-tree-hr',
      'components-file-explorer-docs-item-plan',
      'components-button-file-explorer-docs-new-folder',
      'components-file-explorer-docs-view-grid',
    ]),
  );
});
