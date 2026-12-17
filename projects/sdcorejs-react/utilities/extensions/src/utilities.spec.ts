import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ObjectUtilities, SdUtilities } from '../index.js';

describe('upload', () => {
  const picker = () => document.querySelector<HTMLInputElement>('input[type=file]')!;
  const choose = (...files: File[]) => {
    Object.defineProperty(picker(), 'files', { value: files });
    picker().dispatchEvent(new Event('change'));
  };
  it('resolves one file or a list, and null after cancel', async () => {
    const file = new File(['a'], 'a.PDF');
    const one = SdUtilities.upload({ extensions: ['pdf'] });
    choose(file);
    await expect(one).resolves.toBe(file);
    const many = SdUtilities.upload({ multiple: true });
    choose(file, file);
    await expect(many).resolves.toEqual([file, file]);
    const none = SdUtilities.upload();
    picker().dispatchEvent(new Event('cancel'));
    await expect(none).resolves.toBeNull();
    expect(picker()).toBeNull();
  });
  it('rejects when one file of a list is refused', async () => {
    const many = SdUtilities.upload({ multiple: true, extensions: ['pdf'] });
    choose(new File(['a'], 'a.pdf'), new File(['b'], 'b.exe'));
    await expect(many).rejects.toThrow('b.exe');
    const named = SdUtilities.upload({
      validator: (name) => (name.includes(' ') ? 'Không dùng dấu cách' : undefined),
    });
    choose(new File(['a'], 'a b.pdf'));
    await expect(named).rejects.toThrow('Không dùng dấu cách');
  });
});

describe('download', () => {
  const links: { href: string; download: string; target: string }[] = [];
  beforeEach(() => {
    links.length = 0;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      links.push({ href: this.href, download: this.download, target: this.target });
    });
  });
  afterEach(() => {
    expect(document.querySelector('a')).toBeNull();
  });
  it('saves a file of this origin and opens an external one', () => {
    SdUtilities.download('/report.csv', 'bao-cao.csv');
    SdUtilities.download('data:application/pdf,x', 'a.pdf');
    SdUtilities.download('https://example.com/a.pdf');
    expect(links.map(({ download, target }) => download || target)).toEqual([
      'bao-cao.csv',
      'a.pdf',
      '_blank',
    ]);
  });
  it('ignores an empty or unsafe address', () => {
    for (const url of [null, undefined, '', 'javascript:alert(1)', 'data:text/html,x'])
      SdUtilities.download(url);
    expect(links).toEqual([]);
  });
});

it('reads pages until every row has arrived or a page is empty', async () => {
  const load = vi.fn(async (size: number, page: number) => ({ items: page < 2 ? [page] : [], total: size }));
  await expect(SdUtilities.allWithPaging(load, 2)).resolves.toEqual([0, 1]);
  expect(load.mock.calls).toEqual([
    [2, 0],
    [2, 1],
  ]);
  await expect(SdUtilities.allWithPaging(load)).resolves.toEqual([0, 1]);
  expect(load).toHaveBeenLastCalledWith(1000, 2);
});

it('keeps the small helpers', async () => {
  expect(SdUtilities.changeAliasLowerCase('Đơn hàng #12')).toBe('don hang 12');
  expect(SdUtilities.parseQueryParams('a=1&b=x%20y&a=2')).toEqual({ a: '2', b: 'x y' });
  expect(SdUtilities.getNestedValue({ a: { b: 0 } }, 'a.b')).toBe(0);
  expect(SdUtilities.getNestedValue(null, 'a')).toBeUndefined();
  expect(SdUtilities.randomId('row')).toMatch(/^row_/);
  expect(SdUtilities.generateUuid()).not.toBe(SdUtilities.generateUuid());
  const day = (value: number) => SdUtilities.hash({ at: new Date(value) });
  expect(day(0)).not.toBe(day(1));
  expect(SdUtilities.isMobile()).toBe(false);
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  await SdUtilities.copyToClipboard('DH-1042');
  expect(writeText).toHaveBeenCalledWith('DH-1042');
  vi.stubGlobal('navigator', undefined);
  expect(SdUtilities.isMobile()).toBe(false);
  vi.unstubAllGlobals();
});

it('has no value without a path', () => {
  for (const path of ['', null]) expect(SdUtilities.getNestedValue({ a: 1 }, path as string)).toBeUndefined();
});

it('merges objects the way Core Angular does', () => {
  const base = { filter: { page: 1, size: 20 }, columns: ['a'], at: new Date(0) };
  const merged = ObjectUtilities.deepMerge<object>(base, {
    filter: { page: undefined, size: 50 },
    columns: ['b'],
  });
  expect(merged).toEqual({ filter: { page: 1, size: 50 }, columns: ['b'], at: new Date(0) });
  expect(base.filter.size).toBe(20);
  expect(ObjectUtilities.isPlainObject(new Date())).toBe(false);
});
