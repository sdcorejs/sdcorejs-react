import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';

// Resolve the actual callable signature. A public FooProps type alone does not
// establish that Foo accepts those props, especially for generic controls.
function describe(checker, symbol, base) {
  const def = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = def.declarations?.[0];
  if (!declaration) throw Error('Unresolved React export ' + symbol.name);
  const type = checker.getTypeOfSymbolAtLocation(def, declaration);
  const signatures = type.getCallSignatures();
  const props = {};
  for (const signature of signatures) {
    const param = signature.getParameters()[0];
    if (!param) continue;
    const first = checker.getTypeOfSymbolAtLocation(param, declaration);
    const branches = first.isUnion() ? first.types : [first];
    for (const branch of branches)
      for (const prop of branch.getProperties()) {
        const value = checker.getTypeOfSymbolAtLocation(prop, declaration);
        props[prop.name] = {
          type: checker.typeToString(value),
          callback: !!value.getNonNullableType().getCallSignatures().length,
        };
      }
  }
  return {
    name: symbol.name,
    path: relative(base, declaration.getSourceFile().fileName).split(sep).join('/'),
    callable: signatures.length > 0,
    props,
  };
}

export function scanReact(base) {
  const pkg = JSON.parse(readFileSync(resolve(base, 'package.json'), 'utf8'));
  const entries = new Map();
  for (const [key, target] of Object.entries(pkg.exports)) {
    if (/\.(css|json)$/.test(key)) continue;
    const path = key === '.' ? 'src/public-api' : key.slice(2) + '/index';
    if (target.types !== './dist/' + path + '.d.ts' || target.default !== './dist/' + path + '.js')
      throw Error('Unexpected React package target ' + key);
    entries.set(key, resolve(base, path + '.ts'));
  }
  if (!entries.has('.')) throw Error('Missing React root export');
  const program = ts.createProgram([...entries.values()], {
    strict: true,
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [],
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const result = {};
  for (const [key, file] of entries) {
    const source = program.getSourceFile(file);
    const module = source && checker.getSymbolAtLocation(source);
    if (!module) throw Error('Missing React entry ' + file);
    const diagnostics = [
      ...program.getSyntacticDiagnostics(source),
      ...program.getSemanticDiagnostics(source),
    ];
    if (diagnostics.length)
      throw Error(file + ' ' + ts.flattenDiagnosticMessageText(diagnostics[0].messageText, '\n'));
    result[key] = Object.fromEntries(
      checker.getExportsOfModule(module).map((s) => [s.name, describe(checker, s, base)]),
    );
  }
  return result;
}
