// Compare the exported types and constants by their source text.
// node scripts/parity/side-by-side/types.mjs [part of a task, such as P05-0]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { root, work } from './build.mjs';

const [only = ''] = process.argv.slice(2);
const library = join(root, 'projects/sdcorejs-react');
const { items } = JSON.parse(readFileSync(join(root, 'docs/parity/angular-baseline.json'), 'utf8'));
const rows = items.filter(
  ({ task, implementationStatus: status }) =>
    task.includes(only) && status !== 'Planned' && status !== 'Angular-only',
);

/** The sources of a folder, without tests. */
function sources(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return ['dist', 'node_modules'].includes(entry.name) ? [] : sources(path);
    return /(?<!\.spec)\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const printer = ts.createPrinter({ removeComments: true });
const hidden = [ts.SyntaxKind.PrivateKeyword, ts.SyntaxKind.ProtectedKeyword];

/** The members of an export, or undefined when the file does not have it. */
function members(path, name) {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  const node = source.statements.find((item) =>
    ts.isVariableStatement(item)
      ? item.declarationList.declarations.some((one) => one.name.getText() === name)
      : item.name?.text === name,
  );
  if (!node) return undefined;
  const text = (item) =>
    printer
      .printNode(ts.EmitHint.Unspecified, item, source)
      .replace(/\breadonly |\bexport |;/g, '')
      .replace(/\s+/g, ' ');
  // The audit compares the properties of components, directives and pipes.
  if (ts.canHaveDecorators(node) && /@(Component|Directive|Pipe)\(/.test(node.getText().slice(0, 2000)))
    return [];
  if (ts.isInterfaceDeclaration(node)) return node.members.map(text);
  if (ts.isFunctionDeclaration(node))
    return [`(${node.parameters.map(text).join(', ')}) => ${node.type ? text(node.type) : '?'}`];
  if (!ts.isClassDeclaration(node)) return [text(node)];
  return node.members.flatMap((item) => {
    const modifiers = (ts.canHaveModifiers(item) && ts.getModifiers(item)) || [];
    const own = modifiers.some(({ kind }) => hidden.includes(kind));
    if (ts.isConstructorDeclaration(item))
      return item.parameters
        .filter((one) => ts.getModifiers(one)?.some(({ kind }) => !hidden.includes(kind)))
        .map((one) => one.name.getText());
    return !item.name || own || ts.isPrivateIdentifier(item.name) ? [] : [item.name.getText()];
  });
}

const react = sources(library).map((path) => [path.replaceAll('\\', '/'), path]);
let same = 0;
let different = 0;
for (const { name, reactName = name, reactPath = '', angularPath, task } of rows) {
  const file = join(work, 'projects/sdcorejs-angular', angularPath);
  const angular = new Set(existsSync(file) ? members(file, name) : []);
  if (!angular.size) continue;
  const near = (path) => path.includes(`/sdcorejs-react/${reactPath}/`);
  const ordered = [...react].sort(([a], [b]) => Number(near(b)) - Number(near(a)));
  let own;
  for (const [, path] of ordered) if ((own = members(path, reactName))) break;
  const mine = new Set(own);
  const missing = [...angular].filter((item) => !mine.has(item));
  const added = [...mine].filter((item) => !angular.has(item));
  if (!missing.length && !added.length) {
    same++;
    continue;
  }
  different++;
  console.log(`DIFF  ${task} ${name}`);
  if (missing.length) console.log('        angular ' + missing.join(' | ').slice(0, 300));
  if (added.length) console.log('        react   ' + added.join(' | ').slice(0, 300));
}
console.log(`types: ${same} equal, ${different} written in another way`);
