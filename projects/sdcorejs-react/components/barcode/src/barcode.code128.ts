// Adapted from SDCoreJS Angular v19 at 085d4788d (components/barcode/src/barcode.code128), MIT.
// Code 128 (ISO/IEC 15417) with the sets B (ASCII 32 to 126) and C (pairs of digits). No set A and no FNC1.

/** The widths of the six elements (bar, space, …) of the values 0 to 105. Each symbol has 11 modules. */
export const CODE128_PATTERNS: readonly string[] = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 ' +
  '221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
  '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
  '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
  '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 ' +
  '231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
  '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
  '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
  '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
  '114131 311141 411131 211412 211214 211232'
).split(' ');

/** The stop symbol: 7 elements in 13 modules. */
export const CODE128_STOP_PATTERN = '2331112';

const CODE_C = 99;
const CODE_B = 100;
const START_B = 104;
const START_C = 105;
/** The smallest space on each side, in modules. */
export const CODE128_QUIET_ZONE = 10;

export type Code128Result =
  | {
      readonly ok: true;
      /** The start and the data with Code B and Code C, without the check symbol and the stop. */
      readonly symbols: readonly number[];
      readonly checksum: number;
      /** From the start to the stop. `'1'` is a dark module. */
      readonly modules: string;
    }
  | { readonly ok: false; readonly reason: 'charset' };

/** How many digits follow each other from here. */
const digitRun = (value: string, from: number) => /^[0-9]*/.exec(value.slice(from))![0].length;

const widthsToModules = (widths: string) =>
  [...widths].map((width, index) => (index % 2 ? '0' : '1').repeat(Number(width))).join('');

/**
 * Takes the fewest symbols, by annex E of ISO/IEC 15417 for the sets B and C:
 * - Starts with C for two digits alone or for four or more digits at the start, else with B.
 * - After an odd number of digits at the start, Code B comes before the last one.
 * - In B, four or more digits switch to C: before the first digit, or after it when their number is odd.
 * - In C, anything but a pair of digits switches to B.
 *
 * The value is not trimmed or repaired.
 */
export function encodeCode128(value: string): Code128Result {
  if (!/^[ -~]*$/.test(value)) return { ok: false, reason: 'charset' };
  const lead = digitRun(value, 0);
  let setC = (lead === 2 && value.length === 2) || lead >= 4;
  const symbols = [setC ? START_C : START_B];
  let index = 0;
  while (index < value.length) {
    const run = digitRun(value, index);
    if (setC) {
      if (run >= 2) {
        symbols.push(Number(value.slice(index, index + 2)));
        index += 2;
      } else {
        symbols.push(CODE_B);
        setC = false;
      }
      continue;
    }
    if (run < 4 || run % 2) symbols.push(value.charCodeAt(index++) - 32);
    if (run >= 4) {
      symbols.push(CODE_C);
      setC = true;
    }
  }
  const checksum = symbols.reduce((sum, symbol, position) => sum + position * symbol) % 103;
  const modules =
    [...symbols, checksum].map((symbol) => widthsToModules(CODE128_PATTERNS[symbol]!)).join('') +
    widthsToModules(CODE128_STOP_PATTERN);
  return { ok: true, symbols, checksum, modules };
}
