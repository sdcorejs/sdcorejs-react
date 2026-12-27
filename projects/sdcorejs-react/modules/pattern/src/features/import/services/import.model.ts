// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/import/services/import.model), MIT.
/** Field of a product that takes imported values. */
export type ImportField = 'code' | 'name' | 'unit' | 'price';

export const IMPORT_FIELDS: readonly {
  readonly field: ImportField;
  readonly label: string;
  readonly required: boolean;
  readonly aliases: readonly string[];
}[] = [
  {
    field: 'code',
    label: 'Mã sản phẩm',
    required: true,
    aliases: ['mã', 'ma', 'code', 'mã sản phẩm', 'ma san pham'],
  },
  {
    field: 'name',
    label: 'Tên sản phẩm',
    required: true,
    aliases: ['tên', 'ten', 'name', 'tên sản phẩm', 'ten san pham'],
  },
  {
    field: 'unit',
    label: 'Đơn vị tính',
    required: false,
    aliases: ['đơn vị', 'don vi', 'đvt', 'unit', 'đơn vị tính'],
  },
  {
    field: 'price',
    label: 'Giá bán',
    required: false,
    aliases: ['giá', 'gia', 'giá bán', 'gia ban', 'price'],
  },
];

/** Column of the source for each field. `null` leaves the field out. */
export type ImportMapping = Record<ImportField, string | null>;

/** The table read from the source: names of the columns, and rows with their values by column. */
export interface ImportSource {
  readonly columns: readonly string[];
  readonly rows: readonly Readonly<Record<string, string>>[];
}

/** What the API found in one row. */
export interface ImportPreviewRowDto {
  readonly index: number;
  readonly code: string;
  readonly name: string;
  readonly unit: string;
  readonly price: number;
  readonly result: 'new' | 'duplicate' | 'invalid';
  readonly message?: string;
}

/** What happens to a row with the code of an existing product. */
export type ImportDuplicatePolicy = 'skip' | 'overwrite';

export interface ImportCommitRes {
  readonly created: number;
  readonly updated: number;
  readonly skipped: number;
}

/** Sample source: new rows, a row with a known code and rows with errors. */
export const IMPORT_SAMPLE = [
  'Mã,Tên sản phẩm,Đơn vị,Giá bán',
  'SP-001,Nước suối 500ml (mẫu mới),Chai,6000',
  'SP-901,Sữa hạt óc chó 1L,Hộp,52000',
  'SP-902,Bánh quy yến mạch,Gói,28000',
  ',Sản phẩm thiếu mã,Cái,1000',
  'SP-903,Kẹo bạc hà,Gói,abc',
  'SP-904,Nước tăng lực 250ml,Lon,12000',
].join('\n');

/** Reads CSV with a heading line, separated by commas or semicolons. */
export function parseCsv(text: string): ImportSource {
  const [head, ...lines] = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (!head || !lines.length) return { columns: [], rows: [] };
  const separator = head.includes(';') ? ';' : ',';
  const split = (line: string) => line.split(separator).map((cell) => cell.trim().replace(/^"(.*)"$/, '$1'));
  const columns = split(head);
  const rows = lines.map((line) => {
    const cells = split(line);
    return Object.fromEntries(columns.map((column, index) => [column, cells[index] ?? '']));
  });
  return { columns, rows };
}

/** Chooses the columns by their names. */
export function guessMapping(columns: readonly string[]): ImportMapping {
  const normalized = columns.map((column) => column.trim().toLowerCase());
  const mapping = {} as ImportMapping;
  for (const { field, aliases } of IMPORT_FIELDS) {
    const index = normalized.findIndex((column) => aliases.includes(column));
    mapping[field] = columns[index] ?? null;
  }
  return mapping;
}
