import { describe, expect, it } from 'vitest';
import { find, plain } from './search';

const page = (path: string, name: string, description = '', group = 'Thành phần') => ({
  path,
  name,
  description,
  group,
});
const pages = [
  page('forms', 'Biểu mẫu', 'Gom các trường vào một biểu mẫu.', 'Hướng dẫn'),
  page('data-state', 'SdDataState', 'Trạng thái tải, rỗng và lỗi.'),
  page('tab', 'SdTabGroup'),
  page('table', 'SdTable', 'Bảng dữ liệu'),
  page('tree-table', 'Bảng dạng cây'),
  page('date', 'SdDate', 'Chọn một ngày'),
  page('date-range', 'SdDateRange', 'Chọn khoảng ngày'),
  page('modal', 'SdModal', 'Cửa sổ giữa màn hình'),
];
const names = (text: string) => find(pages, text).map(({ path }) => path);

describe('search of the documentation', () => {
  it('reads Vietnamese with and without accents', () => {
    expect(plain('Đường dẫn TỆP')).toBe('duong dan tep');
    expect(names('bieu mau')).toEqual(['forms']);
    expect(names('BIỂU MẪU')).toEqual(['forms']);
  });
  it('puts the exact name first', () => {
    expect(names('sddate')).toEqual(['date', 'date-range']);
    expect(names('table')[0]).toBe('table');
    expect(names('tab').slice(0, 2)).toEqual(['tab', 'table']);
  });
  it('knows the names of other libraries, the groups and the descriptions', () => {
    expect(names('dialog')).toEqual(['modal']);
    expect(names('datepicker')).toEqual(['date', 'date-range']);
    expect(names('huong dan')).toEqual(['forms']);
    expect(names('khoang ngay')).toEqual(['date-range']);
  });
  it('keeps the order without a query and finds nothing for nonsense', () => {
    expect(find(pages, '  ')).toBe(pages);
    expect(names('zzz')).toEqual([]);
  });
});
