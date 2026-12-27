// Adapted from SDCoreJS Angular v19 at 085d4788d (components/barcode/src/barcode.ean13), MIT.
// EAN-13 by the GS1 General Specifications, section 5.2.

const L_CODES = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(' ');
const R_CODES = L_CODES.map((code) => [...code].map((bit) => (bit === '1' ? '0' : '1')).join(''));
const G_CODES = R_CODES.map((code) => [...code].reverse().join(''));
/** The first digit has no bars. It picks L or G for the six digits of the left half. */
const LEFT_PARITY = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split(' ');

/** Without the quiet zones. */
export const EAN13_MODULES = 95;
/** The smallest spaces beside the code, in modules. */
export const EAN13_QUIET_LEFT = 11;
export const EAN13_QUIET_RIGHT = 7;
/** The guard bars at the start, in the middle and at the end, `[from, to)`. */
export const EAN13_GUARDS: readonly (readonly [number, number])[] = [
  [0, 3],
  [45, 50],
  [92, 95],
];

export type Ean13Result =
  | {
      readonly ok: true;
      /** 13 digits, with the check digit. */
      readonly digits: string;
      /** `'1'` is a dark module. */
      readonly modules: string;
    }
  | { readonly ok: false; readonly reason: 'charset' | 'length' }
  | { readonly ok: false; readonly reason: 'checksum'; readonly expected: number };

/** From the first 12 digits, with the weights 1 and 3 in turn. */
export function ean13CheckDigit(digits: string): number {
  const sum = [...digits.slice(0, 12)].reduce(
    (sum, digit, index) => sum + Number(digit) * (index % 2 ? 3 : 1),
    0,
  );
  return (10 - (sum % 10)) % 10;
}

/** Adds the check digit to 12 digits and checks it in 13. The value is not trimmed or repaired. */
export function encodeEan13(value: string): Ean13Result {
  if (/[^0-9]/.test(value)) return { ok: false, reason: 'charset' };
  if (value.length !== 12 && value.length !== 13) return { ok: false, reason: 'length' };
  const expected = ean13CheckDigit(value);
  if (value.length === 13 && Number(value[12]) !== expected)
    return { ok: false, reason: 'checksum', expected };
  const digits = value.slice(0, 12) + expected;
  const parity = LEFT_PARITY[Number(digits[0])]!;
  const left = [...digits.slice(1, 7)].map(
    (digit, index) => (parity[index] === 'L' ? L_CODES : G_CODES)[Number(digit)]!,
  );
  const right = [...digits.slice(7)].map((digit) => R_CODES[Number(digit)]!);
  return { ok: true, digits, modules: ['101', ...left, '01010', ...right, '101'].join('') };
}
