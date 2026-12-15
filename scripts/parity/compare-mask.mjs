// Opt-in. Only transpile the reviewed dependency-free masking module at this fixed revision.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import ts from 'typescript';
import { canonical, git, revision } from './angular.mjs';
import * as react from '../../projects/sdcorejs-react/dist/forms/input/index.js';

const root = resolve(import.meta.dirname, '../..');
const repo = resolve(process.env.SDCOREJS_ANGULAR ?? resolve(root, '../sdcorejs-angular'));
const sha = '81176b46ae4ce4642163adc8b62b9a67483c4be8';
assert.equal(revision(repo, sha), sha);
const source = git(repo, 'show', sha + ':' + canonical + '/forms/input/src/input-mask.ts');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const ng = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
let comparisons = 0;
const check = (left, right, context) => {
  comparisons++;
  assert.deepEqual(left, right, context);
};
const presets = Object.keys(ng.SD_INPUT_MASKS);
check(Object.keys(react.SD_INPUT_MASKS), presets);
const adapters = presets.map((name) => {
  const actual = react.sdResolveInputMask(name);
  const expected = ng.sdResolveInputMask(name);
  assert.equal(actual, react.SD_INPUT_MASKS[name]);
  return [name, actual, expected];
});
for (const pattern of [
  '+84 ####',
  '##-99',
  'AAa/**?',
  '## 99/A',
  '(###) ###-####',
  '9-#-A',
  'L-L#',
  'XX',
  '*?9',
  '☏ ###',
  '📞##',
]) {
  const options = () => ({
    tokens: { L: { pattern: /[a-z]/gi, transform: (c) => c.toUpperCase() }, X: { pattern: /./u } },
  });
  adapters.push([
    pattern,
    react.sdCreateInputMask(pattern, options()),
    ng.sdCreateInputMask(pattern, options()),
  ]);
}
for (const missing of [undefined, null])
  check(react.sdResolveInputMask(missing), ng.sdResolveInputMask(missing));
for (const pattern of ['', '...']) {
  assert.throws(() => react.sdCreateInputMask(pattern), Error);
  assert.throws(() => ng.sdCreateInputMask(pattern), Error);
}
const examples = new Set([
  '',
  '09801 234 567',
  '090 234 567',
  '0901 88 567',
  '0123456789-123',
  '+84 1844',
  '0901 234 5678',
  '84',
  '(123) 456-7890',
  'ab1234',
  'A#',
  '(12',
  '09 01',
  '0',
  '👩',
  '📞12',
  'AB-0',
  '１２３',
  'a\u0301',
  '09\n12',
  '9🚀A',
  '123456789012345678901234',
]);
for (const source of [
  '0901234567',
  '0123456789123',
  'abcdA1Z234567890',
  '+84 1844',
  '01234567890123456789',
]) {
  for (let i = 0; i <= source.length; i++) {
    examples.add(source.slice(0, i));
    for (const c of ['a', '-', ' ', '7']) examples.add(source.slice(0, i) + c + source.slice(i));
  }
}
for (const [label, actual, expected] of adapters) {
  assert.equal(react.sdResolveInputMask(actual), actual);
  check(actual.inputMode, expected.inputMode);
  check(actual.maxDisplayLength, expected.maxDisplayLength);
  for (const missing of [null, undefined]) check(actual.format(missing), expected.format(missing));
  for (const text of examples) {
    const name = JSON.stringify([label, text]);
    check(actual.format(text), expected.format(text), name + ' format');
    check(actual.parse(text), expected.parse(text), name + ' parse');
    const end = text.length;
    for (const [a, b] of [
      [null, null],
      [0, end],
      [1, null],
      [-1, end + 1],
      [end, 0],
      [0, 1],
      [2, 3],
      [3, 7],
      [7, 7],
      [10, 20],
    ]) {
      check(actual.parse(text, a, b), expected.parse(text, a, b), name + ' ' + a + '-' + b);
    }
  }
}
console.log(
  JSON.stringify({
    sha,
    presets: presets.length,
    masks: adapters.length,
    examples: examples.size,
    comparisons,
  }),
);
