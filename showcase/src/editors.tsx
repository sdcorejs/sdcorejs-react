import {
  SdAutocomplete,
  SdSelect,
  SdInputColor,
  SdInputNumber,
  SdTextarea,
  type SdSelectValue,
} from '@sdcorejs/react';
import { field } from './fields';
const cities = [
  { id: 0, name: 'Đà Nẵng' },
  { id: 1, name: 'Hà Nội' },
  { id: 2, name: 'Huế' },
];
const cityProps = `label="Thành phố" items={${JSON.stringify(cities)}}
    valueField="id" displayField="name"`;
export const editors = [
  field<SdSelectValue>(
    'select',
    'SdSelect',
    'Tìm và chọn một bản ghi bằng khóa số.',
    null,
    cityProps,
    (p) => <SdSelect {...p} label="Thành phố" items={cities} valueField="id" displayField="name" />,
    'SdSelectValue',
  ),
  field<string | number | null>(
    'autocomplete',
    'SdAutocomplete',
    'Gõ vài ký tự để lọc danh sách rồi chọn một thành phố.',
    null,
    cityProps,
    (p) => <SdAutocomplete {...p} label="Thành phố" items={cities} valueField="id" displayField="name" />,
    'string | number | null',
  ),
  field<number | null>(
    'input-number',
    'SdInputNumber',
    'Nhập đơn giá với hai chữ số thập phân và giá trị tối thiểu bằng 0.',
    null,
    'label="Đơn giá" precision={2} min={0}',
    (p) => <SdInputNumber {...p} label="Đơn giá" precision={2} min={0} />,
    'number | null',
  ),
  field<string | null>(
    'input-color',
    'SdInputColor',
    'Nhập mã HEX hoặc dùng bảng màu của trình duyệt.',
    '#1677ff',
    'label="Màu chủ đạo"',
    (p) => <SdInputColor {...p} label="Màu chủ đạo" />,
    'string | null',
  ),
  field<string>(
    'textarea',
    'SdTextarea',
    'Nhập ghi chú nhiều dòng, tối đa 120 ký tự.',
    '',
    'label="Ghi chú" rows={3} maxlength={120}',
    (p) => <SdTextarea {...p} label="Ghi chú" rows={3} maxlength={120} />,
    'string',
  ),
];
