// Excel files: what is written is read back here, and both sides read the same files.
import { readFile } from 'node:fs/promises';
import ExcelJS from 'exceljs';

export const driven = true;

const list = {
  name: 'Danh mục',
  headers: [{ value: 'id', display: 'Mã' }, { value: 'name' }],
  items: [{ id: 1, name: '=A1' }, { id: 'b' }],
};
/** These run in the page, so that they can hold dates. */
const options = {
  simple: () => ({
    fileName: 'a.xlsx',
    columns: [
      { field: 'code', title: 'Mã' },
      { field: 'name', title: 'Tên' },
    ],
    items: [{ code: 'A1', name: 'An' }, { code: '', name: null }, {}],
  }),
  values: () => ({
    fileName: 'b.xlsx',
    columns: [
      { field: 'v', title: 'Giá trị' },
      { field: 'f', title: 'Có định dạng', numFmt: '#,##0.00' },
    ],
    items: [
      0,
      1,
      -5,
      1.5,
      1e15,
      NaN,
      true,
      false,
      'chữ',
      ' chữ ',
      '=1+1',
      '+84 912',
      '-5',
      '@a',
      '\tx',
      '\nx',
      "'a",
      '2026-12-18',
      new Date(Date.UTC(2026, 11, 18)),
      new Date(Date.UTC(1960, 0, 1, 8, 30)),
      null,
      undefined,
      'dòng 1\ndòng 2',
    ].map((v) => ({ v, f: v })),
  }),
  looks: () => ({
    fileName: 'c.xlsx',
    columns: [
      { field: 'a', title: 'A', required: true, width: '210px' },
      { field: 'b', title: 'B', description: 'Mô tả', fill: '00AA00', fontColor: '111111', width: '50%' },
      { field: 'c', title: '=C', width: '0px' },
      { field: 'd', title: 'D', required: true, fill: 'FF0000', width: '70.5px' },
    ],
    items: [{ a: 1, b: 2, c: 3, d: 4 }],
  }),
  nameless: () => ({ columns: [{ field: 'a', title: 'A' }], items: [{ a: 1 }] }),
  empty: () => ({ fileName: 'd.xlsx', columns: [], items: [] }),
  withoutField: () => ({
    fileName: 'x.xlsx',
    columns: [
      { field: 'a', title: 'A' },
      { field: '', title: 'B' },
    ],
    items: [],
  }),
  withoutTitle: () => ({ fileName: 'x.xlsx', columns: [{ field: 'a', title: '' }], items: [] }),
};

async function saved(page, method, option, more) {
  const download = page.waitForEvent('download', { timeout: 2500 }).catch(() => undefined);
  const failure = await page.evaluate(
    ([method, source, more]) =>
      window.sd.excel[method]({ ...new Function('return (' + source + ')()')(), ...more }).then(
        () => null,
        (error) => error.message,
      ),
    [method, option.toString(), more],
  );
  if (failure) return { failure };
  const file = await download;
  if (!file) return { failure: 'no download' };
  return { name: file.suggestedFilename(), content: await readFile(await file.path()) };
}
async function cells(content) {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(content);
  return book.worksheets.map((sheet) => {
    const rows = [];
    sheet.eachRow({ includeEmpty: true }, (row, at) =>
      row.eachCell({ includeEmpty: true }, (cell, column) =>
        rows.push([at, column, cell.value, cell.type, cell.numFmt, cell.style]),
      ),
    );
    return { name: sheet.name, widths: (sheet.columns ?? []).map(({ width }) => width), rows };
  });
}
async function compareFile(step, label, { failure, name, content }) {
  // A file without a name gets a random one.
  await step(label + ', file', failure ?? name.replace(/^file_\w+/, 'file_…'));
  if (!content) return;
  for (const { name: sheet, widths, rows } of await cells(content)) {
    await step(`${label}, widths of ${sheet}`, widths);
    for (const [row, column, ...rest] of rows) await step(`${label}, ${sheet} ${row}:${column}`, rest);
  }
}

export function accept(result) {
  result.accept(
    'read',
    'React says that the file cannot be read. Angular passes on the message of the zip reader.',
    (input, angular, react) =>
      input === 'an empty file' && angular.includes('End of data') && react.includes('Không đọc được'),
  );
}

