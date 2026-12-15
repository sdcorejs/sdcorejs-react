// Compare only the fixed, reviewed presets. The full Angular component is never loaded.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { canonical, git, revision } from './angular.mjs';
import { SdSelectFooterAction } from '../../projects/sdcorejs-react/dist/forms/select/index.js';

const root = resolve(import.meta.dirname, '../..');
const repo = resolve(process.env.SDCOREJS_ANGULAR ?? resolve(root, '../sdcorejs-angular'));
const sha = '81176b46ae4ce4642163adc8b62b9a67483c4be8';
assert.equal(revision(repo, sha), sha);
const folder = 'forms/select/src/';
const parse = (text) => ts.createSourceFile('footer.ts', text, ts.ScriptTarget.Latest, true);
const source = (name) => parse(git(repo, 'show', sha + ':' + canonical + '/' + folder + name + '.ts'));
const directive = source('select-footer-action.directive');
const built = parse(
  readFileSync(resolve(root, 'projects/sdcorejs-react/dist/' + folder + 'select.types.d.ts'), 'utf8'),
);

const names = ['SdSelectFooterActionContext', 'SdSelectFooterActionWhenFn', 'SdSelectFooterActionWhen'];
function declarations(file) {
  return names
    .map((name) =>
      file.statements
        .find((n) => (ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) && n.name.text === name)
        .getText(file),
    )
    .join('\n');
}
// Check both directions at the public default type. The React version also supports typed rows.
const code = [
  'namespace Angular {',
  declarations(directive),
  '}',
  'namespace React {',
  declarations(built),
  '}',
  'type Assert<T extends true> = T;',
  ...names.map(
    (name) =>
      'type Check' +
      name +
      ' = Assert<[Angular.' +
      name +
      ', React.' +
      name +
      '] extends [React.' +
      name +
      ', Angular.' +
      name +
      '] ? true : false>;',
  ),
].join('\n');
const options = { noEmit: true, strict: true, types: [], skipLibCheck: true, target: ts.ScriptTarget.ES2022 };
const host = ts.createCompilerHost(options);
const read = host.getSourceFile.bind(host);
const fileName = resolve(root, 'select-footer-comparison.ts');
host.getSourceFile = (path, ...rest) =>
  path === fileName ? ts.createSourceFile(path, code, options.target, true) : read(path, ...rest);
const program = ts.createProgram([fileName], options, host);
assert.ok(program.getSourceFile(fileName));
assert.deepEqual(
  ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' ')),
  [],
);

const file = source('select.component');
const cls = file.statements.find((n) => ts.isClassDeclaration(n) && n.name.text === 'SdSelect');
const method = cls.members.find(
  (n) => ts.isMethodDeclaration(n) && n.name.getText(file) === 'shouldRenderFooterAction',
);
const wrapper = 'export class Reference { #footerFnVisibility; ' + method.getText(file) + ' }';
const js = ts.transpileModule(wrapper, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { Reference } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const instance = new Reference();
let checked = 0;
for (const when of ['always', 'empty', 'has-result']) {
  for (const searchText of ['', ' ', '\t', '0', ' Hạ Long ', 'X']) {
    for (const filteredItems of [[], [0], [0, 1]]) {
      for (const selectedItems of [[], [0]]) {
        instance.searchText = () => searchText;
        instance.filteredItems = () => filteredItems;
        const expected = instance.shouldRenderFooterAction({ when: () => when });
        const context = { searchText, filteredItems, selectedItems };
        const markup = renderToStaticMarkup(createElement(SdSelectFooterAction, { context, when }, 'Action'));
        assert.equal(markup.includes('Action'), expected, JSON.stringify({ context, when }));
        checked++;
      }
    }
  }
}
console.log({ sha, types: names.length, presets: checked });
