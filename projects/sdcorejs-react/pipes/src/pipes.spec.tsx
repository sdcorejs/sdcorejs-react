import { act, render, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../core/index.js';
import type { ISdCoreConfiguration } from '../../configurations/index.js';
import {
  SdTimeDifferent,
  sdEmpty,
  sdFormatDate,
  sdFormatDatetime,
  sdFormatNumber,
  sdSafeHtml,
  sdView,
  useSdFormat,
} from '../index.js';

it('shows missing values as two dashes', () => {
  for (const value of [null, undefined, '']) {
    expect(sdEmpty(value)).toBe('--');
    expect(sdView(value)).toBe('--');
  }
  expect(sdEmpty(0)).toBe(0);
  expect([0, false, 'Xong', NaN, []].map(sdView)).toEqual(['0', 'false', 'Xong', '--', '--']);
  expect(sdView(['A', null, ['B', NaN]])).toBe('A, --, B, --');
});

it('formats dates and returns null for a missing or invalid one', () => {
  const at = new Date(2025, 5, 20, 14, 30, 5);
  expect(sdFormatDate(at)).toBe('20/06/2025');
  expect(sdFormatDate('2025-06-20', 'yyyy-MM-dd')).toBe('2025-06-20');
  expect(sdFormatDatetime(at)).toBe('20/06/2025 14:30:05');
  expect(sdFormatDatetime(at, 'HH:mm dd/MM/yyyy')).toBe('14:30 20/06/2025');
  for (const value of [null, undefined, '', 'not-a-date']) {
    expect(sdFormatDate(value)).toBeNull();
    expect(sdFormatDatetime(value)).toBeNull();
  }
  const expected = sdFormatDatetime('2026-07-09T08:49:29.851Z');
  for (const value of ['2026-07-09T08:49:29.851409Z', '2026-07-09T15:49:29.851+0700'])
    expect(sdFormatDatetime(value)).toBe(expected);
});

it('formats numbers in both conventions', () => {
  expect(sdFormatNumber(1234567.891)).toBe('1,234,567.89');
  expect(sdFormatNumber('1234.5', 1, '1.234.567,89')).toBe('1.234,5');
  expect(sdFormatNumber(0, 0)).toBe('0');
  for (const value of ['abc', '', null, undefined]) expect(sdFormatNumber(value)).toBeNull();
});

it('follows the zone and the number format of the provider', () => {
  const formats = (configuration?: ISdCoreConfiguration) =>
    renderHook(() => useSdFormat(), {
      wrapper: ({ children }) => <SdCoreProvider configuration={configuration}>{children}</SdCoreProvider>,
    }).result.current;
  const instant = '1960-05-19T16:00:00Z';
  const saigon = formats({ timeZone: 'Asia/Ho_Chi_Minh', format: { number: '1.234.567,89' } });
  expect(saigon.date(instant)).toBe('20/05/1960');
  expect(saigon.datetime(instant)).toBe('20/05/1960 00:00:00');
  expect(saigon.date('1960/05/20')).toBe('20/05/1960');
  expect(saigon.number(1234.5, 1)).toBe('1.234,5');
  expect(saigon.number(1234.5, 1, '1,234,567.89')).toBe('1,234.5');
  expect(formats({ timeZone: 'Asia/Bangkok' }).datetime(instant)).toBe('19/05/1960 23:00:00');
});

it('cleans HTML unless the application wrote it', () => {
  expect(sdSafeHtml('<b id="x" style="position:fixed" onclick="y()">a</b><script>z()</script>')).toEqual({
    __html: '<b>a</b>',
  });
  expect(sdSafeHtml('<script>alert(1)</script>')).toEqual({ __html: '' });
  expect(sdSafeHtml('<svg></svg>', true)).toEqual({ __html: '<svg></svg>' });
  expect(sdSafeHtml(0)).toEqual({ __html: '0' });
  for (const empty of [null, undefined, '']) expect(sdSafeHtml(empty)).toBeUndefined();
  const { container } = render(<p dangerouslySetInnerHTML={sdSafeHtml('<mark>a</mark>')} />);
  expect(container.querySelector('mark')).toHaveTextContent('a');
});

it('keeps the structure and every visible word of HTML from data', () => {
  const clean = (html: string) => sdSafeHtml(html)!.__html;
  for (const same of [
    '<section><h2>Ghi chú</h2><details open=""><summary>Thêm</summary>a</details></section>',
    '<video src="/huong-dan.mp4" poster="/anh.png" controls=""></video>',
    '<table><tbody><tr><td colspan="2" bgcolor="red">a</td></tr></tbody></table>',
  ])
    expect(clean(same)).toBe(same);
  expect(clean('<p>Bấm <button onclick="x()">Gửi</button></p>')).toBe('<p>Bấm Gửi</p>');
  expect(clean('<select><option>A</option></select><textarea>&lt;b></textarea>')).toBe('A&lt;b&gt;');
  expect(clean('<form>a <input name="childNodes"><b onclick="x()">b</b></form>c')).toBe('a <b>b</b>c');
  expect(clean('x<col>giữ lại</col>')).toBe('xgiữ lại');
  // An attribute from data must not switch the theme or the behavior of a component.
  expect(clean('<p data-sd-theme="dark" data-toggle="x">a</p>')).toBe('<p>a</p>');
  expect(clean('<video src="javascript:x" poster="data:text/html,x"></video>')).toBe('<video></video>');
});

describe('SdTimeDifferent', () => {
  const now = new Date(2026, 11, 17, 9, 0, 0).getTime();
  beforeEach(() => void vi.useFakeTimers({ now }));
  afterEach(() => void vi.useRealTimers());
  const ago = (seconds: number) => new Date(now - seconds * 1000);
  const pass = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));

  it('shows the age, then the date, and stops the timer', () => {
    const { container, unmount } = render(
      <>
        <SdTimeDifferent value={ago(58)} different="second" />
        <SdTimeDifferent value={ago(7200)} different="day" />
      </>,
    );
    const texts = () => [...container.querySelectorAll('time')].map(({ textContent }) => textContent);
    expect(vi.getTimerCount()).toBe(1);
    expect(texts()).toEqual(['58 giây trước', '2 giờ trước']);
    pass(1);
    expect(texts()[0]).toBe('59 giây trước');
    pass(1);
    expect(texts()[0]).toBe('17/12/2026');
    pass(3600);
    expect(texts()[1]).toBe('3 giờ trước');
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('counts a date without a time from midnight of the local day', () => {
    const { container } = render(<SdTimeDifferent value="2026-12-16" different="day" />);
    expect(container).toHaveTextContent('1 ngày trước');
  });

  it('speaks the language of the provider', () => {
    const view = (language: 'en' | 'ja') => (
      <SdCoreProvider configuration={{ language }}>
        <SdTimeDifferent value={ago(119)} different="hour" />
      </SdCoreProvider>
    );
    const { container, rerender } = render(view('en'));
    expect(container).toHaveTextContent('2 minutes ago');
    rerender(view('ja'));
    expect(container).toHaveTextContent('2 分前');
  });

  it('needs no timer for an old, future or invalid date', () => {
    const { container } = render(
      <>
        <SdTimeDifferent value={ago(120)} different="second" />
        <SdTimeDifferent value={ago(-86_400)} different="day" format="dd/MM" />
        <SdTimeDifferent value={ago(5)} />
        <SdTimeDifferent value="not-a-date" different="day" />
        <SdTimeDifferent value={null} different="day" />
      </>,
    );
    expect(vi.getTimerCount()).toBe(0);
    expect([...container.querySelectorAll('time')].map(({ textContent }) => textContent)).toEqual([
      '17/12/2026',
      '18/12',
      '17/12/2026',
    ]);
  });

  it('reads the date in the zone of the provider and renders the date on the server', () => {
    const view = (
      <SdCoreProvider configuration={{ timeZone: 'Asia/Ho_Chi_Minh' }}>
        <SdTimeDifferent value="1960-05-19T16:00:00Z" different="day" />
      </SdCoreProvider>
    );
    expect(render(view).container).toHaveTextContent('20/05/1960');
    expect(renderToString(<SdTimeDifferent value={ago(5)} different="day" />)).toContain('>17/12/2026<');
  });
});
