// Opt-in local comparison for the reviewed, framework-free v19 clock sources only.
// Read the exact Git blobs. Never run a moving checkout or a caller-supplied revision.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { canonical, git, revision } from './angular.mjs';
import * as time from '../../projects/sdcorejs-react/dist/forms/time/index.js';
import * as range from '../../projects/sdcorejs-react/dist/forms/time-range/index.js';

const root = resolve(import.meta.dirname, '../..');
const repo = resolve(process.env.SDCOREJS_ANGULAR ?? resolve(root, '../sdcorejs-angular'));
const sha = '81176b46ae4ce4642163adc8b62b9a67483c4be8';
assert.equal(revision(repo, sha), sha);
const library = resolve(root, 'projects/sdcorejs-react/forms');

// Compare every non-import declaration and body. Whitespace and comments may vary.
function syntax(code) {
  const source = ts.createSourceFile('contract.ts', code, ts.ScriptTarget.Latest, true);
  assert.equal(source.parseDiagnostics.length, 0);
  function tree(n) {
    const children = [];
    n.forEachChild((child) => {
      children.push(tree(child));
    });
    return [n.kind, children.length ? children : n.getText(source)];
  }
  return source.statements.filter((n) => !ts.isImportDeclaration(n)).map(tree);
}
function angular(file, dependency) {
  const original = git(repo, 'show', sha + ':' + canonical + '/forms/' + file + '.ts');
  const local = readFileSync(resolve(library, file + '.ts'), 'utf8');
  assert.deepEqual(syntax(local), syntax(original), file + ' source contract changed');
  const { outputText } = ts.transpileModule(original, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  // Redirect the two reviewed imports to the pinned time-value blob.
  const code = dependency
    ? outputText.replace(
        /from ['"](?:@sdcorejs\/angular\/forms\/time|\.\/time-value)['"]/,
        "from '" + dependency + "'",
      )
    : outputText;
  return 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
}
const base = angular('time/src/time-value');
const ng = await import(base);
const ngRange = await import(angular('time-range/src/time-range-value', base));
const ngPicker = new (await import(angular('time/src/time-picker.adapter', base))).SdDateTimePickerAdapter();
const picker = new time.SdDateTimePickerAdapter();
let comparisons = 0;
function check(actual, expected) {
  assert.deepEqual(actual, expected);
  comparisons++;
}
const constraints = [
  {},
  { min: '08:02', max: '18:02', step: 15 },
  { step: 0 },
  { step: NaN },
  { min: 'bad', max: '24:00', step: 7 },
];
const values = [
  undefined,
  null,
  '',
  '   ',
  '9:05',
  ' 8:02 ',
  '23:59',
  '24:00',
  '08:60',
  '9:5',
  '12:04:00',
  '00:00',
  '12:30',
  '01:03',
  'aa',
];
const pad = (n) => String(n).padStart(2, '0');
for (const input of [
  ...values,
  0,
  [],
  {},
  new Date(0),
  ...Array.from({ length: 1440 }, (_, i) => pad(Math.floor(i / 60)) + ':' + pad(i % 60)),
]) {
  check(time.sdParseTime(input), ng.sdParseTime(input));
  check(time.sdNormalizeTime(input), ng.sdNormalizeTime(input));
  check(time.sdTimeToMinutes(input), ng.sdTimeToMinutes(input));
  for (const rule of constraints) check(time.sdValidateTime(input, rule), ng.sdValidateTime(input, rule));
  const date = ngPicker.toPickerValue(input);
  check(picker.toPickerValue(input), date);
  check(picker.fromPickerValue(date), ngPicker.fromPickerValue(date));
}
for (const value of [null, new Date(NaN), new Date(0), new Date(2033, 2, 8, 5, 3, 26)])
  check(picker.fromPickerValue(value), ngPicker.fromPickerValue(value));
const ranges = [null, undefined, ...values.flatMap((from) => values.map((to) => ({ from, to })))];
for (const input of ranges) {
  check(range.sdNormalizeTimeRange(input), ngRange.sdNormalizeTimeRange(input));
  for (const rule of constraints)
    for (const allowOpenEnded of [true, false])
      for (const required of [true, false]) {
        const options = { ...rule, allowOpenEnded, required };
        check(range.sdValidateTimeRange(input, options), ngRange.sdValidateTimeRange(input, options));
      }
}
console.log(
  JSON.stringify({
    sha,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    minutes: 1440,
    ranges: ranges.length,
    comparisons,
  }),
);
