import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode, useLayoutEffect, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import {
  SD_PRINT_SHEET_ADAPTER,
  sdWindowPrintSheetAdapter,
  type SdPrintSheetAdapter,
} from './print-sheet.adapter.js';
import { SdPrintSheet, type SdPrintSheetProps, type SdPrintSheetRef } from './print-sheet.component.js';
import type { SdPaper } from './print-sheet.model.js';

/** Notes the calls in order, and closes the dialog when it is told to. */
class Printer implements SdPrintSheetAdapter {
  readonly log: string[] = [];
  readonly waiting = new Set<() => void>();
  print = vi.fn(() => void this.log.push('print'));
  onAfterPrint(callback: () => void) {
    this.waiting.add(callback);
    return () => void this.waiting.delete(callback);
  }
  close() {
    for (const callback of [...this.waiting]) callback();
  }
}
let printer: Printer;
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  printer = new Printer();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

const frame = (children: ReactNode, theme: 'light' | 'dark' = 'light') => (
  <SdCoreProvider configuration={{ theme }}>
    <SD_PRINT_SHEET_ADAPTER value={printer}>{children}</SD_PRINT_SHEET_ADAPTER>
  </SdCoreProvider>
);
function setup<T>(props: SdPrintSheetProps<T>, theme?: 'light' | 'dark') {
  let current: SdPrintSheetProps<T> = { autoId: 'x', ...props };
  const ref: { current: SdPrintSheetRef | null } = { current: null };
  const page = () => frame(<SdPrintSheet ref={ref} {...current} />, theme);
  const { container, rerender, unmount } = render(page());
  const part = (name = '') =>
    container.querySelector<HTMLElement>(`[data-autoid="components-print-sheet-x${name && '-' + name}"]`);
  return {
    container,
    unmount,
    part,
    print: () => ref.current!.print(),
    button: () => within(part('print')!).getByRole<HTMLButtonElement>('button'),
    update(more: SdPrintSheetProps<T>) {
      current = { ...current, ...more };
      rerender(page());
    },
  };
}
const receipt = (
  <>
    <div className="title">Phiếu thu PT-0001</div>
    <a href="#note">Ghi chú</a>
  </>
);
type Sku = { code: string; valid: boolean };
const skus = (count: number, invalid: number[] = []): Sku[] =>
  Array.from({ length: count }, (_, index) => ({
    code: 'SKU-' + (index + 1),
    valid: !invalid.includes(index),
  }));
/** Fails twice while it is rendered. */
function Code({ sku, onInvalid }: { sku: Sku; onInvalid: (message: string) => void }) {
  useLayoutEffect(() => {
    if (sku.valid) return;
    onInvalid('Mã không hợp lệ');
    onInvalid('Mã không hợp lệ');
  }, [sku, onInvalid]);
  return <span>{sku.code}</span>;
}
const label: SdPrintSheetProps<Sku>['renderLabel'] = ({ item, fail }) => <Code sku={item} onInvalid={fail} />;
const settle = () => act(async () => {});
const styles = () => [...document.head.querySelectorAll('style[data-sd-print-sheet]')];
const marks = () => document.querySelectorAll('[data-sd-print-path], [data-sd-print-root]');

