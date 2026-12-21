// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { archive, distTag, plan, releaseNotes } from './release.mjs';

const changelog = `# Changelog

## 1.0.0 · First npm release

- Stable API.

## 0.1.0-beta.0 · Showcase preview

- Preview.
`;
const base = { version: '1.0.0', showcaseVersion: '1.0.0', changelog };

describe('release plan', () => {
  it('publishes a pushed tag that matches the package version', () => {
    expect(plan({ ...base, event: 'push', refType: 'tag', refName: 'v1.0.0' })).toEqual({
      version: '1.0.0',
      tag: 'v1.0.0',
      dist_tag: 'latest',
      prerelease: false,
      publish: true,
    });
  });

  it('rejects a pushed tag for another version', () => {
    expect(() => plan({ ...base, event: 'push', refType: 'tag', refName: 'v1.0.1' })).toThrow(
      'does not match @sdcorejs/react@1.0.0',
    );
  });

  it('only checks on a manual dry run, and publishes a selected tag when the box is cleared', () => {
    const run = { ...base, event: 'workflow_dispatch', refType: 'branch', refName: 'main' };
    expect(plan({ ...run, dryRun: true }).publish).toBe(false);
    expect(() => plan({ ...run, dryRun: false })).toThrow('Select the tag v1.0.0');
    expect(plan({ ...run, refType: 'tag', refName: 'v1.0.0', dryRun: false }).publish).toBe(true);
  });

  it('never publishes outside GitHub Actions', () => {
    expect(plan({ ...base, event: '', refType: '', refName: '' }).publish).toBe(false);
  });

  it('requires a valid version, a matching showcase and a changelog section', () => {
    expect(() => plan({ ...base, version: '1.0', showcaseVersion: '1.0' })).toThrow('invalid version');
    expect(() => plan({ ...base, showcaseVersion: '0.1.0-beta.0' })).toThrow('showcase depends');
    expect(() => plan({ ...base, version: '1.0.1', showcaseVersion: '1.0.1' })).toThrow(
      'no "## 1.0.1" section',
    );
  });
});

describe('release details', () => {
  it('names the npm tag from the prerelease word', () => {
    expect(distTag('1.0.0')).toBe('latest');
    expect(distTag('1.1.0-beta.2')).toBe('beta');
    expect(distTag('2.0.0-RC.1')).toBe('rc');
    expect(distTag('2.0.0-0.3')).toBe('next');
  });

  it('reads one changelog section', () => {
    expect(releaseNotes(changelog, '1.0.0')).toBe('- Stable API.');
    expect(releaseNotes(changelog, '0.1.0-beta.0')).toBe('- Preview.');
    expect(() => releaseNotes('## 1.0.0\n\n## 0.9.0\n- x', '1.0.0')).toThrow('is empty');
  });

  it('accepts only the expected archive', () => {
    const pack = (name, version, files = ['package.json', 'README.md', 'LICENSE']) =>
      JSON.stringify([
        {
          name,
          version,
          filename: 'sdcorejs-react-1.0.0.tgz',
          integrity: 'sha512-x',
          files: files.map((path) => ({ path })),
        },
      ]);
    expect(archive(pack('@sdcorejs/react', '1.0.0'), '1.0.0')).toEqual({
      tarball: 'sdcorejs-react-1.0.0.tgz',
      integrity: 'sha512-x',
    });
    expect(() => archive(pack('@sdcorejs/react', '0.9.0'), '1.0.0')).toThrow(
      'expected @sdcorejs/react@1.0.0',
    );
    expect(() => archive(pack('@sdcorejs/react', '1.0.0', ['package.json']), '1.0.0')).toThrow(
      'no README.md',
    );
  });
});
