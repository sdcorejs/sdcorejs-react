// The code editor and the builder of API contracts.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept(result) {
  result.accept(
    'nested',
    'Angular writes a copy of the outer field over an inner field when its type, label or description changes.',
    (step) => step === 'after the label of the inner field' || step === 'after saving',
  );
  result.accept(
    'status',
    'Angular replaces a code that is not a number with "NaN" while it is typed.',
    (step, angular, react) => step === 'field with letters' && angular === '"NaN"' && react === '"2x"',
  );
  result.accept(
    'code',
    'In Angular a value that becomes empty before the first edit stays on the screen.',
    (step, angular, react) => step === 'nothing' && angular !== react && react === '""',
  );
  result.accept(
    'code',
    'React also colors the styles inside HTML.',
    (step, angular, react) =>
      step === 'colors html' && !angular.includes('language-css') && react.includes('language-css'),
  );
}

const sample = (page, name) => page.evaluate((name) => window.sd[name](), name);
const model = (page) =>
  page.evaluate(() => window.sd.events.filter((event) => event?.[0] === 'model').at(-1)?.[1]);
const count = (page) =>
  page.evaluate(() => window.sd.events.filter((event) => event?.[0] === 'model').length);
const valid = (page) =>
  page.evaluate(() => window.sd.events.filter((event) => event?.[0] === 'valid').map((event) => event[1]));

/** The parts both pages have, by their role and text. */
function parts(page) {
  const drawer = () => page.locator('.sd-side-drawer-active, .ant-drawer').last();
  const field = (label, root = page) => root.getByRole('textbox', { name: new RegExp('^' + label) }).first();
  return {
    drawer,
    field,
    step: (name) =>
      page
        .getByRole('navigation')
        .first()
        .getByRole('button', { name: new RegExp(name) })
        .click(),
    row: (name, root = page) =>
      root
        .locator('.sd-acb-row')
        .filter({ has: page.locator('.sd-acb-row__name', { hasText: new RegExp(`^\\s*${name}\\s*$`) }) })
        .locator('visible=true')
        .first(),
    async open(name, root = page) {
      await this.row(name, root).locator('.sd-acb-row__name').click();
      await page.waitForTimeout(400);
    },
    rows: (root = page) =>
      root
        .locator('.sd-acb-row')
        .evaluateAll((rows) =>
          rows.map((row) =>
            ['name', 'type', 'required']
              .map((part) => row.querySelector('.sd-acb-row__' + part)?.textContent.trim() ?? '')
              .concat(row.querySelector('.sd-acb-row__mapping, .sd-acb-row__source').textContent.trim()),
          ),
        ),
    async choose(label, option, root = page) {
      await root
        .getByRole('combobox', { name: new RegExp('^' + label) })
        .first()
        .click({ force: true });
      await page
        .locator('mat-option, .ant-select-item-option')
        .locator('visible=true')
        .filter({ hasText: option })
        .first()
        .click();
      await page.waitForTimeout(400);
    },
    async save() {
      await drawer().getByRole('button', { name: 'Lưu', exact: true }).click();
      await page.waitForTimeout(500);
    },
  };
}

