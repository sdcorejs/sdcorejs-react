// Only the fixed, reviewed detector function and constant run here. The devices are local fakes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { canonical, git, revision } from './angular.mjs';
import {
  SD_SCAN_FORMATS,
  sdBarcodeDetectorScanDecoder,
} from '../../projects/sdcorejs-react/dist/forms/scan-input/index.js';

const root = resolve(import.meta.dirname, '../..');
const repo = resolve(process.env.SDCOREJS_ANGULAR ?? resolve(root, '../sdcorejs-angular'));
const sha = '81176b46ae4ce4642163adc8b62b9a67483c4be8';
assert.equal(revision(repo, sha), sha);
const modulePath = 'forms/scan-input/src/scan-input.';
const angular = (part) => git(repo, 'show', sha + ':' + canonical + '/' + modulePath + part + '.ts');
const printed = ts.createPrinter({ removeComments: true });
function parse(source) {
  const file = ts.createSourceFile('scan.ts', source, ts.ScriptTarget.Latest, true);
  assert.equal(file.parseDiagnostics.length, 0);
  return file;
}
function contracts(file) {
  return file.statements
    .filter((n) => ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n))
    .map((n) => printed.printNode(ts.EmitHint.Unspecified, n, file))
    .sort();
}
const models = parse(angular('model'));
const types = contracts(models);
assert.equal(types.length, 15);
const built = readFileSync(
  resolve(root, 'projects/sdcorejs-react/dist/' + modulePath + 'model.d.ts'),
  'utf8',
);
assert.deepEqual(contracts(parse(built)), types);
assert.match(built, /export declare const SD_SCAN_FORMATS: readonly SdScanFormat\[\];/);
const formats = models.statements.find(
  (n) =>
    ts.isVariableStatement(n) && n.declarationList.declarations[0].name.getText(models) === 'SD_SCAN_FORMATS',
);
const adapter = parse(angular('decoder'));
const factory = adapter.statements.find(
  (n) => ts.isFunctionDeclaration(n) && n.name.text === 'sdBarcodeDetectorScanDecoder',
);
const { outputText } = ts.transpileModule(formats.getText(models) + '\n' + factory.getText(adapter), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const reference = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
assert.deepEqual(SD_SCAN_FORMATS, reference.SD_SCAN_FORMATS);
async function exercise(create, mode, wanted) {
  const trace = [];
  class Detector {
    static async getSupportedFormats() {
      trace.push('probe');
      if (mode === 'probe error') throw new Error(mode);
      return mode === 'none' ? [] : mode === 'one' ? ['qr_code'] : SD_SCAN_FORMATS;
    }
    constructor(options) {
      trace.push(options);
    }
    async detect() {
      trace.push('detect');
      if (mode === 'frame error') throw new Error(mode);
      return [
        ...SD_SCAN_FORMATS.map((format) => ({ rawValue: '0000', format })),
        { rawValue: 'X', format: 'other' },
        { rawValue: 45, format: 'qr_code' },
      ];
    }
  }
  const api = create({ defaultView: mode === 'absent' ? null : { BarcodeDetector: Detector } });
  for (const formats of [wanted, wanted, [...wanted].reverse()]) {
    trace.push(await api.isSupported(formats));
    try {
      trace.push(await api.detect({}, formats));
    } catch (error) {
      trace.push(error.message);
    }
  }
  return trace;
}
let cases = 0;
for (const mode of ['all', 'none', 'one', 'absent', 'probe error', 'frame error']) {
  for (const wanted of [
    [],
    SD_SCAN_FORMATS,
    ...SD_SCAN_FORMATS.map((format) => [format]),
    ['code_39', 'qr_code'],
    ['qr_code', 'qr_code'],
  ]) {
    assert.deepEqual(
      await exercise(sdBarcodeDetectorScanDecoder, mode, wanted),
      await exercise(reference.sdBarcodeDetectorScanDecoder, mode, wanted),
    );
    cases++;
  }
}
console.log(
  JSON.stringify({ sha, types: types.length, formats: SD_SCAN_FORMATS.length, detectorCases: cases }),
);
