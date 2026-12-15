import { describe, expect, it } from 'vitest';
import { SD_INPUT_MASKS, sdCreateInputMask, sdResolveInputMask } from '../index.js';

describe('input mask adapters', () => {
  it('keeps the model raw, maps the caret and accepts optional slots', () => {
    const phone = SD_INPUT_MASKS.VN_PHONE;
    expect(phone.format(null).status).toBe('empty');
    expect(phone.format('0901').status).toBe('incomplete');
    expect(phone.format('0901234567')).toMatchObject({ display: '0901 234 567', status: 'valid' });
    expect(phone.parse('09801 234 567', 3)).toMatchObject({
      raw: '0980123456',
      display: '0980 123 456',
      status: 'invalid',
      selectionStart: 3,
      selectionEnd: 3,
    });
    expect(phone.parse('090 234 567', 3)).toMatchObject({ display: '0902 345 67', selectionStart: 3 });
    expect(SD_INPUT_MASKS.VN_TAX_CODE.format('0123456789')).toMatchObject({
      display: '0123456789',
      status: 'valid',
    });
    expect(SD_INPUT_MASKS.VN_TAX_CODE.format('0123456789123').display).toBe('0123456789-123');
    expect(sdCreateInputMask('+84 ####').parse('+84 1844').raw).toBe('1844');
  });
  it('supports custom tokens and rejects masks with no slots', () => {
    const pattern = /[a-z]/gi;
    const adapter = sdCreateInputMask('LL-##', {
      tokens: { L: { pattern, transform: (value) => value.toUpperCase() } },
    });
    expect(adapter.format('ab12')).toMatchObject({ display: 'AB-12', raw: 'AB12' });
    expect(pattern.lastIndex).toBe(0);
    expect(sdResolveInputMask(adapter)).toBe(adapter);
    expect(sdResolveInputMask('VN_ID')).toBe(SD_INPUT_MASKS.VN_ID);
    expect(sdResolveInputMask(null)).toBeUndefined();
    expect(() => sdCreateInputMask('')).toThrow();
    expect(() => sdCreateInputMask('...')).toThrow();
  });
});
