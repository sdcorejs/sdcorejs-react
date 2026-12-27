import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SdApiHttpError } from '../../../../services/api/index.js';
import { apiErrorMessage, apiFieldErrors } from './api-error.js';
import { focusFirstInvalid } from './focus-first-invalid.js';
import { useFormApiErrors } from './use-form-api-errors.js';

const failure = (status: number, body: unknown) =>
  new SdApiHttpError(status, body, new Response(null, { status: 400 }));
const rejected = (errors: { field: string; message: string }[], message = 'Dữ liệu chưa hợp lệ.') =>
  failure(400, { message, errors });

describe('useFormApiErrors', () => {
  function open(start: object) {
    const { result, rerender } = renderHook((value: object) => useFormApiErrors(value), {
      initialProps: start,
    });
    return {
      errors: () => result.current.errors,
      change: rerender,
      clear: () => act(() => result.current.clear()),
      set(error: unknown) {
        let fields: string[] = [];
        act(() => void (fields = result.current.set(error)));
        return fields;
      },
    };
  }

  it('keeps the errors of the fields the form has and names them', () => {
    const form = open({ code: 'SP-001' });
    const parent = { field: 'parentId', message: 'Danh mục chỉ có tối đa 3 cấp.' };
    expect(form.set(rejected([{ field: 'code', message: 'Mã SP-001 đã được dùng.' }, parent]))).toEqual([
      'code',
    ]);
    expect(form.errors()).toEqual({ code: 'Mã SP-001 đã được dùng.' });
    // A field the form does not show is left to the message of the caller.
    expect(form.set(rejected([parent]))).toEqual([]);
    expect(form.errors()).toEqual({});
  });

  it('drops the error of a field while its value differs from the refused one', () => {
    const form = open({ code: 'SP-001', name: 'Sữa' });
    const known = { code: 'Mã SP-001 đã được dùng.' };
    form.set(rejected([{ field: 'code', message: known.code }]));
    form.change({ code: 'SP-001', name: 'Sữa tươi' });
    expect(form.errors()).toEqual(known);
    form.change({ code: 'SP-002', name: 'Sữa tươi' });
    expect(form.errors()).toEqual({});
    form.change({ code: 'SP-001', name: 'Sữa tươi' });
    expect(form.errors()).toEqual(known);
    form.clear();
    expect(form.errors()).toEqual({});
  });

  it('reads the field of a row by its path', () => {
    const form = open({ lines: [{ quantity: 1 }, { quantity: 60 }] });
    const over = { 'lines.1.quantity': 'Vượt tồn kho (còn 50).' };
    expect(form.set(rejected([{ field: 'lines.1.quantity', message: over['lines.1.quantity'] }]))).toEqual([
      'lines.1.quantity',
    ]);
    form.change({ lines: [{ quantity: 2 }, { quantity: 60 }] });
    expect(form.errors()).toEqual(over);
    form.change({ lines: [{ quantity: 2 }, { quantity: 50 }] });
    expect(form.errors()).toEqual({});
  });
});

describe('errors of the API', () => {
  it('has the first message of each field and ignores entries without a field', () => {
    const error = rejected([
      { field: 'code', message: 'Nhập mã.' },
      { field: 'code', message: 'Mã đã được dùng.' },
      { field: '', message: 'Không có field.' },
    ]);
    expect(apiFieldErrors(error)).toEqual({ code: 'Nhập mã.' });
    expect(apiFieldErrors(new Error('x'))).toEqual({});
  });

  it('has a message for every failure', () => {
    expect(apiErrorMessage(failure(0, null))).toBe('Không kết nối được máy chủ. Vui lòng thử lại.');
    expect(apiErrorMessage(rejected([{ field: 'parentId', message: 'Danh mục chỉ có tối đa 3 cấp.' }]))).toBe(
      'Dữ liệu chưa hợp lệ. Danh mục chỉ có tối đa 3 cấp.',
    );
    expect(apiErrorMessage(failure(500, null), 'Không thể lưu.')).toBe('Không thể lưu.');
    expect(apiErrorMessage(new Error('x'))).toBe('Không thể thực hiện. Vui lòng thử lại.');
  });
});

describe('focusFirstInvalid', () => {
  let host: HTMLElement;
  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
  });
  afterEach(() => host.remove());

  it('goes to the first wrong field, or says that there is none', () => {
    host.innerHTML =
      '<input id="a" /><input id="b" aria-invalid="true" /><textarea aria-invalid="true"></textarea>';
    expect(focusFirstInvalid(host)).toBe(true);
    expect(document.activeElement?.id).toBe('b');
    host.innerHTML = '<input />';
    expect(focusFirstInvalid(host)).toBe(false);
  });
});
