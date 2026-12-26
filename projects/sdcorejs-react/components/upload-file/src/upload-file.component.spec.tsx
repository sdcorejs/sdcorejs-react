import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { ConfigProvider } from 'antd';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/index.js';
import {
  SdUploadFile,
  SdUploadFileProvider,
  type SdUploadFileKey,
  type SdUploadFileProps,
  type SdUploadFileRef,
} from '../index.js';

const pdf = (name: string, size = 2048) => {
  const file = new File(['x'], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};
const png = (name: string) => new File([name], name, { type: 'image/png' });

/** Image sizes for `readImage`. jsdom draws nothing. */
let natural: { width: number; height: number } | undefined;
beforeEach(() => {
  natural = { width: 100, height: 80 };
  let urls = 0;
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:' + ++urls, revokeObjectURL: vi.fn() }),
  );
  vi.stubGlobal(
    'Image',
    class {
      onload?: () => void;
      onerror?: () => void;
      naturalWidth = natural?.width ?? 0;
      naturalHeight = natural?.height ?? 0;
      set src(_: string) {
        queueMicrotask(() => (natural ? this.onload?.() : this.onerror?.()));
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

function setup(props: SdUploadFileProps = {}, start: readonly SdUploadFileKey[] = []) {
  const ref = createRef<SdUploadFileRef>();
  const changed = vi.fn();
  const latest = { model: start };
  function Field(more: SdUploadFileProps) {
    const [model, setModel] = useState(start);
    return (
      <SdUploadFile
        ref={ref}
        label="Hồ sơ"
        autoId="docs"
        model={model}
        {...props}
        {...more}
        onModelChange={(next) => {
          changed(next);
          latest.model = next;
          setModel(next);
        }}
      />
    );
  }
  const ui = (more?: SdUploadFileProps) => (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <ConfigProvider theme={{ token: { motion: false } }}>
        <SdServicesProvider>
          <Field {...more} />
        </SdServicesProvider>
      </ConfigProvider>
    </SdCoreProvider>
  );
  const view = render(ui());
  const picker = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  const pick = async (...files: File[]) => {
    fireEvent.change(picker, { target: { files } });
    await act(async () => {});
  };
  return {
    ref,
    changed,
    latest,
    picker,
    pick,
    update: (more: SdUploadFileProps) => view.rerender(ui(more)),
    ...view,
  };
}

describe('adding files', () => {
  it('keeps new files in the value until they are sent', async () => {
    const onFilesChanged = vi.fn();
    const { pick, ref, latest } = setup({ type: 'document', onFilesChanged });
    const file = pdf('Hợp đồng.pdf');
    await pick(file);
    expect(screen.getByRole('button', { name: 'Hợp đồng.pdf' })).toBeVisible();
    expect(screen.getByText('PDF · 2 KB')).toBeVisible();
    expect(latest.model).toHaveLength(1);
    expect(ref.current!.getFiles()).toEqual([file]);
    expect(onFilesChanged).toHaveBeenLastCalledWith([file]);
    // The same file again changes nothing.
    await pick(file);
    expect(latest.model).toHaveLength(1);
  });

  it('refuses files with a reason next to the ones it takes', async () => {
    const user = userEvent.setup();
    const { pick, latest, picker } = setup({ type: 'document', extensions: ['.PDF', 'docx'], maxSize: 1 });
    expect(picker).toHaveAttribute('accept', '.pdf,.docx');
    expect(screen.getByText('Format: pdf, docx and up to: 1MB')).toBeVisible();
    await pick(pdf('a.pdf'), pdf('b.txt'), pdf('big.pdf', 2 * 1024 * 1024));
    expect(latest.model).toHaveLength(1);
    expect(screen.getByText('Uploaded file has invalid format: pdf, docx')).toBeVisible();
    expect(screen.getByText('Max file size: 1 MB')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Remove b.txt' }));
    expect(screen.queryByText('b.txt')).toBeNull();
    expect(latest.model).toHaveLength(1);
  });

  it('checks the size and content of images', async () => {
    const { pick, latest } = setup({ type: 'image', maxWidth: 50 });
    await pick(png('wide.png'));
    expect(screen.getByText('Images can be at most 50 px wide')).toBeVisible();
    natural = undefined;
    await pick(png('broken.png'));
    expect(screen.getByText('Uploaded file is not an image')).toBeVisible();
    expect(latest.model).toEqual([]);
  });

  it('takes no more files than allowed', async () => {
    const { pick, latest } = setup({ type: 'document', max: 2 });
    await pick(pdf('1.pdf'), pdf('2.pdf'), pdf('3.pdf'));
    expect(latest.model).toEqual([]);
    expect(await screen.findAllByText(/selected too many files/)).not.toHaveLength(0);
    expect(screen.getByText('0 / 2')).toBeVisible();
    await pick(pdf('1.pdf'), pdf('2.pdf'));
    // A full field has no button to add more.
    expect(screen.queryByRole('button', { name: 'Upload file' })).toBeNull();
  });

  it('takes files that are dropped on it, not when it is disabled', async () => {
    const { latest, update } = setup({ type: 'document' });
    const field = screen.getByRole('group', { name: 'Hồ sơ' });
    const dataTransfer = { types: ['Files'], files: [pdf('drop.pdf')] };
    fireEvent.dragEnter(field, { dataTransfer });
    expect(screen.getByText('Drop to upload')).toBeVisible();
    fireEvent.drop(field, { dataTransfer });
    await waitFor(() => expect(latest.model).toHaveLength(1));
    expect(screen.queryByText('Drop to upload')).toBeNull();
    update({ disabled: true });
    fireEvent.drop(field, { dataTransfer: { types: ['Files'], files: [pdf('late.pdf')] } });
    await act(async () => {});
    expect(latest.model).toHaveLength(1);
  });
});

describe('sending files', () => {
  it('replaces the new files with their ids, in place, with one request', async () => {
    const upload = vi.fn(async (files: File[]) => files.map(({ name }) => 'id-' + name));
    const { pick, ref, latest } = setup({ type: 'document', upload, args: { folder: 7 } }, ['old']);
    await pick(pdf('a.pdf'), pdf('b.pdf'));
    let results: unknown[] = [];
    await act(async () => {
      results = await Promise.all([ref.current!.upload(), ref.current!.upload()]);
    });
    expect(upload).toHaveBeenCalledOnce();
    expect(upload.mock.calls[0]).toEqual([[expect.any(File), expect.any(File)], { folder: 7 }]);
    expect(results).toEqual([
      ['old', 'id-a.pdf', 'id-b.pdf'],
      ['old', 'id-a.pdf', 'id-b.pdf'],
    ]);
    expect(latest.model).toEqual(['old', 'id-a.pdf', 'id-b.pdf']);
    // The name stays without asking the server.
    expect(screen.getByRole('button', { name: 'a.pdf' })).toBeVisible();
    await act(() => ref.current!.upload());
    expect(upload).toHaveBeenCalledOnce();
  });

  it('keeps the files of a failed request and sends them again', async () => {
    const user = userEvent.setup();
    const upload = vi
      .fn<(files: File[]) => Promise<string[]>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(['7']);
    const { pick, ref, latest } = setup({ type: 'document', upload });
    await pick(pdf('a.pdf'));
    await act(() => expect(ref.current!.upload()).rejects.toThrow('offline'));
    expect(screen.getByText('An error occurred during file upload')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Retry, a.pdf' }));
    await waitFor(() => expect(latest.model).toEqual(['7']));
    expect(screen.queryByText('An error occurred during file upload')).toBeNull();
  });

  it('refuses an answer without an id for each file', async () => {
    const { pick, ref, latest } = setup({ type: 'document', upload: async () => [''] });
    await pick(pdf('a.pdf'));
    const before = latest.model;
    await act(() => expect(ref.current!.upload()).rejects.toThrow('one id for each file'));
    expect(latest.model).toBe(before);
  });

  it('keeps changes that come while files are on their way', async () => {
    const user = userEvent.setup();
    let answer: (ids: string[]) => void = () => {};
    const { pick, ref, latest } = setup({
      type: 'document',
      upload: () => new Promise((resolve) => (answer = resolve)),
    });
    await pick(pdf('a.pdf'), pdf('b.pdf'));
    let sent: Promise<unknown> = Promise.resolve();
    act(() => void (sent = ref.current!.upload()));
    expect(screen.getAllByText('Uploading file…')).toHaveLength(2);
    // A file on its way goes without a question.
    await user.click(screen.getByRole('button', { name: 'Remove a.pdf' }));
    await pick(pdf('c.pdf'));
    await act(async () => {
      answer(['1', '2']);
      await sent;
    });
    expect(latest.model).toHaveLength(2);
    expect(latest.model[0]).toBe('2');
    expect(ref.current!.getFiles().map(({ name }) => name)).toEqual(['c.pdf']);
  });

  it('tells when nothing can send the files', async () => {
    const { pick, ref } = setup({ type: 'document', configurationKey: 'legal' });
    await pick(pdf('a.pdf'));
    await act(() => expect(ref.current!.upload()).rejects.toThrow('legal'));
  });
});

describe('files of the server', () => {
  it('shows every id, also one without details, and removes the right one', async () => {
    const user = userEvent.setup();
    const details = vi.fn(async () => [
      { idOrKey: '1', name: 'one.pdf', extension: 'pdf', size: 1024, cdn: 'https://cdn.example/one.pdf' },
      { idOrKey: '3', name: 'three.pdf', extension: 'pdf', cdn: 'https://cdn.example/three.pdf' },
    ]);
    const { latest } = setup({ type: 'document', details }, ['1', '2', '3']);
    expect(await screen.findByRole('button', { name: 'one.pdf' })).toBeVisible();
    expect(screen.getByRole('button', { name: '2' })).toBeVisible();
    expect(details).toHaveBeenCalledExactlyOnceWith(['1', '2', '3'], undefined);
    await user.click(screen.getByRole('button', { name: 'Remove three.pdf' }));
    await user.click(await screen.findByRole('button', { name: 'Confirm' }, { timeout: 5000 }));
    await waitFor(() => expect(latest.model).toEqual(['1', '2']));
    expect(details).toHaveBeenCalledOnce();
  });

  it('keeps the file when the question is answered with no', async () => {
    const user = userEvent.setup();
    const { changed } = setup({ type: 'document' }, ['https://cdn.example/a%20b.pdf']);
    await user.click(screen.getByRole('button', { name: 'Remove a b.pdf' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(changed).not.toHaveBeenCalled();
  });

  it('takes the handlers of the provider with the same key', async () => {
    const wrong = vi.fn();
    const details = vi.fn(async () => [{ idOrKey: 5, name: 'five.docx' }]);
    render(
      <SdUploadFileProvider configuration={{ upload: wrong, details: wrong }}>
        <SdUploadFileProvider configuration={[{ key: 'legal', upload: wrong, details }]}>
          <SdUploadFile configurationKey="legal" model={[5]} args={1} />
        </SdUploadFileProvider>
      </SdUploadFileProvider>,
    );
    expect(await screen.findByRole('button', { name: 'five.docx' })).toBeVisible();
    expect(details).toHaveBeenCalledWith([5], 1);
    expect(wrong).not.toHaveBeenCalled();
  });
});

describe('the field', () => {
  const urls = ['a', 'b', 'c', 'd'].map((name) => `https://cdn.example/${name}.png`);

  it('asks for a file when it is required', () => {
    const { ref } = setup({ required: true });
    act(() => ref.current!.formControl.markAsTouched());
    const alert = within(screen.getByRole('group', { name: 'Hồ sơ' })).getByRole('alert');
    expect(alert).toHaveTextContent('Please upload a file/image');
    expect(screen.getByRole('button', { name: 'Upload' })).toHaveAccessibleDescription(
      expect.stringContaining('Please upload a file/image'),
    );
  });

  it('shows the first images only when it is disabled, and opens the rest', async () => {
    const user = userEvent.setup();
    setup({ type: 'image', disabled: true }, urls);
    expect(screen.queryByRole('button', { name: 'Add image' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
    const last = screen.getByRole('button', { name: 'c.png' });
    expect(last).toHaveTextContent('+1');
    await user.click(last);
    const dialog = await screen.findByRole('dialog', { name: 'c.png' });
    expect(within(dialog).getByText('File 3 of 4')).toBeInTheDocument();
  });

  it('moves images with the keyboard', async () => {
    const user = userEvent.setup();
    const { latest, changed } = setup({ type: 'image' }, urls.slice(0, 3));
    screen.getByRole('button', { name: 'Move a.png' }).focus();
    await user.keyboard(' {ArrowRight}{ArrowRight}');
    expect(changed).not.toHaveBeenCalled();
    await user.keyboard(' ');
    expect(latest.model).toEqual([urls[1], urls[2], urls[0]]);
    screen.getByRole('button', { name: 'Move a.png' }).focus();
    await user.keyboard(' {ArrowLeft}{Escape}');
    expect(changed).toHaveBeenCalledOnce();
  });

  it('drags an image without opening it', () => {
    const { latest } = setup({ type: 'image' }, urls.slice(0, 3));
    const tiles = ['a', 'b', 'c'].map((name) => screen.getByRole('button', { name: name + '.png' }));
    const holders = tiles.map((tile) => tile.parentElement!);
    // Three tiles in a row, at the place they have at that moment.
    for (const holder of holders)
      holder.getBoundingClientRect = () => {
        const left = [...holder.parentElement!.querySelectorAll('[data-reorder]')].indexOf(holder) * 80;
        return { left, right: left + 72, width: 72, top: 0, bottom: 72, height: 72 } as DOMRect;
      };
    const mouse = { pointerId: 1, pointerType: 'mouse', button: 0 };
    fireEvent.pointerDown(tiles[0]!, { ...mouse, clientX: 30, clientY: 30 });
    fireEvent.pointerMove(window, { ...mouse, clientX: 33, clientY: 30 });
    expect(holders[0]).not.toHaveAttribute('data-held');
    fireEvent.pointerMove(window, { ...mouse, clientX: 60, clientY: 30 });
    expect(holders[0]).toHaveAttribute('data-held');
    fireEvent.pointerMove(window, { ...mouse, clientX: 210, clientY: 30 });
    fireEvent.pointerUp(window, { ...mouse, clientX: 210, clientY: 30 });
    fireEvent.click(tiles[0]!);
    expect(latest.model).toEqual([urls[1], urls[2], urls[0]]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('fits on one line inside a table', async () => {
    const user = userEvent.setup();
    setup({ variant: 'inline', label: undefined, maxOfImage: 2 }, urls);
    expect(screen.getByRole('button', { name: 'Upload' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'b.png' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'c.png' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'View all images' }));
    expect(await screen.findByRole('dialog', { name: 'c.png' })).toBeInTheDocument();
  });
});

describe('the viewer', () => {
  const list = ['https://cdn.example/a.png', 'https://cdn.example/b.pdf', 'https://cdn.example/c.docx'];

  it('goes through images, PDF files and other files', async () => {
    const user = userEvent.setup();
    const download = vi.fn();
    const { ref } = setup({ download }, list);
    act(() => ref.current!.preview());
    let dialog = await screen.findByRole('dialog', { name: 'a.png' });
    const image = within(dialog).getByAltText('a.png');
    expect(within(dialog).getByRole('button', { name: 'Previous file' })).toBeDisabled();
    fireEvent.load(image);
    await user.click(within(dialog).getByRole('button', { name: 'Zoom in' }));
    // The dialog fades in.
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /^110%/ })).toBeVisible());
    fireEvent.keyDown(image, { key: 'ArrowRight' });
    dialog = await screen.findByRole('dialog', { name: 'b.pdf' });
    expect(dialog.querySelector('iframe')).toHaveAttribute('src', list[1]);
    expect(within(dialog).queryByRole('button', { name: 'Zoom in' })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'c.docx' }));
    expect(within(dialog).getByText(/No preview available/)).toBeVisible();
    await user.click(within(dialog).getAllByRole('button', { name: 'Download' })[0]!);
    expect(download).toHaveBeenCalledWith(list[2], undefined);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('tells when an image does not load, and tries again', async () => {
    const user = userEvent.setup();
    const { ref } = setup({}, list);
    act(() => ref.current!.preview(list[0]));
    const dialog = await screen.findByRole('dialog', { name: 'a.png' });
    fireEvent.error(within(dialog).getByAltText('a.png'));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Could not load the file');
    await user.click(within(dialog).getByRole('button', { name: 'Retry' }));
    expect(within(dialog).getByAltText('a.png')).toBeInTheDocument();
  });
});