describe('SdPrintSheet with a document', () => {
  it('shows the children on a page of the paper, with a toolbar', () => {
    const { part, button, container } = setup({
      paper: 'A5',
      papers: ['A4', 'A5'],
      toolbar: <button type="button">Lưu nháp</button>,
      children: receipt,
    });
    expect(part()).toHaveAttribute('data-mode', 'document');
    expect(part('page-1')).toHaveTextContent('Phiếu thu PT-0001');
    const pages = container.querySelector<HTMLElement>('.sd-print-sheet__pages')!;
    expect(pages.style.getPropertyValue('--sd-print-sheet-page-width')).toBe('148mm');
    expect(pages.style.getPropertyValue('--sd-print-sheet-area-height')).toBe('190mm');
    expect(within(part('paper')!).getByRole('combobox')).toHaveAccessibleName(/Khổ giấy/);
    for (const name of ['copies', 'start-at', 'summary']) expect(part(name)).toBeNull();
    expect(button()).toHaveTextContent('In');
    expect(button()).toBeEnabled();
    expect(within(part('toolbar')!).getByText('Lưu nháp')).toBeVisible();
  });

  it('says why it can not print an empty document, also when it changes on its own', async () => {
    const { part, button, update } = setup({ children: null });
    expect(button()).toBeDisabled();
    expect(part('reason')).toHaveTextContent('Chưa có dữ liệu để in');
    update({ children: receipt });
    await settle();
    expect(button()).toBeEnabled();
    expect(part('reason')).toBeNull();
    const area = part('page-1')!.querySelector('.sd-print-sheet__area')!;
    update({ children: <span className="late" /> });
    await settle();
    expect(button()).toBeEnabled();
    act(() => area.querySelector('.late')!.replaceWith('  '));
    await settle();
    expect(button()).toBeDisabled();
  });

  it('keeps the paper light in the dark theme', () => {
    const { part } = setup({ children: receipt }, 'dark');
    expect(part('page-1')!.closest('[data-sd-theme]')).toHaveAttribute('data-sd-theme', 'light');
    expect(part('preview')!.closest('[data-sd-theme]')).toHaveAttribute('data-sd-theme', 'dark');
  });

  it('is a named region that can be reached and read', () => {
    const { part } = setup({ children: receipt });
    const region = screen.getByRole('region', { name: 'Xem trước bản in' });
    expect(region).toBe(part('preview'));
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toHaveAccessibleDescription('Trang 1/1 · tỉ lệ 100%');
    expect(region.closest('[aria-hidden=true]')).toBeNull();
  });

  it('hides the toolbar and the preview, but keeps the pages for the print', () => {
    const { part } = setup({ children: receipt, hideToolbar: true, preview: false });
    expect(part('toolbar')).toBeNull();
    expect(part('preview')).toHaveAttribute('data-preview', 'false');
    expect(part('page-1')).toHaveTextContent('Phiếu thu');
  });

  it('counts the pages of a long document, and fits them to the width', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(32 + 400);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const height = this.classList.contains('sd-print-sheet__ruler') ? 100 : 250;
      return { height, width: 0 } as DOMRect;
    });
    const { part, container, update } = setup({ children: receipt });
    const pages = container.querySelector<HTMLElement>('.sd-print-sheet__pages')!;
    expect(Number(pages.style.zoom)).toBeCloseTo(400 / ((210 * 96) / 25.4), 2);
    expect(part('preview')).toHaveAccessibleDescription('Trang 1/3 · tỉ lệ 50%');
    expect(container.querySelectorAll('.sd-print-sheet__break')).toHaveLength(2);
    part('preview')!.scrollTop = 600;
    fireEvent.scroll(part('preview')!);
    expect(part('preview')).toHaveAccessibleDescription('Trang 2/3 · tỉ lệ 50%');
    update({ preview: 'actual' });
    expect(pages.style.zoom).toBe('1');
  });
});

describe('SdPrintSheet and its papers', () => {
  const open = (part: HTMLElement) => fireEvent.mouseDown(within(part).getByRole('combobox'));

  it('lists them with their names, and tells of the one that is chosen', async () => {
    const onPaperChange = vi.fn();
    const { part } = setup({ papers: ['A4', 'A5', 'nope' as never, 'A5'], onPaperChange, children: receipt });
    open(part('paper')!);
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'A4',
      'A5 dọc',
    ]);
    fireEvent.click(screen.getByRole('option', { name: 'A5 dọc' }));
    expect(onPaperChange.mock.calls).toEqual([['A5']]);
    expect(styles()[0]).toHaveTextContent('size: 148mm 210mm');
  });

  it('puts a paper that is not in the list first', async () => {
    const paper: SdPaper = { id: 'receipt-80', label: 'Hóa đơn 80 mm', width: 80, height: 200, unit: 'mm' };
    const { part, update } = setup({ paper, papers: ['A4', 'A5'], children: receipt });
    open(part('paper')!);
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'Hóa đơn 80 mm',
      'A4',
      'A5 dọc',
    ]);
    update({ papers: [] });
    expect(part('paper')).toBeNull();
  });

  it('leaves the paper to a parent that gives it', async () => {
    const { part } = setup({ paper: 'A4', papers: ['A4', 'A5'], children: receipt });
    open(part('paper')!);
    fireEvent.click(await screen.findByRole('option', { name: 'A5 dọc' }));
    expect(styles()[0]).toHaveTextContent('size: 210mm 297mm');
  });
});

