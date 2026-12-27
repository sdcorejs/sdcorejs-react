/**
 * Keeps the docs and the source view of the pattern screens (`modules/pattern`) in step with their code.
 * Adapted from SDCoreJS Angular v19 at 085d4788d (scripts/pattern-docs.mjs), MIT.
 *
 * 1. Code blocks of `README.md` and `docs/*.md` come from `src/features/`. A block is a marker followed by a fence:
 *
 *        <!-- @source features/product/pages/list.page.tsx -->
 *        <!-- @source features/order/pages/list.page.tsx#state -->   (a `#region state` of the file)
 *
 * 2. `src/core/pattern-shell/source/pattern-source.generated.ts` holds the README, the docs and the features for the
 *    drawer "Xem source".
 *
 * Both show the imports people write in an application: `@sdcorejs/react/components/button` instead of the path inside
 * this repository. A feature that imports something the package does not export stops the script.
 *
 *   node scripts/pattern-docs.mjs          # rewrite the code blocks and the source view
 *   node scripts/pattern-docs.mjs --check  # exit 1 when something is old or missing
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LIBRARY = resolve(dirname(fileURLToPath(import.meta.url)), '../projects/sdcorejs-react');
export const PATTERN_ROOT = join(LIBRARY, 'modules', 'pattern');
const MANIFEST = 'src/core/pattern-shell/source/pattern-source.generated.ts';

const MARKER = /^<!-- @source ([^\s#]+)(?:#([\w-]+))? -->$/;
const HEADER = /^\/\/ Adapted from SDCoreJS Angular [^\n]*\n/;

const toPosix = (path) => path.split(sep).join('/');
const read = (file) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

const walk = (folder, accept) =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && accept(entry.name))
        .map((entry) => join(entry.parentPath, entry.name))
        .sort()
    : [];

/** The subpaths of the package, for example `components/button`. */
const packageExports = () =>
  new Set(Object.keys(JSON.parse(read(join(LIBRARY, 'package.json'))).exports).map((path) => path.slice(2)));

/** `README.md` and `docs/*.md`. */
export const docFiles = (root = PATTERN_ROOT) => [
  ...[join(root, 'README.md')].filter(existsSync),
  ...walk(join(root, 'docs'), (name) => name.endsWith('.md')),
];

/** Features without their tests, as paths below `src/`. */
export const featureFiles = (root = PATTERN_ROOT) =>
  walk(join(root, 'src', 'features'), (name) => /\.tsx?$/.test(name) && !/\.spec\.tsx?$/.test(name)).map(
    (file) => toPosix(relative(join(root, 'src'), file)),
  );

/** The code of a feature with the imports of an application. `exported` holds the subpaths of the package. */
export function publicCode(path, text, exported = packageExports()) {
  const folder = posix.join('modules/pattern/src', posix.dirname(path));
  return text.replace(HEADER, '').replaceAll(/(from |import\()'(\.[^']+)'/g, (found, before, target) => {
    const file = posix.join(folder, target);
    if (file.startsWith('modules/pattern/')) return found;
    const subpath = file.replace(/\/index\.js$/, '');
    if (!exported.has(subpath)) throw new Error(`${path} imports ${file}, which the package does not export`);
    return `${before}'@sdcorejs/react/${subpath}'`;
  });
}

/** A file of the features, or one `#region` of it without the lines around it. */
export function extract(path, region, root = PATTERN_ROOT) {
  const file = join(root, 'src', ...path.split('/'));
  if (!existsSync(file)) throw new Error(`@source ${path}: there is no such file`);
  const lines = publicCode(path, read(file)).trimEnd().split('\n');
  // The marks of the regions are for this script.
  const code = (part) => part.filter((line) => !/^\s*\/\/ #(end)?region\b/.test(line));
  if (!region) return code(lines).join('\n');
  const start = lines.findIndex((line) => line.trim() === `// #region ${region}`);
  const end = lines.findIndex((line, index) => index > start && /\/\/ #endregion\b/.test(line));
  if (start < 0 || end < 0) throw new Error(`@source ${path}#${region}: there is no such region`);
  const body = code(lines.slice(start + 1, end));
  const indent = Math.min(...body.filter((line) => line.trim()).map((line) => line.search(/\S/)));
  return body.map((line) => line.slice(indent)).join('\n');
}

/** The Markdown with every `@source` block filled from the code. */
export function fillDoc(markdown, root = PATTERN_ROOT) {
  const lines = markdown.split('\n');
  const filled = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    filled.push(line);
    const [, path, region] = MARKER.exec(line) ?? [];
    if (!path) continue;
    const close = lines.findIndex((text, next) => next > index + 1 && text === '```');
    if (!lines[index + 1]?.startsWith('```') || close < 0)
      throw new Error(`@source ${path}: a fenced code block has to follow the marker`);
    filled.push('```' + extname(path).slice(1), extract(path, region, root), '```');
    index = close;
  }
  return filled.join('\n');
}

const quote = (text) => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\n', '\\n')}'`;

/** The module behind the drawer "Xem source". */
export function buildManifest(root = PATTERN_ROOT) {
  const docs = docFiles(root).map((file) => [toPosix(relative(root, file)), fillDoc(read(file), root)]);
  const features = featureFiles(root).map((path) => [path, extract(path, undefined, root) + '\n']);
  return [
    '// Generated by scripts/pattern-docs.mjs from README.md, docs/ and src/features/ of modules/pattern. Do not edit:',
    '// run `npm run pattern:docs` after changing those files.',
    'export const PATTERN_SOURCE: Readonly<Record<string, string>> = {',
    ...[...docs, ...features].map(([path, text]) => `  ${quote(path)}: ${quote(text)},`),
    '};',
    '',
  ].join('\n');
}

/** Writes what is old, or only names it. Returns the names. */
export function run({ check = false, root = PATTERN_ROOT } = {}) {
  const wanted = [
    ...docFiles(root).map((file) => [file, fillDoc(read(file), root)]),
    [join(root, MANIFEST), buildManifest(root)],
  ];
  const old = wanted.filter(([file, text]) => !existsSync(file) || read(file) !== text);
  if (!check) for (const [file, text] of old) writeFileSync(file, text);
  return old.map(([file]) => toPosix(relative(root, file)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes('--check');
  const old = run({ check });
  if (check && old.length) {
    console.error(`Old: ${old.join(', ')}. Run \`npm run pattern:docs\` and commit the result.`);
    process.exit(1);
  }
  console.log(old.length ? `Updated ${old.join(', ')}.` : 'The pattern docs match the code.');
}
