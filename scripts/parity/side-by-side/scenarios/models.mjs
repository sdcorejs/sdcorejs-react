// The functions and tables of values that both libraries export: query bar, query builder, badge and languages.

import { both, oneSpelling, same } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept(result) {
  result.accept(
    'helpers',
    'Rows with a total of 0 are kept. Angular drops them.',
    both(
      (angular, react, step) =>
        step === 'pages' && same(angular.toSpliced(3, 1), react.toSpliced(3, 1)) && same(angular[3], []),
    ),
  );
  result.accept(
    'fileHelpers',
    'The name in the call wins over the name of the file.',
    both(
      (angular, react, step) => step === 'saves a file' && angular[0] === 'a.txt' && react[0] === 'other.txt',
    ),
  );
  result.accept(
    'fileHelpers',
    'React opens the address with a link, Angular with window.open. Neither gives the new page a way back.',
    both(
      (angular, react, step) =>
        step === 'other addresses' &&
        same(
          angular.map(([url, target]) => [url, target]),
          react.map(([url, target]) => [url, target]),
        ) &&
        [...angular, ...react].every(([, , rel]) => rel.includes('noopener')),
    ),
  );
  result.accept(
    'languages',
    'React has more texts, for what only React says, and none for SdInputScan and SdModalResizable, which it does not have. Nor for the buttons of a calendar: React names each one by the month or the years it opens. "Hủy" and "Xóa" are written the same way everywhere. The message of a time range names no option of the developer.',
    both((angular, react) =>
      Object.entries(angular).every(
        ([name, text]) =>
          /^core\.(component\.(input-scan|modal-resizable)|form\.calendar)\./.test(name) ||
          (name === 'core.form.time-range.incomplete' ? !!react[name] : react[name] === oneSpelling(text)),
      ),
    ),
  );
}

/** Runs in the page. Nothing here needs a component. */
const inside = (page, run, input) => page.evaluate(run, input);

const FIELDS = [
  { key: 'name', type: 'string', label: 'Tên' },
  { key: 'total', type: 'number', label: 'Tổng tiền', operators: true },
  { key: 'paid', type: 'boolean', label: 'Đã trả', trueLabel: 'Rồi', falseLabel: 'Chưa' },
  { key: 'open', type: 'boolean', label: 'Đang mở' },
  { key: 'day', type: 'date', label: 'Ngày', operators: ['EQUAL', 'NULL', 'BETWEEN'], required: true },
  { key: 'at', type: 'datetime', label: 'Lúc', defaultOperator: 'LESS_THAN' },
  { key: 'state', type: 'values', label: 'Trạng thái', operators: true, required: true, icon: 'flag' },
  { key: 'owner', type: 'lazy-values', label: 'Người giữ', operators: [] },
  { key: 'odd', type: 'color', label: 'Loại lạ' },
];
const BUILDER = [
  ...FIELDS.slice(0, 6),
  {
    key: 'state',
    type: 'values',
    label: 'Trạng thái',
    values: [
      { value: 'new', display: "Mới 'hôm nay'" },
      { value: 'done', display: 'Xong' },
    ],
  },
];
const OPERATORS = [
  ...['EQUAL', 'NOT_EQUAL', 'GREATER_THAN', 'GREATER_OR_EQUAL', 'LESS_THAN', 'LESS_OR_EQUAL'],
  ...['CONTAIN', 'NOT_CONTAIN', 'START_WITH', 'NOT_START_WITH', 'END_WITH', 'NOT_END_WITH'],
  ...['IN', 'NOT_IN', 'BETWEEN', 'NULL', 'NOT_NULL', undefined],
];
const relative = { amount: 3, direction: 'previous', unit: 'week' };
const VALUES = [
  ...[null, undefined, '', 'an', "l'an", 0, 12.5, true, false, 'NOW', 'TODAY'],
  ...[[], ['new'], ['new', 'x'], { from: 1, to: 9 }, { from: null, to: 9 }, { from: '', to: '' }, {}],
  ...[relative, { ...relative, amount: 0 }, { ...relative, unit: undefined }, { rel: 'now' }],
  ...[{ rel: 'offset', ...relative }, { rel: 'offset' }, '2026-12-25'],
];
/** The ids are counted, so the same calls in the same order give the same ids on both pages. */
const numbered = `(value) => JSON.parse(JSON.stringify(value ?? null).replace(/"(g|r|qb|x)-\\d+"/g, '"$1"'))`;

