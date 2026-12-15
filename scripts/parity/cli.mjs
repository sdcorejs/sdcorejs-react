import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { scan, revision } from './angular.mjs';
import { scanReact } from './react.mjs';
import { drift, validate, tasks, isSpec } from './audit.mjs';
import { compare } from './diff.mjs';

const root = resolve(import.meta.dirname, '../..');
const library = resolve(root, 'projects/sdcorejs-react');
const repo = resolve(process.env.SDCOREJS_ANGULAR ?? resolve(root, '../sdcorejs-angular'));
const read = (name) =>
  JSON.parse(readFileSync(resolve(root, 'docs/parity/angular-' + name + '.json'), 'utf8'));
const print = (value) => console.log(JSON.stringify(value, null, 2));
const counts = (items, field) =>
  Object.fromEntries(
    Object.entries(Object.groupBy(items, (item) => item[field] ?? 'Unassessed')).map(([name, rows]) => [
      name,
      rows.length,
    ]),
  );

function verify(rows, filter) {
  const selected = filter ? rows.filter((row) => row.name === filter || row.reactPath === filter) : rows;
  const tests = [...new Set(selected.flatMap((row) => row.verification ?? []))];
  if (!tests.length) throw Error('No verification files for ' + (filter ?? 'mapped symbols'));
  const run = spawnSync(
    process.execPath,
    [
      resolve(root, 'node_modules/vitest/vitest.mjs'),
      'run',
      '--no-cache',
      ...tests.map((file) => 'projects/sdcorejs-react/' + file),
    ],
    { cwd: root, stdio: 'inherit' },
  );
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
}
function main([command, ...args]) {
  const flags = args.filter((a) => a.startsWith('--'));
  const rest = args.filter((a) => !a.startsWith('--'));
  const diff = command === 'diff';
  if (
    !['inventory', 'report', 'check', 'diff', 'verify'].includes(command) ||
    flags.length > 1 ||
    flags.some((flag) => !['--offline', '--live'].includes(flag)) ||
    rest.length > (diff || command === 'verify' ? 1 : 0) ||
    (diff && flags.includes('--offline'))
  ) {
    throw Error(
      'Usage: node scripts/parity/cli.mjs inventory|report|check|verify [symbol] [--offline|--live] or diff [ref] [--live]',
    );
  }
  const offline = flags.includes('--offline') || (!flags.includes('--live') && !diff && !existsSync(repo));
  const mode = offline ? 'offline' : 'live';
  const saved = read('inventory');
  const manifest = read('baseline');
  if (diff) return print(compare(repo, saved, manifest, rest[0] ?? 'HEAD'));
  const angular = offline ? saved : scan(repo);
  const react = scanReact(library);
  if (command === 'inventory') return print({ mode, angular, react });
  const errors = validate(saved, manifest, react, tasks(root), (file) => isSpec(library, file));
  const changes = offline ? [] : drift(saved, angular);
  const items = manifest.items;
  if (!offline && !errors.length) {
    for (const sha of new Set(items.map((row) => row.angularBaseline).filter(Boolean))) revision(repo, sha);
  }
  const summary = {
    mode,
    inventorySha: saved.sha,
    liveSha: offline ? null : angular.sha,
    angularEntries: Object.keys(angular.dependencies).length,
    angularSymbols: angular.symbols.length,
    reactEntries: Object.keys(react).length,
    reactExports: Object.keys(react['.']).length,
    implementation: counts(items, 'implementationStatus'),
    api: counts(items, 'apiParity'),
    behavior: counts(items, 'behaviorParity'),
    verifiedBaselines: items.filter((i) => i.angularBaseline).length,
  };
  if (command === 'report') {
    const components = new Set(
      saved.symbols.filter((s) => s.kind === 'Component').map((s) => s.path + '#' + s.name),
    );
    const rows = items.filter((i) => components.has(i.angularPath + '#' + i.name));
    summary.components = counts(rows, 'implementationStatus');
    summary.unportedComponents = rows.filter((i) => !i.reactPath).map((i) => i.name);
    summary.mappings = items.filter((i) => i.reactPath);
    summary.unmappedExports = items
      .filter((i) => !i.reactPath && Object.hasOwn(react['.'], i.name))
      .map((i) => i.angularPath + '#' + i.name);
  }
  print({ ...summary, changes, errors });
  if (errors.length || changes.length) process.exitCode = 1;
  else if (command === 'verify') verify(items, rest[0]);
}
try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
