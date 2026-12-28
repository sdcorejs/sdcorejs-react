import { existsSync, globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extras, guides, install } from './library';

const library = 'projects/sdcorejs-react';
const read = (path: string) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const { peerDependencies, peerDependenciesMeta } = JSON.parse(read(`${library}/package.json`)) as {
  peerDependencies: Record<string, string>;
  peerDependenciesMeta: Record<string, { optional?: boolean }>;
};
const linked = Object.values(guides).flat();
const commands = extras.map(({ packages }) => install(packages, peerDependencies));

describe('guides of the documentation', () => {
  it.each([...new Set(linked)])('%s exists', (path) => {
    expect(existsSync(join(library, path))).toBe(true);
  });

  it('links every guide of the library from a page', () => {
    const all = globSync(
      `${library}/{components,core,directives,forms,handlers,interceptors,modules,pipes,services,utilities}/**/sd-*.md`,
    )
      .map((path) => path.replaceAll('\\', '/').replace(`${library}/`, ''))
      .filter((path) => !path.includes('node_modules'));
    expect(all.length).toBeGreaterThan(90);
    expect(all.filter((path) => !linked.includes(path))).toEqual([]);
  });
});

describe('optional packages of the documentation', () => {
  it('are the optional packages of the library', () => {
    const optional = Object.keys(peerDependencies).filter((name) => peerDependenciesMeta[name]?.optional);
    expect(extras.flatMap(({ packages }) => packages).sort()).toEqual(optional.sort());
  });

  it.each(commands)('names "%s" on npm', (command) => {
    expect(command).not.toContain('undefined');
    expect(read('README.npm.md')).toContain(command);
  });

  it('gives the same commands in the guides', () => {
    const texts = ['editor/sd-editor', 'preview/sd-preview', 'code-editor/sd-code-editor'].map((path) =>
      read(`${library}/components/${path}.md`),
    );
    texts.push(
      read(`${library}/services/excel/sd-excel.md`),
      read(`${library}/modules/keycloak/sd-keycloak.md`),
    );
    commands.forEach((command, index) => expect(texts[index]).toContain(command + '\n'));
  });
});

describe('README on npm', () => {
  it('is the README of the package', () => {
    expect(read(`${library}/README.md`)).toBe(read('README.npm.md'));
  });

  it('starts with both providers', () => {
    const [first] = /```tsx\n[\s\S]*?```/.exec(read('README.npm.md'))!;
    expect(first).toMatch(
      /<SdCoreProvider[^]*<SdServicesProvider>[^]*<\/SdServicesProvider>[^]*<\/SdCoreProvider>/,
    );
  });
});
