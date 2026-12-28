import '@testing-library/jest-dom/vitest';
import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  SdAuditDiff,
  SdAvatarGroup,
  SdBadgePicker,
  SdBreadcrumb,
  SdButton,
  SdCard,
  SdCardGroup,
  SdModal,
  SdOrgChart,
  SdSideDrawer,
  SdTab,
  SdTabGroup,
  SdTimeline,
  SdUploadFile,
  SdViewTabs,
} from '../components/index.js';
import {
  SdDate,
  SdDateRange,
  SdEntityPicker,
  SdInput,
  SdSegmented,
  SdSelect,
  SdTime,
  SdTimeRange,
  SdTreeSelect,
} from '../forms/index.js';
import { SdIcon } from '../modules/icon/index.js';
import { ariaName } from './aria-name.js';

const name = 'Tên cho trình đọc';
const named = { 'aria-label': name };
const ab = [
  { value: 'a', display: 'A' },
  { value: 'b', display: 'B' },
];
const cases: Record<string, ReactElement> = {
  SdAuditDiff: <SdAuditDiff {...named} before={{ a: 1 }} after={{ a: 2 }} />,
  SdAvatarGroup: <SdAvatarGroup {...named} items={[{ src: null, name: 'An' }]} />,
  SdBadgePicker: <SdBadgePicker {...named} label="Nhãn" />,
  SdBreadcrumb: <SdBreadcrumb {...named} items={[{ label: 'Đơn hàng' }]} />,
  SdButton: <SdButton {...named} title="Lưu" />,
  'SdButton icon': <SdButton {...named} prefixIcon="add" tooltip="Thêm" />,
  SdCard: (
    <SdCard
      {...named}
      behavior="link"
      href="/orders"
      content={{ layout: 'entity', data: { title: 'Đơn hàng' } }}
    />
  ),
  SdCardGroup: <SdCardGroup {...named}>Đơn hàng</SdCardGroup>,
  SdDate: <SdDate {...named} label="Ngày" />,
  SdDateRange: <SdDateRange {...named} label="Kỳ" />,
  SdEntityPicker: <SdEntityPicker {...named} label="Khách" />,
  SdIcon: <SdIcon {...named} name="add" />,
  SdInput: <SdInput {...named} label="Tên" />,
  SdModal: <SdModal {...named} open />,
  SdOrgChart: <SdOrgChart {...named} items={[{ id: '1', title: 'An' }]} />,
  SdSegmented: <SdSegmented {...named} label="Kiểu" items={[{ value: 'a', label: 'A' }]} />,
  SdSelect: <SdSelect {...named} label="Tỉnh" items={ab} valueField="value" displayField="display" />,
  SdSideDrawer: <SdSideDrawer {...named} open />,
  SdTab: (
    <SdTabGroup>
      <SdTab {...named} label="Tệp" badge={3} />
    </SdTabGroup>
  ),
  SdTime: <SdTime {...named} label="Giờ" />,
  SdTimeRange: <SdTimeRange {...named} label="Ca" />,
  SdTimeline: <SdTimeline {...named} items={[]} />,
  SdTreeSelect: <SdTreeSelect {...named} label="Phòng" items={[]} />,
  SdUploadFile: <SdUploadFile {...named} label="Tệp" />,
  SdViewTabs: <SdViewTabs {...named} views={[]} />,
};

// TypeScript takes any attribute with a hyphen in JSX, so a component that ignores this one gives no warning.
it.each(Object.entries(cases))('%s takes its name from aria-label', (_, element) => {
  render(element);
  const found = [...document.querySelectorAll('[aria-label], [title]')].filter(
    (node) => node.getAttribute('aria-label') === name,
  );
  expect(found.length).toBeGreaterThan(0);
  expect(found[0]).toHaveAccessibleName(name);
});

it('prefers aria-label and ignores blank names', () => {
  expect(ariaName({ 'aria-label': ' A ', ariaLabel: 'B' })).toBe('A');
  expect(ariaName({ 'aria-label': ' ', ariaLabel: 'B' })).toBe('B');
  expect(ariaName({ ariaLabel: null })).toBeUndefined();
});
