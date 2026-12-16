export type ClockUnit = 'hour' | 'minute' | 'second';

export function valueOfUnit(time: Date, unit: ClockUnit) {
  if (unit === 'hour') return time.getHours();
  if (unit === 'minute') return time.getMinutes();
  return time.getSeconds();
}

export function unitLimit(unit: ClockUnit) {
  return unit === 'hour' ? 23 : 59;
}

export function withTime(day: Date, clock: Date) {
  const result = new Date(day);
  result.setHours(clock.getHours(), clock.getMinutes(), clock.getSeconds(), 0);
  return result;
}

/** Step one unit in isolation. Crossing midnight does not move the selected day. */
export function changeUnit(time: Date, unit: ClockUnit, action: { key: string } | { text: string }) {
  const last = unitLimit(unit);
  const current = valueOfUnit(time, unit);
  let value: number;
  if ('text' in action) {
    const digits = action.text.replace(/\D/g, '').slice(0, 2);
    if (!digits) return time;
    value = Math.min(last, Number(digits));
  } else {
    switch (action.key) {
      case 'Home':
        value = 0;
        break;
      case 'End':
        value = last;
        break;
      case 'ArrowUp':
        value = current === last ? 0 : current + 1;
        break;
      case 'ArrowDown':
        value = current === 0 ? last : current - 1;
        break;
      default:
        return time;
    }
  }
  const updated = new Date(time);
  if (unit === 'hour') updated.setHours(value);
  else if (unit === 'minute') updated.setMinutes(value);
  else updated.setSeconds(value);
  return updated;
}
