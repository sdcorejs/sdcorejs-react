import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdBarcode, type SdBarcodeProps } from './barcode.component.js';
import * as code128 from './barcode.code128.js';
import {
  SD_BARCODE_ENCODER,
  type SdBarcodeEncoder,
  type SdBarcodeError,
  type SdBarcodeMatrix,
} from './barcode.model.js';

function setup(props: SdBarcodeProps = {}, encoder?: SdBarcodeEncoder, language: 'vi' | 'en' = 'vi') {
  const errors: SdBarcodeError[] = [];
  const onError = (error: SdBarcodeError) => void errors.push(error);
  let current: SdBarcodeProps = { value: 'ABC-123', onError, ...props };
  const page = () => {
    const code = <SdBarcode {...current} />;
    return (
      <SdCoreProvider configuration={{ language }}>
        {encoder ? <SD_BARCODE_ENCODER value={encoder}>{code}</SD_BARCODE_ENCODER> : code}
      </SdCoreProvider>
    );
  };
  const { container, rerender } = render(page());
  const root = () => container.querySelector('.sd-barcode')!;
  const svg = () => root().querySelector('svg');
  return {
    errors,
    root,
    svg,
    update(more: SdBarcodeProps = {}) {
      current = { ...current, ...more };
      rerender(page());
    },
    error: () => root().querySelector('.sd-barcode__error')?.textContent,
    texts: () => [...root().querySelectorAll('text')].map((text) => text.textContent),
    viewBox: () => svg()!.getAttribute('viewBox')!.split(' ').map(Number),
    path: () => root().querySelector('path')!.getAttribute('d')!,
    /** The bars: x, y, width, height. */
    bars: () =>
      [
        ...root()
          .querySelector('path')!
          .getAttribute('d')!
          .matchAll(/M([\d.]+) ([\d.]+)h([\d.]+)v([\d.]+)h-[\d.]+z/g),
      ].map((match) => match.slice(1).map(Number) as [number, number, number, number]),
  };
}
const matrix = (rows: number, columns = rows): SdBarcodeMatrix =>
  Array.from({ length: rows }, (_, y) =>
    Array.from({ length: columns }, (_, x) => (x + y) % 3 === 0 || y === 0),
  );

describe('SdBarcode', () => {
  it('is an image with the format and the value as its name', () => {
    const { svg, update } = setup();
    expect(svg()).toHaveAttribute('role', 'img');
    expect(svg()).toHaveAccessibleName('Mã vạch Code 128: ABC-123');
    update({ ariaLabel: 'Nhãn kiện 1' });
    expect(svg()).toHaveAccessibleName('Nhãn kiện 1');
    expect(setup({}, undefined, 'en').svg()).toHaveAccessibleName('Code 128 barcode: ABC-123');
  });

  it('counts in modules and keeps the space beside the code free', () => {
    const { viewBox, bars, update } = setup();
    expect(viewBox().slice(0, 3)).toEqual([0, 0, 132]);
    expect(bars()[0]![0]).toBe(10);
    expect(bars().at(-1)![0] + bars().at(-1)![2]).toBe(132 - 10);
    update({ value: '590123412345', format: 'ean_13' });
    expect(viewBox()[2]).toBe(113);
    expect(bars()[0]![0]).toBe(11);
    expect(bars().at(-1)![0] + bars().at(-1)![2]).toBe(113 - 7);
  });

  it('draws six long guard bars and all 13 digits for EAN-13', () => {
    const { bars, svg, texts, update } = setup({ value: '590123412345', format: 'ean_13' });
    const guard = bars()[0]![3];
    expect(guard).toBeGreaterThan(bars()[2]![3]);
    expect(bars().filter(([, , , height]) => height === guard)).toHaveLength(6);
    expect(svg()).toHaveAccessibleName('Mã vạch EAN-13: 5901234123457');
    expect(texts()).toEqual(['5', '901234', '123457']);
    update({ showText: false });
    expect(texts()).toEqual([]);
  });

  it('says what is wrong and reports it once', () => {
    const { errors, svg, error, root, update } = setup({ value: 'VD-2026-01Đ' });
    const message = '"VD-2026-01Đ" có ký tự ngoài Code 128';
    update();
    update();
    expect(svg()).toBeNull();
    expect(error()).toBe(message);
    expect(root().querySelector('[data-reason=charset]')).not.toBeNull();
    expect(errors).toEqual([{ value: 'VD-2026-01Đ', format: 'code_128', reason: 'charset', message }]);
    update({ value: 'VD-2026-0141' });
    expect(error()).toBeUndefined();
    expect(svg()).not.toBeNull();
    update({ value: 'VD-2026-01Đ' });
    update({ value: 'é' });
    expect(errors.map(({ value }) => value)).toEqual(['VD-2026-01Đ', 'VD-2026-01Đ', 'é']);
  });

  it('has a sentence for each fault of an EAN-13 value', () => {
    const { errors, error, update } = setup({ value: '89350495001', format: 'ean_13' });
    expect(error()).toBe('Không tạo được mã EAN-13 từ "89350495001" (cần 12–13 chữ số)');
    update({ value: '59012341234A' });
    expect(error()).toBe('Không tạo được mã EAN-13 từ "59012341234A" (cần 12–13 chữ số)');
    update({ value: '5901234123458' });
    expect(error()).toBe('Số kiểm của "5901234123458" không đúng, số đúng là 7');
    expect(errors.map(({ reason }) => reason)).toEqual(['length', 'charset', 'checksum']);
  });

  it.each(['', null, undefined])('draws and reports nothing for %j', (value) => {
    const { root, errors } = setup({ value });
    expect(root()).toBeEmptyDOMElement();
    expect(errors).toEqual([]);
  });

  it('has its size in millimetres', () => {
    const { svg, update } = setup();
    expect(svg()).toHaveAttribute('width', '33mm');
    update({ moduleWidth: 0.5 });
    expect(svg()).toHaveAttribute('width', '66mm');
    update({ moduleWidth: null, showText: false });
    expect(svg()).toHaveAttribute('height', '12.7mm');
    update({ height: 96 });
    expect(svg()).toHaveAttribute('height', '25.4mm');
    update({ value: '590123412345', format: 'ean_13' });
    expect(svg()).toHaveAttribute('width', '37.29mm');
  });

  it('takes the defaults for values that make no sense', () => {
    const { svg } = setup({ moduleWidth: -1, height: 0, showText: false, format: 'pdf417' as never });
    expect(svg()).toHaveAttribute('width', '33mm');
    expect(svg()).toHaveAttribute('height', '12.7mm');
    expect(svg()).toHaveAttribute('data-format', 'code_128');
  });

  it('makes the code only once for a value', () => {
    const encode = vi.spyOn(code128, 'encodeCode128');
    const { root, update } = setup();
    const calls = encode.mock.calls.length;
    update();
    update({ moduleWidth: 0.3, height: 60, showText: false });
    expect(encode.mock.calls.length).toBe(calls);
    expect(root().querySelectorAll('path')).toHaveLength(1);
  });

  it('carries an id for tests only when it is given', () => {
    const { root, update } = setup();
    expect(root()).not.toHaveAttribute('data-autoid');
    update({ autoId: 'parcel' });
    expect(root()).toHaveAttribute('data-autoid', 'components-barcode-parcel');
  });
});

