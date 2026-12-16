// This opt-in comparison runs only reviewed, fixed Angular v19 calendar helpers.
// The service is the separately verified React date-time service in both branches.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { canonical, git, revision } from './angular.mjs';
import { SdCoreProvider } from '../../projects/sdcorejs-react/dist/core/index.js';
import { SdChipCalendar } from '../../projects/sdcorejs-react/dist/forms/chip-calendar/index.js';
import { SdDateTimeService } from '../../projects/sdcorejs-react/dist/services/date-time/index.js';

const root = resolve(import.meta.dirname, '../..');
const repo = resolve(process.env.SDCOREJS_ANGULAR ?? resolve(root, '../sdcorejs-angular'));
const sha = '4aa403a16790db3d544f3b005d49a7f01788a25b';
assert.equal(revision(repo, sha), sha);
const read = (file) => git(repo, 'show', sha + ':' + canonical + '/forms/' + file + '.ts');
function types(source) {
  const file = ts.createSourceFile('types.ts', source, ts.ScriptTarget.Latest, true);
  assert.equal(file.parseDiagnostics.length, 0);
  const printer = ts.createPrinter({ removeComments: true });
  return file.statements
    .filter(
      (node) =>
        ts.isTypeAliasDeclaration(node) &&
        node.name.text.startsWith('SdChipCalendar') &&
        node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword),
    )
    .map((node) => printer.printNode(ts.EmitHint.Unspecified, node, file))
    .sort();
}
const angular = types(read('chip-calendar/src/chip-calendar.component'));
const declarations = readFileSync(
  resolve(root, 'projects/sdcorejs-react/dist/forms/chip-calendar/src/chip-calendar.types.d.ts'),
  'utf8',
);
assert.equal(angular.length, 4);
assert.deepEqual(types(declarations), angular);

function moduleUrl(source) {
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return 'data:text/javascript;base64,' + Buffer.from(js).toString('base64');
}
const transforms = moduleUrl(read('models/src/sd-temporal-transform'));
const source = read('models/src/sd-calendar-day')
  .replace("'@sdcorejs/utils/fns'", JSON.stringify(import.meta.resolve('@sdcorejs/utils/fns')))
  .replace("'./sd-temporal-transform'", JSON.stringify(transforms));
const { ɵsdNormalizeCalendarDay: normalize } = await import(moduleUrl(source));
let comparisons = 0;
const samples = [
  null,
  undefined,
  '',
  'bad',
  '2026/02/29',
  '2024/02/29',
  '2028/04/31',
  '2026-01-01',
  0,
  -1,
  NaN,
  Infinity,
  new Date(NaN),
];
for (const month of [0, 1, 2, 8, 9, 10, 11]) {
  for (const day of [1, 7, 8, 9, 28, 29, 31]) {
    const instant = new Date(Date.UTC(2026, month, day, 6, 59, 59));
    samples.push(instant, instant.toISOString(), instant.getTime(), instant.toUTCString());
  }
}
const zones = [
  'local',
  'UTC',
  'Asia/Ho_Chi_Minh',
  'America/Los_Angeles',
  'Asia/Kathmandu',
  'Pacific/Kiritimati',
];
for (const timeZone of zones) {
  const service = new SdDateTimeService(timeZone);
  const models = [...samples.map((value) => [value]), samples, [...samples].reverse()];
  const days = models.map((model) => [...new Set(model.map((v) => normalize(v, service)).filter(Boolean))]);
  for (const slot of ['renderView', 'renderPreview']) {
    const expected = slot === 'renderPreview' ? days : days.map((list) => [...list].sort());
    const observed = [];
    renderToStaticMarkup(
      createElement(
        SdCoreProvider,
        { configuration: { timeZone } },
        models.map((model, index) =>
          createElement(SdChipCalendar, {
            key: index,
            model,
            viewed: true,
            [slot]: (keys) => {
              observed.push(keys);
              return null;
            },
          }),
        ),
      ),
    );
    assert.deepEqual(observed, expected, slot + ' normalization in ' + timeZone);
    comparisons += models.length;
  }
}
console.log(
  JSON.stringify({
    sha,
    types: angular.length,
    hostZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    zones: zones.length,
    comparisons,
  }),
);
