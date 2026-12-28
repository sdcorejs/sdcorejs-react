import { readFileSync } from 'node:fs';
import { dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import type { Kind, Member, Metadata, Types } from './src/metadata';

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as unknown;

/** Generates the reference from the built public contract. No library sources enter the app. */
export function reference(): { metadata: Metadata; types: Types } {
  const main = fileURLToPath(import.meta.resolve('@sdcorejs/react')).replace(/\.js$/, '.d.ts');
  const root = dirname(dirname(main));
  const program = ts.createProgram([main], {
    noEmit: true,
    types: [],
    skipLibCheck: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  });
  const checker = program.getTypeChecker();
  const file = program.getSourceFile(main);
  const mod = file && checker.getSymbolAtLocation(file);
  if (!mod) throw Error('Build @sdcorejs/react before the showcase');

  const actual = (symbol: ts.Symbol) =>
    symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const exported = new Map(checker.getExportsOfModule(mod).map((s) => [actual(s), s.getName()]));
  const isPublic = (symbol: ts.Symbol) => /^I?Sd/.test(exported.get(symbol) ?? '');
  const describe = (symbol: ts.Symbol) => ts.displayPartsToString(symbol.getDocumentationComment(checker));
  const print = (type: ts.Type, at?: ts.Node, flags = ts.TypeFormatFlags.None) =>
    checker.typeToString(type, at, ts.TypeFormatFlags.NoTruncation | flags);
  /** The forms of a type. An option for local and for server data has two. */
  const forms = (type: ts.Type) => (type.isUnion() ? type.types : [type]);
  // Standard HTML attributes are documented elsewhere.
  const own = (type: ts.Type) =>
    forms(type).flatMap((form) =>
      checker
        .getPropertiesOfType(form)
        .filter((p) => !p.declarations?.every((d) => /\/@types\/react\//.test(d.getSourceFile().fileName))),
    );
  const typeOf = (p: ts.Symbol) => {
    const d = p.valueDeclaration ?? p.declarations?.[0] ?? file;
    // A type of another file prints with the path to it.
    const text = print(checker.getTypeOfSymbolAtLocation(p, d), d).replace(/\bimport\("[^"]*"\)\./g, '');
    // The compiler writes out some helper types, such as the paths into a row, over many lines.
    const node = ts.isPropertySignature(d) ? d.type : undefined;
    const written = node?.getText().replace(/\s+/g, ' ');
    if (!written || text.length < 120 || written.length >= text.length) return text;
    const optional = ts.isPropertySignature(d) && d.questionToken;
    return optional ? `${written.includes('=>') ? `(${written})` : written} | undefined` : written;
  };
  /** `input` for what an application writes. There the reader wants to know what has to be given. */
  function members(type: ts.Type, input: boolean): Member[] {
    const all = forms(type);
    const fields = new Map<string, ts.Symbol[]>();
    for (const p of own(type)) fields.set(p.getName(), [...(fields.get(p.getName()) ?? []), p]);
    // The field that tells the forms apart, such as `type: 'local'`.
    const [key] =
      [...fields].find(
        ([, found]) =>
          all.length > 1 &&
          found.length === all.length &&
          found.every((p) => /^'[^']*'$|^"[^"]*"$/.test(typeOf(p))),
      ) ?? [];
    return [...fields].map(([name, found]) => {
      const types = [...new Set(found.map(typeOf))];
      const only =
        key &&
        found.length < all.length &&
        all
          .filter((form) => found.some((p) => checker.getPropertyOfType(form, name) === p))
          .map((form) => typeOf(checker.getPropertyOfType(form, key)!));
      return {
        name,
        type: types.map((text) => (types.length > 1 && text.includes('=>') ? `(${text})` : text)).join(' | '),
        description: found.map(describe).find(Boolean) ?? '',
        ...(input &&
          found.length === all.length &&
          found.every((p) => !(p.flags & ts.SymbolFlags.Optional)) && { required: true as const }),
        ...(only && { only: `${key} = ${[...new Set(only)].join(' | ')}` }),
      };
    });
  }
  const folder = (symbol: ts.Symbol) => {
    const source = symbol.declarations?.[0]?.getSourceFile().fileName;
    const path = source ? relative(root, source).replaceAll('\\', '/') : '..';
    return path.startsWith('..')
      ? ''
      : path
          .split('/')
          .slice(0, 2)
          .join('/')
          .replace(/\/index\.d\.ts$/, '');
  };
  const isObject = (type: ts.Type): boolean =>
    type.isUnionOrIntersection()
      ? type.types.every(isObject)
      : !!(type.flags & ts.TypeFlags.Object) &&
        !checker.isArrayLikeType(type) &&
        !type.getCallSignatures().length &&
        own(type).length > 0;
  /** A choice between other exported types. They have their own fields. */
  const isChoice = (symbol: ts.Symbol) =>
    !!symbol.declarations?.some(
      (d) =>
        ts.isTypeAliasDeclaration(d) &&
        ts.isUnionTypeNode(d.type) &&
        d.type.types.every((node) => {
          const target = ts.isTypeReferenceNode(node) && checker.getSymbolAtLocation(node.typeName);
          return target && isPublic(actual(target));
        }),
    );
  const hasFields = (symbol: ts.Symbol) =>
    !isChoice(symbol) && isObject(checker.getDeclaredTypeOfSymbol(symbol));

  /** The exported types that the fields of an object, or the definition of another type, name. */
  function named(symbol: ts.Symbol) {
    const found = new Set<ts.Symbol>();
    const visit = (node: ts.Node) => {
      if (ts.isTypeReferenceNode(node)) {
        const target = checker.getSymbolAtLocation(node.typeName);
        const type = target && actual(target);
        if (type && type !== symbol && isPublic(type)) found.add(type);
      }
      ts.forEachChild(node, visit);
    };
    const type = checker.getDeclaredTypeOfSymbol(symbol);
    // `option` is what readers look for.
    const fields = own(type).sort((a, b) => +(b.getName() === 'option') - +(a.getName() === 'option'));
    const nodes = hasFields(symbol)
      ? fields.flatMap((p) => p.declarations ?? [])
      : (symbol.declarations ?? []);
    nodes.forEach(visit);
    return found;
  }
  const nearby = new Map<ts.Symbol, Set<ts.Symbol>>();
  const next = (symbol: ts.Symbol) => {
    const known = nearby.get(symbol) ?? named(symbol);
    nearby.set(symbol, known);
    return known;
  };

  /** Five components call the type of their ref a handle. Other handles, such as `SdTabHandle`, are no refs. */
  const handles = new Set(
    [...exported].flatMap(([symbol, name]) => {
      const ref = name.endsWith('Props') && checker.getDeclaredTypeOfSymbol(symbol).getProperty('ref');
      const handle = name.replace(/Props$/, 'Handle');
      return ref && new RegExp(`\\b${handle}\\b`).test(typeOf(ref)) ? [handle] : [];
    }),
  );

  const api: Metadata['api'] = {};
  const uses: Types['uses'] = {};
  const kinds: Types['kinds'] = {};
  for (const [symbol, name] of exported) {
    if (!/^Sd\w+(Props|Ref)$/.test(name) && !handles.has(name)) continue;
    api[name] = members(checker.getDeclaredTypeOfSymbol(symbol), name.endsWith('Props'));
    // A type of another folder has its own page, which lists what that type names in turn.
    const home = folder(symbol);
    const seen = new Set([symbol]);
    const add = (type: ts.Symbol) => {
      if (seen.has(type)) return;
      seen.add(type);
      // The forms of an option stand right behind it.
      if (isChoice(type) && folder(type) === home) next(type).forEach(add);
    };
    for (const type of seen) if (type === symbol || folder(type) === home) next(type).forEach(add);
    seen.delete(symbol);
    uses[name] = [...seen]
      .map((type) => exported.get(type)!)
      .filter((used) => !/(Props|Ref)$/.test(used) && !handles.has(used));
    for (const type of seen) kinds[exported.get(type)!] ??= kind(type);
  }
  function kind(symbol: ts.Symbol): Kind {
    const type = checker.getDeclaredTypeOfSymbol(symbol);
    return {
      title: title(symbol),
      path: folder(symbol),
      description: describe(symbol),
      ...(hasFields(symbol)
        ? { members: members(type, /(Option|Configuration)$/.test(exported.get(symbol)!)) }
        : { text: definition(symbol) }),
    };
  }
  function definition(symbol: ts.Symbol) {
    const [node] = symbol.declarations ?? [];
    return node && ts.isTypeAliasDeclaration(node)
      ? node.type.getText().replace(/\s+/g, ' ')
      : print(checker.getDeclaredTypeOfSymbol(symbol), node, ts.TypeFormatFlags.InTypeAlias);
  }
  function title(symbol: ts.Symbol) {
    const parameters = symbol.declarations?.flatMap((d) =>
      ts.isInterfaceDeclaration(d) || ts.isTypeAliasDeclaration(d) ? (d.typeParameters ?? []) : [],
    );
    const names = [...new Set(parameters?.map((p) => p.name.text))];
    return exported.get(symbol)! + (names.length ? `<${names.join(', ')}>` : '');
  }

  const { inventorySha, items } = read('../docs/parity/angular-baseline.json') as {
    inventorySha: string;
    items: Metadata['parity'];
  };
  const { version, peerDependencies, peerDependenciesMeta } = read(
    '../projects/sdcorejs-react/package.json',
  ) as {
    version: string;
    peerDependencies: Record<string, string>;
    peerDependenciesMeta: Record<string, { optional?: boolean }>;
  };
  const metadata = {
    api,
    version,
    packages: Object.fromEntries(
      Object.entries(peerDependencies).filter(([name]) => peerDependenciesMeta[name]?.optional),
    ),
    inventorySha,
    parity: items.map(({ name, implementationStatus, angularPath }) => ({
      name,
      implementationStatus,
      angularPath,
    })),
  };
  return { metadata, types: { kinds, uses } };
}