describe('SdBarcode with a QR code', () => {
  it('needs an encoder', () => {
    const { svg, error, errors, update } = setup({ value: 'LOC-A-01', format: 'qr_code' });
    const message = 'Chưa cấu hình bộ mã QR';
    expect(svg()).toBeNull();
    expect(error()).toBe(message);
    expect(errors).toEqual([{ value: 'LOC-A-01', format: 'qr_code', reason: 'no-encoder', message }]);
    update({ value: '' });
    expect(error()).toBeUndefined();
  });

  it('asks the encoder once for each value and level, and leaves four modules free', () => {
    const encode = vi.fn(() => matrix(21));
    const { svg, path, update } = setup(
      { value: 'LOC-A-01', format: 'qr_code', showText: false },
      { encode },
    );
    update();
    expect(encode.mock.calls).toEqual([['LOC-A-01', { format: 'qr_code', errorCorrection: 'M' }]]);
    expect(svg()).toHaveAttribute('viewBox', '0 0 29 29');
    expect(svg()).toHaveAttribute('width', '14.5mm');
    expect(svg()).toHaveAttribute('height', '14.5mm');
    expect(svg()).toHaveAccessibleName('Mã vạch QR: LOC-A-01');
    expect(path()).toMatch(/^M4 4h21v1h-21z/);
    update({ errorCorrection: 'H' });
    expect(encode.mock.lastCall).toEqual(['LOC-A-01', { format: 'qr_code', errorCorrection: 'H' }]);
    expect(encode).toHaveBeenCalledTimes(2);
  });

  it('writes a long value in at most three lines', () => {
    const { viewBox, texts, update } = setup(
      { value: 'LOC-A-01', format: 'qr_code' },
      { encode: () => matrix(21) },
    );
    expect(viewBox()[2]).toBe(29);
    expect(viewBox()[3]).toBeGreaterThan(29);
    expect(texts()).toEqual(['LOC-A-01']);
    update({ value: 'https://example.com/shipments/2026/0001/labels' });
    expect(texts()).toHaveLength(3);
    expect(texts()[2]).toMatch(/…$/);
    expect(viewBox()[2]).toBe(29);
  });

  it.each([
    [
      'throws',
      () => {
        throw new Error('data too long');
      },
    ],
    ['gives nothing', () => []],
    ['gives no square', () => matrix(21, 20)],
  ] as [string, SdBarcodeEncoder['encode']][])('says so when the encoder %s', (_, encode) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { error, errors } = setup({ value: 'a', format: 'qr_code' }, { encode });
    expect(error()).toBe('Không tạo được mã QR từ dữ liệu này');
    expect(errors.map(({ reason }) => reason)).toEqual(['encoder']);
    if (_ !== 'throws')
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('[SdBarcode]'), expect.anything());
  });
});
