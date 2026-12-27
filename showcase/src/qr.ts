// A small encoder of QR codes for the examples: bytes, up to version 6. An application installs a library for it.
import type { SdBarcodeEncoder, SdBarcodeQrErrorCorrection } from '@sdcorejs/react/components/barcode';

type Matrix = (boolean | undefined)[][];

/** For each version from 1: the bytes for repair in a block, and how many bytes of data each block has. */
const blocks: Record<SdBarcodeQrErrorCorrection, [repair: number, ...data: number[]][]> = {
  L: [
    [7, 19],
    [10, 34],
    [15, 55],
    [20, 80],
    [26, 108],
    [18, 68, 68],
  ],
  M: [
    [10, 16],
    [16, 28],
    [26, 44],
    [18, 32, 32],
    [24, 43, 43],
    [16, 27, 27, 27, 27],
  ],
  Q: [
    [13, 13],
    [22, 22],
    [18, 17, 17],
    [26, 24, 24],
    [18, 15, 15, 16, 16],
    [24, 19, 19, 19, 19],
  ],
  H: [
    [17, 9],
    [28, 16],
    [22, 13, 13],
    [16, 9, 9, 9, 9],
    [22, 11, 11, 12, 12],
    [28, 15, 15, 15, 15],
  ],
};
const levels: Record<SdBarcodeQrErrorCorrection, number> = { L: 1, M: 0, Q: 3, H: 2 };
const masks: ((y: number, x: number) => boolean)[] = [
  (y, x) => (y + x) % 2 === 0,
  (y) => y % 2 === 0,
  (_, x) => x % 3 === 0,
  (y, x) => (y + x) % 3 === 0,
  (y, x) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (y, x) => ((y * x) % 2) + ((y * x) % 3) === 0,
  (y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2 === 0,
  (y, x) => (((y + x) % 2) + ((y * x) % 3)) % 2 === 0,
];

/** Multiplies two numbers of the field with 256 elements that QR codes calculate in. */
function times(a: number, b: number): number {
  let result = 0;
  for (; b; b >>= 1) {
    if (b & 1) result ^= a;
    a = (a << 1) ^ (a & 128 ? 0x11d : 0);
  }
  return result;
}
function repairOf(data: number[], length: number): number[] {
  // The divisor is the product of (x - 2^i).
  let divisor = [1];
  for (let i = 0, root = 1; i < length; i++, root = times(root, 2))
    divisor = [...divisor, 0].map((value, k) => value ^ times(divisor[k - 1] ?? 0, root));
  const rest = [...data, ...Array<number>(length).fill(0)];
  data.forEach((_, i) => {
    const factor = rest[i]!;
    divisor.forEach((value, k) => (rest[i + k]! ^= times(value, factor)));
  });
  return rest.slice(data.length);
}
const bitsOf = (value: number, length: number) =>
  Array.from({ length }, (_, i) => ((value >> (length - 1 - i)) & 1) === 1);

function bytesOf(value: string, level: SdBarcodeQrErrorCorrection): { version: number; bytes: number[] } {
  const text = [...new TextEncoder().encode(value)];
  // The mode and the length take 12 bits, the end 4.
  const index = blocks[level].findIndex(([, ...data]) => data.reduce((a, b) => a + b) >= text.length + 2);
  if (index < 0) throw new Error('The text is too long for this example.');
  const [repair, ...sizes] = blocks[level][index]!;
  const bits = [
    bitsOf(4, 4),
    bitsOf(text.length, 8),
    ...text.map((byte) => bitsOf(byte, 8)),
    bitsOf(0, 4),
  ].flat();
  const data = Array.from({ length: bits.length / 8 }, (_, i) =>
    bits.slice(i * 8, i * 8 + 8).reduce((byte, bit) => byte * 2 + Number(bit), 0),
  );
  const capacity = sizes.reduce((a, b) => a + b);
  for (let i = 0; data.length < capacity; i++) data.push(i % 2 ? 17 : 236);
  let from = 0;
  const parts = sizes.map((size) => data.slice(from, (from += size)));
  const repairs = parts.map((part) => repairOf(part, repair));
  // One byte of each block after the other.
  const mix = (lists: number[][]) =>
    Array.from({ length: Math.max(...lists.map((list) => list.length)) }, (_, i) =>
      lists.flatMap((list) => list[i] ?? []),
    ).flat();
  return { version: index + 1, bytes: [...mix(parts), ...mix(repairs)] };
}

/** The parts of each code that do not depend on its text. */
function frame(version: number): Matrix {
  const size = 17 + 4 * version;
  const matrix: Matrix = Array.from({ length: size }, () => Array<boolean | undefined>(size).fill(undefined));
  const square = (cy: number, cx: number, reach: number, dark: (distance: number) => boolean) => {
    for (let y = cy - reach; y <= cy + reach; y++)
      for (let x = cx - reach; x <= cx + reach; x++)
        if (matrix[y] && x >= 0 && x < size)
          matrix[y]![x] = dark(Math.max(Math.abs(y - cy), Math.abs(x - cx)));
  };
  for (let i = 0; i < size; i++) matrix[6]![i] = matrix[i]![6] = i % 2 === 0;
  if (version > 1) square(size - 7, size - 7, 2, (distance) => distance !== 1);
  for (const [y, x] of [
    [3, 3],
    [3, size - 4],
    [size - 4, 3],
  ] as const)
    square(y, x, 4, (distance) => distance !== 2 && distance !== 4);
  return matrix;
}
/** Level and mask stand twice beside the corners, with ten bits for repair. */
function writeFormat(matrix: Matrix, level: number, mask: number): void {
  const size = matrix.length;
  const data = level * 8 + mask;
  let rest = data;
  for (let i = 0; i < 10; i++) rest = (rest << 1) ^ (rest >> 9 ? 0x537 : 0);
  const bits = bitsOf(((data << 10) | rest) ^ 0x5412, 15).reverse();
  bits.forEach((bit, i) => {
    if (i < 8) {
      matrix[i < 6 ? i : i + 1]![8] = bit;
      matrix[8]![size - 1 - i] = bit;
    } else {
      matrix[8]![i === 8 ? 7 : 14 - i] = bit;
      matrix[size - 15 + i]![8] = bit;
    }
  });
  matrix[size - 8]![8] = true;
}
/** How hard a code is to read: long runs, squares, patterns like a corner, and too much of one color. */
function penalty(matrix: boolean[][]): number {
  const size = matrix.length;
  const lines = [...matrix, ...matrix.map((_, x) => matrix.map((row) => row[x]!))];
  let sum = 0;
  for (const line of lines) {
    const text = line.map(Number).join('');
    for (const run of text.match(/0{5,}|1{5,}/g) ?? []) sum += run.length - 2;
    for (let i = 0; i <= size - 11; i++) if (/^(10111010000|00001011101)/.test(text.slice(i))) sum += 40;
  }
  for (let y = 1; y < size; y++)
    for (let x = 1; x < size; x++) {
      const dark = matrix[y]![x];
      if (matrix[y - 1]![x] === dark && matrix[y]![x - 1] === dark && matrix[y - 1]![x - 1] === dark)
        sum += 3;
    }
  const dark = matrix.flat().filter(Boolean).length / size ** 2;
  return sum + 10 * Math.floor(Math.abs(dark * 20 - 10));
}

export const qrEncoder: SdBarcodeEncoder = {
  encode(value, { errorCorrection }) {
    const { version, bytes } = bytesOf(value, errorCorrection);
    const candidates = masks.map((mask, number) => {
      const matrix = frame(version);
      writeFormat(matrix, levels[errorCorrection], number);
      const bits = bytes.flatMap((byte) => bitsOf(byte, 8));
      const size = matrix.length;
      let next = 0;
      // From the lower right corner in columns of two, up and down in turns. Column 6 has a pattern.
      for (let right = size - 1, up = true; right > 0; right -= right === 8 ? 3 : 2, up = !up)
        for (let i = 0; i < size; i++)
          for (const x of [right, right - 1]) {
            const y = up ? size - 1 - i : i;
            if (matrix[y]![x] === undefined) matrix[y]![x] = (bits[next++] ?? false) !== mask(y, x);
          }
      return matrix as boolean[][];
    });
    const costs = candidates.map(penalty);
    return candidates[costs.indexOf(Math.min(...costs))]!;
  },
};