const steps = {
  async queryBarModel({ page, step }) {
    for (const name of [
      'SD_QUERY_DEFAULT_OPERATOR_BY_TYPE',
      'SD_QUERY_OPERATORS_BY_TYPE',
      'SD_QUERY_TYPE_ICON',
      'SD_QUERY_MULTI_OPERATORS',
      'SD_QUERY_NO_DATA_OPERATORS',
    ])
      await step(name, await inside(page, (name) => window.sd[name], name));
    // An unknown kind of field has no operators in either library, so it only has an icon.
    for (const name of ['sdQueryAllowedOperators', 'sdQueryDefaultOperator', 'sdQueryShowOperatorSelector'])
      await step(
        name,
        await inside(page, ([name, fields]) => fields.map((field) => window.sd[name](field)), [
          name,
          FIELDS.slice(0, -1),
        ]),
      );
    await step(
      'sdQueryFieldIcon',
      await inside(page, (fields) => fields.map((field) => window.sd.sdQueryFieldIcon(field)), FIELDS),
    );
  },
  async queryBuilderModel({ page, step }) {
    for (const name of [
      'SD_QB_DEFAULT_OPERATOR_BY_TYPE',
      'SD_QB_OPERATORS_BY_TYPE',
      'SD_QB_TYPE_ICON',
      'SD_QB_MULTI_OPERATORS',
      'SD_QB_NO_DATA_OPERATORS',
      'SD_QB_DATE_MODES',
      'SD_QB_RELATIVE_UNIT_OPTIONS',
      'SD_QB_VALUE_SOURCE_OPTIONS',
      'SD_QB_TODAY',
    ])
      await step(name, await inside(page, (name) => window.sd[name], name));
    for (const name of ['sdQbIsMultiOperator', 'sdQbIsNoDataOperator', 'sdQbSupportsFieldCompareOperator'])
      await step(
        name,
        await inside(page, ([name, list]) => list.map((operator) => window.sd[name](operator)), [
          name,
          OPERATORS,
        ]),
      );
    for (const name of ['sdQbIsRelativeDate', 'sdQbIsToday'])
      await step(
        name,
        await inside(page, ([name, list]) => list.map((value) => !!window.sd[name](value)), [name, VALUES]),
      );
    for (const name of ['sdQbAllowedOperators', 'sdQbDefaultOperator', 'sdQbFieldIcon'])
      await step(
        name,
        await inside(page, ([name, list]) => list.map((field) => window.sd[name](field)), [name, BUILDER]),
      );
    await step('icon without a field', await inside(page, () => window.sd.sdQbFieldIcon(undefined)));
    await step(
      'relative texts',
      await inside(page, () => {
        const key = window.sd.sdQbRelativeLabelKey ?? window.sd.qbRelativeLabelKey;
        return ['day', 'week', 'month', 'quarter', 'year'].flatMap((unit) => [
          key(unit, 'previous'),
          key(unit, 'next'),
        ]);
      }),
    );
    await step(
      'new nodes',
      await inside(
        page,
        (numbered) => {
          const plain = (0, eval)(numbered);
          const { sd } = window;
          const rule = sd.sdQbNewRule('total', 'EQUAL', 5, 'field', 'other');
          return [
            sd.sdQbNewGroup(),
            sd.sdQbNewGroup('OR', [rule, sd.sdQbNewRule()]),
            sd.sdQbDefaultRelative(),
            sd.sdQbId() !== sd.sdQbId(),
            sd.sdQbId('x').startsWith('x-'),
            sd.sdIsQbGroup(rule),
            sd.sdIsQbGroup(sd.sdQbNewGroup()),
          ].map(plain);
        },
        numbered,
      ),
    );
  },
  /** Every operator with every value, there and back, and the words of the preview. */
  async queryBuilderSerializer({ page, step }) {
    for (const operator of OPERATORS)
      await step(
        'rule ' + operator,
        await inside(
          page,
          ([operator, values, fields, numbered]) => {
            const plain = (0, eval)(numbered);
            const { sd } = window;
            const translate = (key, params) => key.split('.').at(-1) + (params ? JSON.stringify(params) : '');
            return values.map((value) => {
              const field = value === null ? 'state' : typeof value === 'boolean' ? 'paid' : 'total';
              const tree = sd.sdQbNewGroup('AND', [sd.sdQbNewRule(field, operator, value)]);
              const filter = sd.treeToFilter(tree);
              const back = sd.filterToTree({ field, operator, data: value });
              return plain([
                filter,
                sd.filterToTree(filter),
                back,
                sd.filterToTokens(filter, fields, translate),
                sd.filterToTokens({ field, operator, data: value }, fields),
              ]);
            });
          },
          [operator, VALUES, BUILDER, numbered],
        ),
      );
    await step(
      'nested and compared with a field',
      await inside(
        page,
        ([fields, numbered]) => {
          const plain = (0, eval)(numbered);
          const { sd } = window;
          const tree = sd.sdQbNewGroup('OR', [
            sd.sdQbNewRule('name', 'CONTAIN', "a'b"),
            sd.sdQbNewRule('total', 'GREATER_THAN', undefined, 'field', 'paid'),
            sd.sdQbNewRule('total', 'BETWEEN', undefined, 'field', 'paid'),
            sd.sdQbNewRule('total', 'EQUAL', undefined, 'field', ''),
            sd.sdQbNewGroup('AND', [
              sd.sdQbNewRule('state', 'IN', ['new', 'gone']),
              sd.sdQbNewRule(),
              sd.sdQbNewGroup('OR', []),
            ]),
            sd.sdQbNewGroup('AND', [sd.sdQbNewRule('paid', 'NULL')]),
          ]);
          const filter = sd.treeToFilter(tree);
          const again = sd.filterToTree(filter);
          return [
            filter,
            again,
            sd.treeToFilter(again),
            sd.filterToTokens(filter, fields),
            [null, undefined].map((nothing) => [
              sd.filterToTree(nothing),
              sd.filterToTokens(nothing, fields),
            ]),
            sd.treeToFilter(sd.sdQbNewGroup()),
          ].map(plain);
        },
        [BUILDER, numbered],
      ),
    );
  },
  async badgeKinds({ page, step }) {
    await step('kinds', await inside(page, () => window.sd.SD_BADGE_TYPE_OPTIONS));
    await step('icons', await inside(page, () => window.sd.SD_BADGE_ICON_PRESET));
  },
  async languages({ page, step }) {
    for (const language of ['VI', 'EN', 'JA', 'KO', 'ZH'])
      await step(language, await inside(page, (name) => window.sd[name], language + '_MESSAGES'));
    await step(
      'translate',
      await inside(page, () => {
        const { translate } = window.sd;
        return [
          translate('core.common.cancel'),
          translate('core.component.query-builder.relative.format', { amount: 3, phrase: 'tuần trước' }),
          translate('core.component.query-builder.relative.format', { amount: 0 }),
          translate('core.component.query-builder.relative.format'),
          translate('not.there', { a: 1 }),
        ];
      }),
    );
  },
  async helpers({ page, step }) {
    await step(
      'texts and paths',
      await page.evaluate(() => {
        const { SdUtilities: own } = window.sd;
        const record = { a: { b: [{ c: 5 }], n: null } };
        return {
          plain: ['Đặng Thị Ánh', ' A-b_c (d)! ', 'x  +  y', '', null, undefined, 12].map((text) =>
            own.changeAliasLowerCase(text),
          ),
          query: ['a=1&b=hai%20ba&a=2', '?a=1', '', undefined].map((text) => own.parseQueryParams(text)),
          nested: ['a.b.0.c', 'a.n.x', 'z', ''].map((path) => own.getNestedValue(record, path) ?? null),
          hash: [
            own.hash({ a: 1, b: new Date(0) }) === own.hash({ b: new Date(0), a: 1 }),
            own.hash({ b: new Date(0) }) === own.hash({ b: new Date(1) }),
            own.hash({ a: [1, 2] }) === own.hash({ a: [2, 1] }),
          ],
          ids: [
            own.randomId('p').startsWith('p_'),
            own.randomId() !== own.randomId(),
            own.generateUuid().length,
          ],
          mobile: own.isMobile(),
        };
      }),
    );
    await step(
      'pages',
      await page.evaluate(async () => {
        const all = [1, 2, 3, 4, 5];
        const calls = [];
        const read = (total) => (size, number) => {
          calls.push([size, number]);
          return Promise.resolve({ items: all.slice(size * number, size * (number + 1)), total });
        };
        const { allWithPaging } = window.sd.SdUtilities;
        return [
          await allWithPaging(read(5), 2),
          await allWithPaging(read(5)),
          await allWithPaging(read(9), 3),
          await allWithPaging(read(0), 3),
          calls,
        ];
      }),
    );
    await step('private window', await page.evaluate(() => window.sd.SdUtilities.isIncognito()));
  },
  /** Choosing files and saving them, without a component. */
  async fileHelpers({ page, step }) {
    const file = (name, size = 3) => ({ name, mimeType: 'text/plain', buffer: Buffer.alloc(size, 'a') });
    const upload = (option) =>
      page.evaluate(
        (option) =>
          window.sd.SdUtilities.upload(option).then(
            (files) => files && [files].flat().map(({ name, size }) => [name, size]),
            (error) => 'refused: ' + error.message,
          ),
        option,
      );
    const choose = async (option, files) => {
      const [chooser, answer] = [page.waitForEvent('filechooser'), upload(option)];
      const opened = await chooser;
      await opened.setFiles(files);
      return [opened.isMultiple(), await answer];
    };
    await step('one file', await choose(undefined, [file('a.txt')]));
    await step('several files', await choose({ multiple: true }, [file('a.txt'), file('b.csv')]));
    const limits = { extensions: ['TXT'], maxSizeInMb: 0.001 };
    for (const [name, size] of [['a.txt'], ['a.csv'], ['plain'], ['b.txt', 5000]]) {
      await step('limits ' + name + ' ' + size, await choose(limits, [file(name, size)]));
      await step(
        'limits, second of two ' + name + ' ' + size,
        await choose({ ...limits, multiple: true }, [file('first.txt'), file(name, size)]),
      );
    }
    const closed = upload();
    // A browser without a window closes the dialog itself.
    await page.evaluate(() =>
      document.querySelector('body > input[type=file]')?.dispatchEvent(new Event('cancel')),
    );
    await step('closed without a file', await closed);
    await step('leaves nothing on the page', await page.locator('body > input').count());

    const save = async (run) => {
      const [saved] = await Promise.all([page.waitForEvent('download'), page.evaluate(run)]);
      const chunks = [];
      for await (const chunk of await saved.createReadStream()) chunks.push(chunk);
      return [saved.suggestedFilename(), Buffer.concat(chunks).toString()];
    };
    await step(
      'saves a file',
      await save(() => window.sd.SdUtilities.download(new File(['text'], 'a.txt'), 'other.txt')),
    );
    await step(
      'saves an address',
      await save(() => window.sd.SdUtilities.download('data:application/pdf;base64,dGV4dA==', 'b.pdf')),
    );
    await step(
      'saves a blob',
      await save(() => window.sd.SdUtilities.downloadBlob(new Blob(['x']), 'c.txt')),
    );
    await step(
      'other addresses',
      await page.evaluate(() => {
        const opened = [];
        window.open = (url, target, rel) => (opened.push([url, target, rel.split(',')]), null);
        HTMLAnchorElement.prototype.click = function () {
          opened.push([this.href, this.target, this.rel.split(' ')]);
        };
        for (const address of [
          'https://example.com/a.pdf',
          'javascript:alert(1)',
          'data:text/html,<b>x</b>',
          'httpfoo:x',
          '',
          null,
          undefined,
        ])
          window.sd.SdUtilities.download(address);
        return opened;
      }),
    );
  },
};
export const scenarios = steps;