export const scenarios = {
  /** Every function without a screen, for the samples and for damaged copies of them. */
  async functions({ page, step }) {
    const results = await page.evaluate(() => {
      const { sd } = window;
      const out = [];
      const add = (name, value) => out.push([name, JSON.stringify(value) ?? 'undefined']);
      const texts = [
        ...['', 'plain', '${', '${}', '${input}', '${input.}', '${input.a}', '${input.a.b}', '${ input.a }'],
        ...['Bearer ${env.token}', '${env.a}/${input.b}', '${res.body.items}', '${other.a}', '${token}'],
        ...['${input["a"]}', '${input.a[0]}', '${input.a()}', '${1 + 1}', '${input.__proto__}', '$input.a'],
        ...['${${input.a}}', '${input.constructor.x}', 'a ${input.a} b ${', '${input.a', undefined, 5, null],
      ];
      for (const text of texts) {
        add('parse ' + text, sd.parseSdApiContractTemplate(text));
        add('references ' + text, sd.extractSdApiContractReferences(text));
      }
      for (const url of [
        '',
        '/a/{id}',
        '/{a}/{a}',
        '/{',
        '/}',
        '/{a b}',
        '${env.x}/{id}/{}',
        '/{a}/{b}/${input.c}',
      ])
        add('url ' + url, sd.parseSdApiContractUrlPlaceholders(url));
      const env = sd.SD_API_CONTRACT_SAMPLE_ENVIRONMENT;
      const samples = [
        sd.sdApiContractSearchSample(),
        sd.sdApiContractCreateSample(),
        sd.sdApiContractInvalidSample(),
      ];
      const junk = [
        undefined,
        null,
        '',
        0,
        5,
        'x',
        '${input.page}',
        [],
        {},
        true,
        { type: 'string' },
        { type: 'other' },
      ];
      samples.forEach((sample, index) => {
        add(`sample ${index}`, sample);
        add(`text ${index}`, sd.serializeSdApiContract(sample));
        add(`check ${index}`, sd.validateSdApiContract(sample, env));
        add(`check ${index} without variables`, sd.validateSdApiContract(sample));
        for (const layer of [sample.input.schema, sample.output.schema])
          for (const arrays of ['flatten', 'stop'])
            add(`fields ${index} ${arrays}`, sd.listSdApiContractSchemaFields(layer, { arrays }));
        add(`response ${index}`, sd.listSdApiContractResponseFields(sample.res));
        // Damage every place of the contract, one at a time.
        const walk = (value, path) => {
          for (const key of Object.keys(value)) {
            for (const [at, other] of junk.entries()) {
              const copy = structuredClone(sample);
              const holder = path.reduce((node, part) => node[part], copy);
              if (other === undefined) delete holder[key];
              else holder[key] = structuredClone(other);
              const name = `${index} ${[...path, key].join('.')} ${at}`;
              for (const [what, run] of [
                ['check', () => sd.validateSdApiContract(copy, env)],
                ['text', () => sd.serializeSdApiContract(copy)],
              ]) {
                let result;
                try {
                  result = run();
                } catch (error) {
                  result = error.name;
                }
                add(`${what} ${name}`, result);
              }
            }
            if (value[key] && typeof value[key] === 'object') walk(value[key], [...path, key]);
          }
        };
        walk(sample, []);
      });
      const types = sd.SD_API_CONTRACT_DATA_TYPES;
      const node = {
        type: 'object',
        label: 'L',
        required: true,
        source: '${input.a}',
        transform: 'ISOString',
        properties: {
          a: { type: 'string' },
          b: { type: 'array', items: { type: 'object', properties: { c: { type: 'date' } } } },
        },
      };
      for (const type of types) {
        add('create ' + type, sd.createSdApiContractNode(type));
        for (const from of types)
          add(
            `change ${from} ${type}`,
            sd.changeSdApiContractNodeType(
              { ...sd.createSdApiContractNode(from), label: 'L', value: 1, transform: 'ISOString' },
              type,
            ),
          );
        add('change ' + type, sd.changeSdApiContractNodeType(node, type));
      }
      const pointers = [
        [],
        ['properties', 'a'],
        ['properties', 'b', 'items'],
        ['properties', 'b', 'items', 'properties', 'c'],
        ['properties', 'x'],
        ['items'],
        ['other'],
        ['properties'],
      ];
      for (const pointer of pointers) {
        add('get ' + pointer, sd.getSdApiContractNodeAt(node, pointer));
        add('set ' + pointer, sd.setSdApiContractNodeAt(node, pointer, { type: 'number' }));
        add('format ' + pointer, sd.formatSdApiContractPointer('output.schema', pointer));
      }
      for (const [from, to] of [
        ['a', 'z'],
        ['a', 'b'],
        ['a', ''],
        ['x', 'y'],
        ['b', 'b2'],
        ['a', 'a'],
      ])
        add(`rename ${from} ${to}`, sd.renameSdApiContractProperty(node, from, to));
      for (const key of ['a', 'x', '', 'n']) {
        add('remove ' + key, sd.removeSdApiContractProperty(node, key));
        add('add ' + key, sd.addSdApiContractProperty(node, key, { type: 'date' }));
      }
      for (const path of ['a', 'b', 'b.c', 'x', '', 'constructor'])
        add('schema path ' + path, sd.resolveSdApiContractSchemaPath(node, path.split('.')));
      const { res } = samples[0];
      for (const path of [
        'status',
        'status.x',
        'headers',
        'headers.x-request-id',
        'headers.x',
        'body',
        'body.items',
        'body.items.id',
        'body.total',
        'body.constructor',
        'x',
      ])
        add('response path ' + path, sd.resolveSdApiContractResponsePath(res, path.split('.')));
      return out;
    });
    for (const [name, value] of results) await step(name, value);
  },

  async code({ page, step, show, patch }) {
    const editor = page.getByRole('textbox');
    const value = () => editor.inputValue();
    await show('codeEditor', { model: 'const a = 1; // one' });
    await step('text', await value());
    const header = async () =>
      (await page.locator('.lang-badge, .sd-code-editor__language').textContent()).trim().split(/[\s(]/)[0];
    await step('header', await header());
    await patch({ model: undefined });
    await step('nothing', await value());
    const values = [{ a: 1, b: [true, null] }, [1, 2], 'text', '{"a":1}', 5, false, null, 0, ''];
    for (const language of ['json', 'typescript', 'html', 'css', 'scss'])
      for (const [index, model] of values.entries()) {
        await patch({ language, model });
        await step(`${language} ${index}`, await value());
      }
    await patch({ language: 'json', model: {} });
    for (const text of ['{"a": 1}', '{"a": ', '[1,2]', '"x"', '5', 'null', '', ' {"b" :2 } ']) {
      await editor.fill(text);
      await step('typed ' + text, [await model(page), await value()]);
    }
    await patch({ language: 'css', model: 'a {}' });
    await editor.fill('a { color: red }');
    await step('typed css', [await model(page), await value()]);
    for (const language of ['json', 'typescript', 'html', 'css', 'scss']) {
      const code = {
        json: '{"a": [1, true, null, "x"]}',
        typescript: 'const a: string = `x${b}`; // c\nclass A<T> { @B() get c() { return /x/g } }',
        html: '<!-- c --><a href="x" b>&amp; text</a><style>a{b:c}</style>',
        css: '@media print { a.b:hover { color: #fff !important; background: url(x.png) } }',
        scss: '$a: 1px; .a { &:hover { @include b($a); } } // c',
      }[language];
      await patch({ language, model: code, viewed: true });
      await page.waitForTimeout(200);
      const colors = await page
        .locator('pre code, .sd-code-editor__code')
        .evaluate((node) =>
          [...node.querySelectorAll('.token')].map((token) => [token.className, token.textContent]),
        );
      await step('colors ' + language, colors);
    }
    await step('textbox while viewed', await editor.count());
  },

  async read({ page, step, show }) {
    const { step: go, rows } = parts(page);
    for (const name of [
      'sdApiContractSearchSample',
      'sdApiContractCreateSample',
      'sdApiContractInvalidSample',
    ]) {
      await show('apiContract', { model: await sample(page, name) });
      for (const title of ['Input schema', 'Request', 'Response', 'Output']) {
        await go(title);
        await step(`${name} ${title}`, await rows());
        await step(
          `${name} ${title} fields`,
          await page.getByRole('textbox').evaluateAll((all) => all.map(({ value }) => value)),
        );
      }
      await go('Kiểm tra');
      await step(
        name + ' problems',
        await page
          .locator('[data-code]')
          .evaluateAll((all) =>
            all.map((line) => [
              line.dataset.severity,
              line.dataset.code,
              line.querySelector('[class$=__path]').textContent.trim(),
              line.querySelector('[class$=__message]').textContent.trim(),
            ]),
          ),
      );
      await step(
        name + ' summary',
        (await page.getByRole('status').first().innerText())
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => /\d|hợp/.test(line))
          .join(' ')
          .replace(/\s+/g, ' '),
      );
      await step(name + ' JSON', await page.getByRole('textbox').inputValue());
    }
  },

  async fields({ page, step, show }) {
    const { drawer, field, step: go, open, choose, save, row } = parts(page);
    const self = parts(page);
    await show('apiContract', { model: await sample(page, 'sdApiContractSearchSample') });
    await go('Input schema');
    await page.getByRole('button', { name: 'Thêm trường' }).click();
    await page.waitForTimeout(400);
    const button = drawer().getByRole('button', { name: 'Lưu', exact: true });
    await step('save without a name', await button.isDisabled());
    await field('Tên trường', drawer()).fill('page');
    await page.waitForTimeout(200);
    await step('save with a name that is taken', await button.isDisabled());
    await field('Tên trường', drawer()).fill(' size ');
    await choose('Kiểu dữ liệu', 'number', drawer());
    await choose('Bắt buộc', 'Có', drawer());
    await field('Nhãn', drawer()).fill('Số dòng');
    await step('events before saving', await count(page));
    await save();
    await step('new field', (await model(page)).input);
    await self.open('createdFrom');
    await field('Tên trường', drawer()).fill('from');
    await choose('Định dạng thời gian', 'UTCString', drawer());
    await save();
    await step('new name', (await model(page)).input);
    await row('keyword')
      .getByRole('button', { name: /^X(oá|óa)/ })
      .click();
    await step('without a field', (await model(page)).input);
    await go('Request');
    await self.open('page');
    await choose('Nguồn giá trị', 'Giá trị tĩnh', drawer());
    await drawer().getByRole('textbox', { name: 'Giá trị tĩnh' }).fill('5');
    await save();
    await step('static number', (await model(page)).req.query);
    await self.open('Authorization');
    await step('template', await field('Biểu thức nguồn', drawer()).inputValue());
    await choose('Nguồn giá trị', 'Lấy từ nguồn', drawer());
    await choose('Biểu thức nguồn', 'env.token', drawer());
    await save();
    await step('one source', (await model(page)).req.headers);
    await step('events', await count(page));
    await step('valid', await valid(page));
    void open;
  },

  async nested({ page, step, show }) {
    const { drawer, field, step: go, choose, save } = parts(page);
    const self = parts(page);
    const model0 = await sample(page, 'sdApiContractSearchSample');
    model0.input.schema.properties = {
      customer: {
        type: 'object',
        label: 'Khách',
        properties: { id: { type: 'string' }, city: { type: 'string' } },
      },
    };
    await show('apiContract', { model: model0 });
    await go('Input schema');
    await self.open('customer');
    await step('inner fields', await self.rows(drawer()));
    await self.open('id', drawer());
    await step('name of the inner field', await field('Tên trường', drawer()).inputValue());
    await field('Tên trường', drawer()).fill('code');
    await field('Nhãn', drawer()).fill('Mã');
    await page.waitForTimeout(200);
    await step('after the label of the inner field', await field('Nhãn', drawer()).inputValue());
    await save();
    await step('after saving', (await model(page)).input);
    void choose;
  },

  async output({ page, step, show }) {
    const { step: go, choose } = parts(page);
    await show('apiContract', { model: await sample(page, 'sdApiContractSearchSample') });
    await go('Output');
    for (const [name, option] of [
      ['object', /^\s*body — object/],
      ['list', /^\s*body\.items — array/],
      ['number', /^\s*status — number/],
      ['header', /^\s*headers\.x-request-id — string/],
    ]) {
      await choose('Dùng một trường của response', option);
      await step(name, (await model(page)).output);
      await step(
        name + ' leaves',
        await page
          .locator('.sd-acb__field, .sd-acb__leaves li')
          .evaluateAll((all) =>
            all.map((one) => one.textContent.replace(/\s+/g, ' ').trim().replace(/ /g, '')),
          ),
      );
    }
  },

  async status({ page, step, show }) {
    const { step: go, field } = parts(page);
    await show('apiContract', { model: await sample(page, 'sdApiContractSearchSample') });
    await go('Response');
    const code = field('Mã trạng thái');
    for (const text of ['200, 201', '204', '', ' 200 ,, 404 ']) {
      await code.fill(text);
      await step('status ' + text, (await model(page)).res.status);
    }
    await code.fill('2x');
    await page.waitForTimeout(100);
    await step('field with letters', await code.inputValue());
    await go('Request');
    await page.getByRole('button', { name: 'Thêm body' }).click();
    await step('with a body', (await model(page)).req.body);
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: /^X(oá|óa) body$/ }).click();
    await step('without a body', Object.keys((await model(page)).req));
  },

  async json({ page, step, show }) {
    const { step: go } = parts(page);
    await show('apiContract', {});
    await page.getByRole('button', { name: 'Tạo contract' }).click();
    await step('new contract', await model(page));
    await go('Kiểm tra');
    const editor = page.getByRole('textbox');
    const problems = () =>
      page.locator('[data-code]').evaluateAll((all) => all.map((line) => line.dataset.code));
    await editor.fill('{"code": ');
    await step('half', [await problems(), await count(page)]);
    await editor.fill('[]');
    await step('a list', [await problems(), await count(page)]);
    const text =
      '{"output":{"schema":{"type":"string","value":"x"}},"name":"N","code":"c","res":{"status":200},"req":{"url":"/a","method":"GET"},"input":{"schema":{"type":"object","properties":{}}},"contractVersion":1,"extra":true}';
    await editor.fill(text);
    await step('contract', await model(page));
    await step('problems', await problems());
    await editor.blur();
    await page.waitForTimeout(100);
    await step('text', await editor.inputValue());
    await step('valid', await valid(page));
  },

  async broken({ page, step, show, patch }) {
    const { step: go, rows } = parts(page);
    await show('apiContract', { model: { contractVersion: 1, code: 'a', name: 'b' } });
    for (const title of ['Input schema', 'Request', 'Response', 'Output']) {
      await go(title);
      await step(title, [await rows(), await page.getByText('Contract chưa có phần này').count()]);
    }
    await patch({ disabled: true, model: await sample(page, 'sdApiContractSearchSample') });
    await go('Request');
    await step('buttons while disabled', await page.locator('.sd-acb-row__remove').count());
    await patch({ disabled: false, mode: 'view' });
    await step(
      'summary',
      await page.locator('dd').evaluateAll((all) => all.map((one) => one.textContent.trim())),
    );
  },
};
