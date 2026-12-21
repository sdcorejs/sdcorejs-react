// Release checks for the npm workflow (.github/workflows/publish-npm.yml).
//   node scripts/release.mjs plan        check version, tag, showcase and changelog; write the plan
//   node scripts/release.mjs pack <dir>  check the packed archive in <dir>; write checksum and notes
// Without GitHub Actions variables, `plan` checks the working tree and never plans a publication.
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PACKAGE = '@sdcorejs/react';
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

/** `latest` for a stable version; the first prerelease word otherwise, such as `beta` or `rc`. */
export function distTag(version) {
  const prerelease = version.split('-').slice(1).join('-');
  if (!prerelease) return 'latest';
  const id = prerelease.split('.')[0];
  return /^[a-z]+$/i.test(id) ? id.toLowerCase() : 'next';
}

/** The body of the `## <version>` section of the changelog. */
export function releaseNotes(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `## ${version}` || line.startsWith(`## ${version} `));
  if (start < 0) throw new Error(`CHANGELOG.md has no "## ${version}" section.`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## '));
  const notes = (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();
  if (!notes) throw new Error(`The "## ${version}" section of CHANGELOG.md is empty.`);
  return notes;
}

/**
 * Decide what the workflow does. Publication needs a tag `v<version>`, pushed or selected for a
 * manual run with `dry_run` cleared. Every other run checks and packs only.
 */
export function plan({ version, showcaseVersion, changelog, event, refType, refName, dryRun }) {
  if (!SEMVER.test(version)) throw new Error(`${PACKAGE} has an invalid version "${version}".`);
  if (showcaseVersion !== version) {
    throw new Error(`The showcase depends on ${PACKAGE}@${showcaseVersion}, not ${version}.`);
  }
  releaseNotes(changelog, version);
  const tag = `v${version}`;
  const tagged = refType === 'tag' && refName === tag;
  let publish = false;
  if (event === 'push') {
    if (!tagged) throw new Error(`The pushed tag ${refName} does not match ${PACKAGE}@${version}.`);
    publish = true;
  } else if (event === 'workflow_dispatch') {
    if (!dryRun) {
      if (!tagged) throw new Error(`Select the tag ${tag} to publish. The run used ${refType} ${refName}.`);
      publish = true;
    }
  } else if (event) {
    throw new Error(`Unexpected event ${event}.`);
  }
  const tagName = distTag(version);
  return { version, tag, dist_tag: tagName, prerelease: tagName !== 'latest', publish };
}

/** Check the `npm pack --json` result and describe the archive. */
export function archive(packJson, version) {
  const [pack] = JSON.parse(packJson);
  if (pack?.name !== PACKAGE || pack.version !== version) {
    throw new Error(`Packed ${pack?.name}@${pack?.version}, expected ${PACKAGE}@${version}.`);
  }
  for (const file of ['package.json', 'README.md', 'LICENSE']) {
    if (!pack.files.some((entry) => entry.path === file)) throw new Error(`The archive has no ${file}.`);
  }
  return { tarball: pack.filename, integrity: pack.integrity };
}

function output(values) {
  const text = Object.entries(values)
    .map(([key, value]) => `${key}=${value}\n`)
    .join('');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, text);
  process.stdout.write(text);
}

function main([command, dir]) {
  const read = (file) => readFileSync(file, 'utf8');
  const { version } = JSON.parse(read('projects/sdcorejs-react/package.json'));
  const changelog = read('CHANGELOG.md');
  if (command === 'plan') {
    const event = process.env.GITHUB_EVENT_NAME ?? '';
    output(
      plan({
        version,
        showcaseVersion: JSON.parse(read('showcase/package.json')).dependencies[PACKAGE],
        changelog,
        event,
        refType: process.env.GITHUB_REF_TYPE ?? '',
        refName: process.env.GITHUB_REF_NAME ?? '',
        dryRun: event === 'workflow_dispatch' && process.env.DRY_RUN !== 'false',
      }),
    );
  } else if (command === 'pack' && dir) {
    const { tarball, integrity } = archive(read(join(dir, 'pack.json')), version);
    const sha256 = createHash('sha256')
      .update(readFileSync(join(dir, tarball)))
      .digest('hex');
    writeFileSync(join(dir, 'sha256.txt'), `${sha256}  ${tarball}\n`);
    writeFileSync(join(dir, 'notes.md'), releaseNotes(changelog, version) + '\n');
    output({ tarball, integrity, sha256 });
  } else {
    throw new Error('Usage: node scripts/release.mjs plan | pack <dir>');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}