export const scenarios = {
  async exportFile({ page, step }) {
    for (const [label, option] of Object.entries(options))
      await compareFile(step, label, await saved(page, 'export', option));
    await compareFile(
      step,
      'sheets',
      await saved(page, 'export', options.simple, {
        sheets: [list, { name: '', headers: [], items: [] }, { name: 'Thiếu' }],
      }),
    );
  },
  async template({ page, step }) {
    for (const [label, option] of Object.entries(options))
      await compareFile(step, label, await saved(page, 'generateTemplate', option));
    await compareFile(
      step,
      'sheets',
      await saved(page, 'generateTemplate', options.looks, { sheets: [list] }),
    );
    await step(
      'no columns',
      (await saved(page, 'generateTemplate', options.simple, { columns: null })).failure,
    );
  },
  async csv({ page, step }) {
    for (const label of ['simple', 'values', 'looks', 'nameless', 'empty']) {
      const { name, content, failure } = await saved(page, 'exportCSV', options[label]);
      // The first mark tells Excel that the text is UTF-8.
      await step(label, [
        failure,
        name?.replace(/\d/g, '0'),
        content && [...content.toString('utf8')].join(''),
      ]);
    }
  },
  async read({ page, step, wait }) {
    const parse = (bytes, name = 'a.xlsx') =>
      page.evaluate(
        ([text, name]) => {
          const show = (value) =>
            value instanceof Date
              ? 'date ' + value.toISOString()
              : value && typeof value === 'object'
                ? Array.isArray(value)
                  ? value.map(show)
                  : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, show(item)]))
                : value === undefined
                  ? 'undefined'
                  : typeof value + ' ' + value;
          const file = new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], name);
          return window.sd.excel.parse(file).then(
            (result) => [show(result.items), result.file === file],
            (error) => ['failed', error?.message ?? String(error)],
          );
        },
        [Buffer.from(bytes).toString('base64'), name],
      );
    const book = async (rows, change) => {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Một');
      for (const [at, row] of rows.entries())
        row.forEach(
          (value, column) => value !== undefined && (sheet.getCell(at + 1, column + 1).value = value),
        );
      change?.(workbook, sheet);
      return workbook.xlsx.writeBuffer();
    };
    const kinds = [
      'chữ',
      ' cắt ',
      '',
      'SET_NULL',
      'SET_EMPTY',
      ' SET_NULL ',
      0,
      1.5,
      true,
      false,
      new Date(Date.UTC(2026, 11, 18)),
      { richText: [{ text: 'đậm' }, { text: ' thường' }] },
      { text: 'liên kết', hyperlink: 'https://a.example' },
      { formula: 'A1', result: 7 },
      { formula: 'A1', result: 'x ' },
      { formula: 'A1' },
      { error: '#N/A' },
      { formula: 'A1', result: { error: '#REF!' } },
      { text: { richText: [{ text: 'cả hai' }] }, hyperlink: 'https://a.example' },
    ];
    for (const [at, value] of kinds.entries())
      await step(
        'kind ' + at + ' ' + JSON.stringify(value),
        parse(
          await book([
            ['a', 'b'],
            [value, 'có'],
          ]),
        ),
      );
    await step(
      'keys',
      parse(
        await book([
          [' a ', undefined, 'c', { richText: [{ text: 'd' }] }, 5, '', 'a'],
          ['1', '2', '3', '4', '5', '6', '7'],
        ]),
      ),
    );
    await step('no keys', parse(await book([[], ['1', '2']])));
    await step('an empty row between', parse(await book([['a'], ['1'], [], ['2']])));
    await step('an empty item', parse(await book([['a', 'b'], ['', undefined], ['1']])));
    await step(
      'two sheets',
      parse(
        await book([['a'], ['1']], (workbook) => (workbook.addWorksheet('Hai').getCell(1, 1).value = 'z')),
      ),
    );
    await step(
      'merged',
      parse(
        await book(
          [
            ['a', 'b'],
            ['1', '2'],
            ['3', '4'],
          ],
          (_, sheet) => sheet.mergeCells('A2:A3'),
        ),
      ),
    );
    await step('an empty file', parse([]));
    await step('a file without a sheet', parse(await new ExcelJS.Workbook().xlsx.writeBuffer()));
    await step(
      'not Excel',
      parse(Buffer.from('abc')).then(([result]) => result),
    );

    const pick = async (label, file) => {
      const chooser = page.waitForEvent('filechooser');
      const result = page.evaluate(() =>
        window.sd.excel.upload().then(
          ({ items, file }) => [items, file?.name],
          (error) => ['failed', error?.name],
        ),
      );
      await (await chooser).setFiles(file);
      await step(label, result);
      await wait(50);
    };
    const buffer = Buffer.from(await book([['a'], ['1']]));
    const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    // Both refuse these files. Angular also writes the reason to the console.
    const before = page.problems.length;
    await pick('picked', { name: 'a.xlsx', mimeType, buffer });
    await pick('another kind', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') });
    await pick('an old kind', { name: 'a.xls', mimeType: 'application/vnd.ms-excel', buffer });
    await pick('upper case', { name: 'A.XLSX', mimeType, buffer });
    await pick('too large', { name: 'a.xlsx', mimeType, buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
    page.problems.splice(before);
  },
};