describe('SdPrintSheet with labels', () => {
  it('counts labels and pages, with copies and used cells', () => {
    const { part, button, container, update } = setup({
      paper: 'label-100x150',
      items: skus(3),
      renderLabel: label,
    });
    expect(part('summary')).toHaveTextContent('3 nhãn · 3 trang');
    expect(button()).toHaveTextContent('In 3 nhãn');
    expect(container.querySelectorAll('.sd-print-sheet__page')).toHaveLength(3);
    expect(part('start-at')).toBeNull();
    update({ paper: 'a4-3x8', items: skus(30), startAt: 5 });
    expect(part('summary')).toHaveTextContent('30 nhãn · 2 trang');
    expect(within(part('start-at')!).getByRole('textbox')).toHaveValue('6');
    expect(part('page-1')!.querySelectorAll('.sd-print-sheet__label')).toHaveLength(24);
    expect(part('page-1')!.querySelectorAll('[data-blank]')).toHaveLength(5);
    expect(part('page-2')!.querySelectorAll('.sd-print-sheet__label')).toHaveLength(11);
    update({ items: skus(7), startAt: 0, copies: 2 });
    expect(part('summary')).toHaveTextContent('14 nhãn · 1 trang');
    expect(part('label-0')).toHaveTextContent('SKU-1');
    expect(part('label-0-1')).toHaveTextContent('SKU-1');
  });

  it('keeps the copies and the first cell itself, and tells of them', () => {
    const onCopiesChange = vi.fn();
    const onStartAtChange = vi.fn();
    const { part } = setup({
      paper: 'a4-3x8',
      items: skus(3),
      renderLabel: label,
      onCopiesChange,
      onStartAtChange,
    });
    const field = (name: string) => within(part(name)!).getByRole('textbox');
    const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
    type('copies', '4');
    type('start-at', '6');
    expect(part('summary')).toHaveTextContent('12 nhãn · 1 trang');
    expect(part('page-1')!.querySelectorAll('[data-blank]')).toHaveLength(5);
    type('start-at', '99');
    expect(field('start-at')).toHaveValue('24');
    fireEvent.focus(field('copies'));
    type('copies', '');
    expect(field('copies')).toHaveValue('');
    expect(part('summary')).toHaveTextContent('12 nhãn');
    fireEvent.blur(field('copies'));
    expect(field('copies')).toHaveValue('4');
    expect(onCopiesChange.mock.calls).toEqual([[4]]);
    expect(onStartAtChange.mock.calls).toEqual([[5], [23]]);
  });

  it('has a page for nothing', () => {
    const { part, button, update } = setup({ items: [] as Sku[], renderLabel: label });
    expect(part('empty')).toHaveTextContent('Chưa có dữ liệu để in');
    expect(screen.queryByRole('region')).toBeNull();
    expect(button()).toBeDisabled();
    expect(part('reason')).toHaveTextContent('Chưa có dữ liệu để in');
    update({ items: undefined });
    expect(part('empty')).not.toBeNull();
    update({ items: skus(1) });
    expect(part('empty')).toBeNull();
    expect(button()).toBeEnabled();
  });

  it('leaves a label that failed out of the print and tells of it once', async () => {
    const onError = vi.fn();
    const { part, button, update } = setup({
      paper: 'label-100x150',
      items: skus(3, [1]),
      renderLabel: label,
      onError,
    });
    await settle();
    const failure = { index: 1, message: 'Mã không hợp lệ' };
    expect(onError.mock.calls).toEqual([[failure]]);
    expect(part('label-1')).toHaveAttribute('data-failed', 'true');
    expect(part('label-1')).toHaveTextContent('Nhãn 2: Mã không hợp lệ');
    expect(part('label-0')).not.toHaveAttribute('data-failed');
    expect(part('page-2')).toHaveAttribute('data-dropped', 'true');
    expect(part('page-1')).not.toHaveAttribute('data-dropped');
    expect(screen.getByRole('alert')).toHaveTextContent('1 nhãn lỗi, sẽ bị bỏ qua khi in');
    expect(part('summary')).toHaveTextContent('2 nhãn · 2 trang');
    expect(button()).toHaveTextContent('In 2 nhãn');
    onError.mockClear();
    update({ copies: 2 });
    await settle();
    expect(onError.mock.calls).toEqual([[failure], [failure]]);
    expect(part('errors')).toHaveTextContent('2 nhãn lỗi');
    expect(part('summary')).toHaveTextContent('4 nhãn · 4 trang');
  });

  it('does not render the labels anew for another list of the same items', async () => {
    const items = skus(2, [1]);
    const onError = vi.fn();
    const { part, update } = setup({ items, renderLabel: label, onError });
    await settle();
    const first = part('label-0');
    update({ items: [...items] });
    await settle();
    expect(part('label-0')).toBe(first);
    expect(onError).toHaveBeenCalledTimes(1);
    update({ items: [items[0]!] });
    expect(part('label-0')).not.toBe(first);
    expect(part('errors')).toBeNull();
  });

  it('can not print when all labels failed', async () => {
    const { part, button } = setup({ items: skus(2, [0, 1]), renderLabel: label });
    await settle();
    expect(button()).toBeDisabled();
    expect(part('reason')).not.toBeNull();
    expect(part('summary')).toHaveTextContent('0 nhãn · 0 trang');
  });

  it('takes a failure during the render', async () => {
    const { part } = setup({
      items: ['a', 'b'],
      renderLabel({ item, fail }) {
        if (item === 'b') fail('no');
        return <b>{item}</b>;
      },
    });
    await settle();
    expect(part('label-1')).toHaveAttribute('data-failed', 'true');
    expect(part('summary')).toHaveTextContent('1 nhãn');
  });
});

