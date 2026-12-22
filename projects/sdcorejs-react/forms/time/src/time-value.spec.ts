// Adapted from SDCoreJS Angular v19 at 81176b46, MIT. See package LICENSE.
import { expect, describe, it } from 'vitest';
import {
  sdCompleteTimeDigits,
  sdNormalizeTime,
  sdParseTime,
  sdTimeToMinutes,
  sdValidateTime,
} from './time-value.js';

describe('time-only value contract', () => {
  describe('parsing and normalization', () => {
    const validCases: readonly (readonly [string, string, number])[] = [
      ['00:00', '00:00', 0],
      ['9:05', '09:05', 545],
      ['23:59', '23:59', 1439],
    ];

    for (const [input, normalized, minutes] of validCases) {
      it(`normalizes ${input} to ${normalized}`, () => {
        expect(sdNormalizeTime(input)).toBe(normalized);
        expect(sdTimeToMinutes(input)).toBe(minutes);
      });
    }

    for (const input of ['24:00', '12:60', '12', '12:3', 'abc', '09:05:00']) {
      it(`rejects invalid time ${input}`, () => {
        expect(sdParseTime(input)).toBeNull();
        expect(sdNormalizeTime(input)).toBeNull();
      });
    }
  });

  describe('boundaries and step', () => {
    it('accepts inclusive min/max boundaries', () => {
      expect(sdValidateTime('08:30', { min: '08:30', max: '17:30' })).toBeNull();
      expect(sdValidateTime('17:30', { min: '08:30', max: '17:30' })).toBeNull();
    });

    it('reports min and max violations without changing the input', () => {
      expect(sdValidateTime('08:29', { min: '08:30' })).toBe('min');
      expect(sdValidateTime('17:31', { max: '17:30' })).toBe('max');
    });

    it('anchors step validation to min when present and midnight otherwise', () => {
      expect(sdValidateTime('08:45', { min: '08:30', step: 15 })).toBeNull();
      expect(sdValidateTime('08:40', { min: '08:30', step: 15 })).toBe('step');
      expect(sdValidateTime('00:10', { step: 10 })).toBeNull();
    });

    it('treats empty values as optional and malformed constraints as non-restrictive', () => {
      expect(sdValidateTime('', { min: 'invalid', max: 'invalid', step: 0 })).toBeNull();
      expect(sdValidateTime(null, { min: '08:00' })).toBeNull();
    });

    it('reports malformed non-empty values as time errors', () => {
      expect(sdValidateTime('25:00')).toBe('time');
    });
  });
});

describe('digits without a colon', () => {
  it.each([
    ['0905', '09:05', '09:05'],
    ['2359', '23:59', '23:59'],
    ['930', null, '09:30'],
    ['17', null, '17:00'],
    ['9', null, '09:00'],
    ['2460', null, null],
    ['99', null, null],
    ['09:05', null, null],
    ['ab', null, null],
    ['', null, null],
  ])('completes %j to %j while typing and %j at the end', (text, typing, final) => {
    expect(sdCompleteTimeDigits(text)).toBe(typing);
    expect(sdCompleteTimeDigits(text, true)).toBe(final);
  });
});
