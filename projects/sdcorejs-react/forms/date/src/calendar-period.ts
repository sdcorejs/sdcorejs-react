import { offsetDay, offsetMonth } from './date-adapter.js';

export type CalendarView = 'month' | 'year' | 'multi-year';
const yearsPerPage = 24;

export function clampDate(day: Date, min: Date | null, max: Date | null) {
  if (min && (day < min || (max && max < min))) return min;
  if (max && day > max) return max;
  return day;
}

/** The first column of a month: Monday (1) in Vietnamese and Chinese, else Sunday (0). As in Angular at f10b97102. */
export const firstDayOfWeek = (language: string) => (language === 'vi' || language === 'zh' ? 1 : 0);

/** A page starts on the first of a month, regardless of which day has keyboard focus. */
export function calendarPage(
  active: Date,
  view: CalendarView,
  min: Date | null,
  max: Date | null,
  firstDay = 1,
) {
  const monthStart = offsetDay(active, 1 - active.getDate());
  if (view === 'month') {
    const after = offsetMonth(monthStart, 1);
    const leading = (monthStart.getDay() - firstDay + 7) % 7;
    const count = offsetDay(after, -1).getDate();
    return {
      first: monthStart,
      after,
      leading,
      count,
      index: active.getDate() - 1,
      columns: 7,
      step: 0,
      months: 1,
    };
  }
  const years = view === 'multi-year';
  const year = active.getFullYear();
  // Material lines up the last year with max. Without max, pages start at min or year zero.
  const origin = max ? max.getFullYear() - yearsPerPage + 1 : (min?.getFullYear() ?? 0);
  const firstYear = years ? origin + Math.floor((year - origin) / yearsPerPage) * yearsPerPage : year;
  const first = offsetMonth(monthStart, (firstYear - year) * 12 - active.getMonth());
  const months = years ? yearsPerPage * 12 : 12;
  return {
    first,
    after: offsetMonth(first, months),
    leading: 0,
    count: years ? yearsPerPage : 12,
    index: years ? year - firstYear : active.getMonth(),
    columns: 4,
    step: years ? 12 : 1,
    months,
  };
}

type Page = ReturnType<typeof calendarPage>;

export function jumpTo(active: Date, page: Page, index: number) {
  const delta = index - page.index;
  return page.step ? offsetMonth(active, delta * page.step) : offsetDay(active, delta);
}

export function keyboardDate(active: Date, page: Page, key: string, accelerated: boolean) {
  const { columns, index, months, count } = page;
  switch (key) {
    case 'ArrowLeft':
      return jumpTo(active, page, index - 1);
    case 'ArrowRight':
      return jumpTo(active, page, index + 1);
    case 'ArrowUp':
      return jumpTo(active, page, index - columns);
    case 'ArrowDown':
      return jumpTo(active, page, index + columns);
    case 'Home':
      return jumpTo(active, page, 0);
    case 'End':
      return jumpTo(active, page, count - 1);
    case 'PageUp':
    case 'PageDown': {
      const pages = accelerated ? (months === 1 ? 12 : 10) : 1;
      return offsetMonth(active, (key === 'PageUp' ? -1 : 1) * months * pages);
    }
    default:
      return null;
  }
}