describe('SdPrintSheet.print()', () => {
  const parcels = { paper: 'label-100x150', items: skus(3), renderLabel: label } as const;

  it('waits until the content is ready', async () => {
    const { part, button, print, update } = setup({
      ...parcels,
      ready: false,
      progress: { done: 2, total: 3 },
    });
    expect(part('preparing')).toHaveTextContent('Đang chuẩn bị bản in (2/3 nhãn)…');
    expect(button()).toHaveAttribute('aria-busy', 'true');
    const done = vi.fn();
    const job = print().then(done);
    await settle();
    expect(printer.log).toEqual([]);
    update({ progress: null });
    expect(part('preparing')).toHaveTextContent('Đang chuẩn bị bản in…');
    update({ ready: true });
    await settle();
    expect(part('preparing')).toBeNull();
    expect(printer.log).toEqual(['print']);
    expect(done).not.toHaveBeenCalled();
    await act(async () => {
      printer.close();
      await job;
    });
    expect(done).toHaveBeenCalled();
  });

  it('ends with an error when the sheet is removed first', async () => {
    const waiting = setup({ ...parcels, ready: false });
    const first = waiting.print();
    waiting.unmount();
    await expect(first).rejects.toThrow(/removed/);
    const open = setup(parcels);
    const second = open.print();
    expect(printer.waiting.size).toBe(1);
    open.unmount();
    await expect(second).rejects.toThrow(/removed/);
    expect(printer.waiting.size).toBe(0);
  });

  it('tells of the start before the dialog and of the end after it, then gives the focus back', async () => {
    const { part, button } = setup({
      ...parcels,
      onBeforePrint: () => void printer.log.push('before'),
      onAfterPrint: () => void printer.log.push('after'),
    });
    fireEvent.click(button());
    // Without a wait: some browsers only open the dialog during the click.
    expect(printer.log).toEqual(['before', 'print']);
    button().blur();
    printer.close();
    await settle();
    expect(printer.log).toEqual(['before', 'print', 'after']);
    expect(button()).toHaveFocus();
    expect(part('live')).toHaveTextContent('Đã gửi 3 nhãn tới hộp thoại in');
    expect(printer.waiting.size).toBe(0);
  });

  it('announces a document', async () => {
    const { part, print } = setup({ children: receipt });
    await act(async () => {
      const job = print();
      printer.close();
      await job;
    });
    expect(part('live')).toHaveTextContent('Đã gửi bản in tới hộp thoại in');
  });

  it('shares the promise of an open dialog, and passes an error of the adapter on', async () => {
    const { button, print } = setup(parcels);
    const first = print();
    const second = print();
    expect(printer.print).toHaveBeenCalledTimes(1);
    await act(async () => {
      printer.close();
      await Promise.all([first, second]);
    });
    printer.print.mockImplementation(() => {
      throw new Error('blocked');
    });
    await expect(print()).rejects.toThrow('blocked');
    expect(printer.waiting.size).toBe(0);
    fireEvent.click(button());
    await settle();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[SdPrintSheet]'), expect.any(Error));
  });

  it('leaves Ctrl+P and Cmd+P to the browser', () => {
    setup(parcels);
    for (const key of [{ ctrlKey: true }, { metaKey: true }])
      expect(fireEvent.keyDown(document.body, { key: 'p', ...key })).toBe(true);
    expect(printer.log).toEqual([]);
  });

  it('uses the window without an adapter', () => {
    const target = new EventTarget();
    const print = vi.fn();
    const adapter = sdWindowPrintSheetAdapter(Object.assign(target, { print }) as unknown as Window);
    const after = vi.fn();
    const off = adapter.onAfterPrint(after);
    adapter.print();
    expect(print).toHaveBeenCalledTimes(1);
    target.dispatchEvent(new Event('afterprint'));
    off();
    target.dispatchEvent(new Event('afterprint'));
    expect(after).toHaveBeenCalledTimes(1);
  });
});

