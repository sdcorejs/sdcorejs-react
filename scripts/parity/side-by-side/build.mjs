// Build one page with the pinned Angular library and one with the built React library.
// The Angular checkout is only read. Its sources are extracted into a work folder, and the work folder links
// to the packages that are installed in the checkout. Remove that link before you delete the work folder.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const here = import.meta.dirname;
export const root = resolve(here, '../../..');
export const angularRepo = resolve(process.env.SDCOREJS_ANGULAR ?? resolve(root, '../sdcorejs-angular'));
export const work = resolve(process.env.SDCOREJS_PARITY_WORK ?? join(tmpdir(), 'sdcorejs-parity'));
export const { inventorySha: sha } = JSON.parse(
  readFileSync(resolve(root, 'docs/parity/angular-baseline.json'), 'utf8'),
);

function prepareAngular() {
  const marker = join(work, 'revision.txt');
  if (!existsSync(marker) || readFileSync(marker, 'utf8') !== sha) {
    if (existsSync(join(work, 'projects'))) rmSync(join(work, 'projects'), { recursive: true });
    mkdirSync(work, { recursive: true });
    const archive = join(work, 'source.tar');
    execFileSync('git', ['-C', angularRepo, 'archive', '--format=tar', '-o', archive, sha, 'versions/v19']);
    execFileSync('tar', ['-xf', 'source.tar', '--strip-components=2'], { cwd: work });
    rmSync(archive);
    writeFileSync(marker, sha);
  }
  const packages = join(work, 'node_modules');
  if (!existsSync(packages))
    symlinkSync(join(angularRepo, 'versions/v19/node_modules'), packages, 'junction');
  const read = (name) => JSON.parse(readFileSync(join(work, name), 'utf8').replace(/^\/\*.*\*\/$/gm, ''));
  const write = (name, value) => writeFileSync(join(work, name), JSON.stringify(value, null, 2));
  const workspace = read('angular.json');
  workspace.projects.parity = {
    projectType: 'application',
    root: 'parity',
    sourceRoot: 'parity',
    architect: {
      build: {
        builder: '@angular-devkit/build-angular:application',
        options: {
          outputPath: { base: 'dist/parity', browser: '' },
          index: 'parity/index.html',
          browser: 'parity/main.ts',
          polyfills: ['zone.js'],
          tsConfig: 'parity/tsconfig.json',
          inlineStyleLanguage: 'scss',
          styles: ['projects/sdcorejs-angular/assets/scss/sd-core.scss', 'parity/styles.scss'],
          optimization: false,
          aot: true,
          preserveSymlinks: false,
        },
      },
    },
  };
  workspace.cli = { ...workspace.cli, analytics: false };
  write('angular.json', workspace);
  if (existsSync(join(work, 'parity'))) rmSync(join(work, 'parity'), { recursive: true });
  cpSync(join(here, 'angular'), join(work, 'parity'), { recursive: true });
  const { compilerOptions, angularCompilerOptions } = read('tsconfig.json');
  write('parity/tsconfig.json', {
    compilerOptions: {
      ...compilerOptions,
      baseUrl: '..',
      rootDir: '..',
      outDir: '../dist/out-tsc',
      lib: ['ES2022', 'DOM', 'DOM.Iterable'],
      types: [],
      paths: {
        '@sdcorejs/angular': ['./projects/sdcorejs-angular/src/public-api.ts'],
        '@sdcorejs/angular/*': ['./projects/sdcorejs-angular/*'],
      },
    },
    // The page runs the library. Checking its templates is the job of its own build.
    angularCompilerOptions: { ...angularCompilerOptions, strictTemplates: false },
    files: ['main.ts'],
  });
}

export function buildAngular() {
  prepareAngular();
  execFileSync(
    process.execPath,
    ['--max_old_space_size=8000', 'node_modules/@angular/cli/bin/ng.js', 'build', 'parity'],
    { cwd: work, stdio: 'inherit', env: { ...process.env, NG_CLI_ANALYTICS: 'false' } },
  );
  return join(work, 'dist/parity');
}

export async function buildReact() {
  const { build } = await import('vite');
  const { default: react } = await import('@vitejs/plugin-react');
  const outDir = join(work, 'react');
  await build({
    root: join(here, 'react'),
    configFile: false,
    logLevel: 'warn',
    plugins: [react()],
    build: { outDir, emptyOutDir: true, target: 'esnext', chunkSizeWarningLimit: 10_000 },
  });
  return outDir;
}

if (process.argv[1] === import.meta.filename) {
  const only = process.argv[2];
  if (only !== 'react') buildAngular();
  if (only !== 'angular') await buildReact();
}
