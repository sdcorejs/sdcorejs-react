import ts from 'typescript';
import { readFileSync, globSync } from 'node:fs';
import { resolve, dirname, relative, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
export const canonical = 'versions/v19/projects/sdcorejs-angular';
export function git(repo, ...args) {
  return execFileSync('git', ['--no-optional-locks', '-C', repo, ...args], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
}
export function revision(repo, ref) {
  const sha = git(repo, 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
  if (!/Source of truth[^\n]*versions\/v19/i.test(git(repo, 'show', sha + ':AGENTS.md')))
    throw Error('Confirm canonical workspace at ' + sha);
  return sha;
}
const read = (p) => readFileSync(p, 'utf8');
const unix = (p) => p.split(sep).join('/');
const sort = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const decorators = (d) =>
  ts.canHaveDecorators(d)
    ? (ts
        .getDecorators(d)
        ?.map((v) => v.expression)
        .filter(ts.isCallExpression) ?? [])
    : [];
const arg = (obj, key) => obj?.properties?.find((p) => p.name?.getText() === key)?.initializer?.text;
export function contract(d) {
  const properties = [],
    events = [],
    methods = [];
  for (const m of d.members) {
    if (
      !m.name ||
      m.modifiers?.some((k) =>
        [ts.SyntaxKind.PrivateKeyword, ts.SyntaxKind.ProtectedKeyword].includes(k.kind),
      )
    )
      continue;
    const name = m.name.getText(),
      call = m.initializer;
    const deco = decorators(m).find((v) => ['Input', 'Output'].includes(v.expression.getText()));
    const fn =
      deco?.expression.getText().toLowerCase() ??
      (call && ts.isCallExpression(call) ? call.expression.getText().replace('.required', '') : '');
    if (['input', 'model', 'output'].includes(fn)) {
      const alias =
        deco?.arguments[0]?.text ??
        arg(deco?.arguments[0], 'alias') ??
        arg(call?.arguments?.at(-1), 'alias') ??
        name;
      const item = { name: alias, member: name, signature: m.getText().replace(/\s+/g, ' ') };
      if (fn !== 'output') properties.push(item);
      if (fn === 'output') events.push(item);
      if (fn === 'model') events.push({ ...item, name: alias + 'Change' });
    } else if (ts.isMethodDeclaration(m) && !/^ng[A-Z]|^#/.test(name)) methods.push(name);
  }
  return { properties, events, methods };
}
export function scan(repo) {
  const base = resolve(repo, canonical);
  const sha = revision(repo, 'HEAD');
  if (git(repo, 'status', '--porcelain', '--', canonical, 'AGENTS.md'))
    throw Error('Confirm clean v19 reference and AGENTS.md');
  const entries = globSync('**/ng-package.json', { cwd: base })
    .map((p) => ({
      key: unix(dirname(p)),
      file: resolve(base, dirname(p), JSON.parse(read(resolve(base, p))).lib.entryFile),
    }))
    .sort((a, b) => sort(a.key, b.key));
  if (!entries.some((e) => e.file === resolve(base, 'src/public-api.ts')))
    throw Error('Missing Angular primary entry point');
  const program = ts.createProgram(
    entries.map((e) => e.file),
    {
      noLib: true,
      types: [],
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      paths: {
        '@sdcorejs/angular': [resolve(base, 'src/public-api.ts')],
        '@sdcorejs/angular/*': [base + '/*'],
      },
      experimentalDecorators: true,
    },
  );
  const checker = program.getTypeChecker(),
    items = new Map(),
    edges = {};
  function owner(p) {
    return entries.findLast((e) => p.startsWith(e.key + '/'))?.key ?? '.';
  }
  for (const { key, file } of entries) {
    const s = program.getSourceFile(file);
    const module = s && checker.getSymbolAtLocation(s);
    if (!module) throw Error('Missing Angular module ' + file);
    for (const sym of checker.getExportsOfModule(module)) {
      const def = sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym;
      const d = def.declarations?.[0],
        name = sym.getName();
      const path = d ? unix(relative(base, d.getSourceFile().fileName)) : unix(relative(base, file));
      const id = path + '#' + name;
      if (!items.has(id)) {
        const decor =
          d &&
          decorators(d).find((e) =>
            ['Component', 'Directive', 'Pipe', 'Injectable', 'NgModule'].includes(e.expression.getText()),
          );
        const kind =
          decor?.expression.getText() ?? (d ? ts.SyntaxKind[d.kind].replace('Declaration', '') : 'ReExport');
        const internal = name.startsWith('ɵ');
        const strategy = internal
          ? 'Review internal'
          : kind === 'NgModule'
            ? 'Angular-only'
            : ['Directive', 'Injectable', 'Pipe'].includes(kind)
              ? 'React adapter'
              : kind === 'Component'
                ? 'Direct React equivalent'
                : ['Enum', 'TypeAlias', 'Interface', 'Function'].includes(kind)
                  ? 'Shared TypeScript candidate'
                  : 'Requires architecture decision';
        const ui = ['Component', 'Directive'].includes(kind);
        items.set(id, {
          name,
          path,
          kind,
          strategy,
          entries: [],
          ...(ui ? { selector: arg(decor.arguments[0], 'selector'), ...contract(d) } : {}),
        });
      }
      items.get(id).entries.push(key);
    }
    edges[key] = new Set();
  }
  for (const s of program.getSourceFiles()) {
    const key = owner(unix(relative(base, s.fileName)));
    for (const i of s.statements) {
      const dep = i.moduleSpecifier?.text;
      if (dep?.startsWith('@sdcorejs/angular/')) edges[key].add(dep.slice('@sdcorejs/angular/'.length));
    }
  }
  return {
    sha,
    canonical,
    dependencies: Object.fromEntries(Object.entries(edges).map(([k, v]) => [k, [...v].sort()])),
    patterns: globSync('modules/pattern/docs/*.md', { cwd: base }).map(unix).sort(),
    assets: globSync('assets/**/*', { cwd: base }).map(unix).sort(),
    symbols: [...items].sort((a, b) => sort(a[0], b[0])).map(([, v]) => v),
  };
}
