import { describe, expect, it } from 'vitest';
import { sdIsEmpty, sdSerializeDataValue } from '../index';
describe('QA values', () => {
  it('preserves false, zero, NaN, objects and whitespace', () => {
    for (const v of [false, 0, NaN, {}, ' ', [0]]) expect(sdIsEmpty(v)).toBe(false);
    for (const v of [null, undefined, '', []]) expect(sdIsEmpty(v)).toBe(true);
  });
  it('serializes dates, lists, primitives and cycles', () => {
    const cycle: Record<string, unknown> = {};
    cycle.self = cycle;
    expect(
      [null, undefined, '', true, 0, [], { a: 1 }, cycle, new Date(0)].map(sdSerializeDataValue),
    ).toEqual(['', '', '', 'true', '0', '[]', '{"a":1}', '', '1970-01-01T00:00:00.000Z']);
    expect(() => sdSerializeDataValue(new Date(NaN))).toThrow(RangeError);
  });
});