describe('the page style of SdPrintSheet', () => {
  const app = (props: SdPrintSheetProps) =>
    frame(
      <main>
        <nav>Menu</nav>
        <section>
          <header>Phiếu xuất</header>
          <SdPrintSheet paper="A5" {...props}>
            Nội dung
          </SdPrintSheet>
        </section>
      </main>,
    );

  it('is one style in the head, with the way to the sheet marked', () => {
    const { container, unmount } = render(app({}));
    expect(styles()).toHaveLength(1);
    expect(styles()[0]!.textContent).toContain('@page { size: 148mm 210mm; margin: 10mm; }');
    expect(styles()[0]).not.toHaveAttribute('media');
    const sheet = container.querySelector('.sd-print-sheet')!;
    expect(sheet).toHaveAttribute('data-sd-print-root');
    for (let element = sheet.parentElement; element; element = element.parentElement)
      expect(element).toHaveAttribute('data-sd-print-path');
    expect(container.querySelector('nav')).not.toHaveAttribute('data-sd-print-path');
    expect(container.querySelector('header')).not.toHaveAttribute('data-sd-print-path');
    unmount();
    expect(styles()).toHaveLength(0);
    expect(marks()).toHaveLength(0);
  });

  it('follows the paper, the orientation and the margin', () => {
    const { rerender } = render(app({ orientation: 'landscape' }));
    const page = () => styles()[0]!.textContent;
    expect(page()).toContain('size: 210mm 148mm; margin: 10mm;');
    rerender(app({ paper: 'label-50x30' }));
    expect(page()).toContain('size: 50mm 30mm; margin: 2mm;');
    rerender(app({ paper: 'label-50x30', margin: '4mm 6mm' }));
    expect(page()).toContain('size: 50mm 30mm; margin: 4mm 6mm;');
    rerender(app({ paper: { id: 'tag', width: 60, height: 40, unit: 'mm' } }));
    expect(page()).toContain('size: 60mm 40mm; margin: 10mm;');
    expect(styles()).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns of a margin that it does not know', () => {
    render(app({ margin: '1in' }));
    expect(styles()[0]!.textContent).toContain('size: 148mm 210mm; margin: 10mm;');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"1in"'));
  });

  it('belongs to the first of two sheets, and to the second when the first is gone', async () => {
    const both = (first: boolean) =>
      frame(
        <>
          {first && <SdPrintSheet key="1" autoId="one" paper="A5" children="1" />}
          <SdPrintSheet key="2" ref={second} autoId="two" paper="label-50x30" children="2" />
        </>,
      );
    const second: { current: SdPrintSheetRef | null } = { current: null };
    const { container, rerender } = render(both(true));
    const button = (name: string) =>
      container.querySelector(`[data-autoid="components-print-sheet-${name}-print"] button`);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Another sheet'));
    expect(styles()).toHaveLength(1);
    expect(styles()[0]!.textContent).toContain('size: 148mm 210mm');
    expect(button('one')).toBeEnabled();
    expect(button('two')).toBeDisabled();
    await expect(second.current!.print()).rejects.toThrow(/Another sheet is active/);
    expect(printer.log).toEqual([]);
    rerender(both(false));
    expect(styles()).toHaveLength(1);
    expect(styles()[0]!.textContent).toContain('size: 50mm 30mm; margin: 2mm;');
    expect(button('two')).toBeEnabled();
  });

  it('is off as long as the sheet is hidden, so that the browser prints the page', () => {
    const { container } = render(app({}));
    const sheet = container.querySelector('.sd-print-sheet')!;
    const rects = vi.spyOn(sheet, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
    window.dispatchEvent(new Event('beforeprint'));
    expect(styles()[0]).toHaveAttribute('media', 'not all');
    expect(marks()).toHaveLength(0);
    rects.mockReturnValue([{}] as unknown as DOMRectList);
    window.dispatchEvent(new Event('beforeprint'));
    expect(styles()[0]).not.toHaveAttribute('media');
    expect(sheet).toHaveAttribute('data-sd-print-root');
  });

  it('survives the double effects of StrictMode', async () => {
    const { container } = render(<StrictMode>{app({ autoId: 'x' })}</StrictMode>);
    expect(styles()).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector('.sd-print-sheet__print button')!);
    expect(printer.log).toEqual(['print']);
    printer.close();
    await settle();
  });
});
