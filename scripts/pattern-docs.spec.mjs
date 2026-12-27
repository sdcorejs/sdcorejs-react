import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildManifest,
  docFiles,
  extract,
  featureFiles,
  fillDoc,
  PATTERN_ROOT,
  publicCode,
  run,
} from './pattern-docs.mjs';

const LIST = 'features/demo/pages/list.page.tsx';

describe('pattern docs', () => {
  let root;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'sd-pattern-docs-'));
    mkdirSync(join(root, 'src/features/demo/pages'), { recursive: true });
    mkdirSync(join(root, 'src/core/pattern-shell/source'), { recursive: true });
    mkdirSync(join(root, 'docs'));
    writeFileSync(
      join(root, 'src', LIST),
      [
        '// Adapted from SDCoreJS Angular v19 at 085d4788d (somewhere), MIT.',
        "import { SdButton } from '../../../../../../components/button/index.js';",
        "import { useList } from '../components/use-list.js';",
        'export function ListPage() {',
        '  // #region columns',
        "  const columns = ['code'];",
        '  // #endregion',
        '}',
        '',
      ].join('\r\n'),
    );
    writeFileSync(join(root, 'src/features/demo/pages/list.page.spec.tsx'), 'describe();\n');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('match the code of the features', () => {
    expect(run({ check: true }), 'run `npm run pattern:docs` and commit the result').toEqual([]);
  });

  it('show a file with the imports of an application', () => {
    expect(extract(LIST, undefined, root).split('\n')).toEqual([
      "import { SdButton } from '@sdcorejs/react/components/button';",
      "import { useList } from '../components/use-list.js';",
      'export function ListPage() {',
      "  const columns = ['code'];",
      '}',
    ]);
    expect(extract(LIST, 'columns', root)).toBe("const columns = ['code'];");
  });

  it('refuse what does not exist or is not public', () => {
    expect(() => extract('features/demo/missing.tsx', undefined, root)).toThrow('no such file');
    expect(() => extract(LIST, 'rows', root)).toThrow('no such region');
    expect(() => publicCode(LIST, "from '../../../../../../services/use-observed.js'")).toThrow(
      'does not export',
    );
    expect(() => fillDoc(`<!-- @source ${LIST} -->\ntext`, root)).toThrow('fenced code block');
  });

  it('fill the block after a marker', () => {
    const doc = (code) =>
      ['# List', `<!-- @source ${LIST}#columns -->`, '```tsx', code, '```', 'after'].join('\n');
    expect(fillDoc(doc('written by hand'), root)).toBe(doc("const columns = ['code'];"));
  });

  it('keep the docs and the features for the source view, without tests', () => {
    writeFileSync(join(root, 'docs/list.md'), `<!-- @source ${LIST}#columns -->\n\`\`\`\n\`\`\`\n`);
    expect(run({ root })).toEqual([
      'docs/list.md',
      'src/core/pattern-shell/source/pattern-source.generated.ts',
    ]);
    expect(run({ root, check: true })).toEqual([]);
    const manifest = buildManifest(root);
    expect(manifest).toContain(`  'docs/list.md': '<!-- @source`);
    expect(manifest).toContain(`  '${LIST}': 'import { SdButton }`);
    expect(manifest).not.toContain('.spec.');
  });

  it('carry no notes about versions', () => {
    for (const file of docFiles()) expect(readFileSync(file, 'utf8'), file).not.toMatch(/Core \d+\.\d+\.\d+/);
  });

  it('know every permission of the features, and no other', () => {
    const codes = (text) => new Set(text.match(/PATTERN_[A-Z]+_[RCUD]_[A-Z_]+/g));
    const catalog = readFileSync(join(PATTERN_ROOT, 'src/core/permission/pattern-permission.ts'), 'utf8');
    const features = featureFiles().map((path) => readFileSync(join(PATTERN_ROOT, 'src', path), 'utf8'));
    expect([...codes(features.join('\n'))].sort()).toEqual([...codes(catalog)].sort());
  });
});
