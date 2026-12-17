import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import type { Metadata } from './src/metadata';

// Generate the reference from the built public contract. No library sources enter the app.
function metadata(): Metadata {
  const main = fileURLToPath(import.meta.resolve('@sdcorejs/react')).replace(/\.js$/, '.d.ts');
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
  const api: Metadata['api'] = {};
  for (const sym of checker.getExportsOfModule(mod)) {
    const name = sym.getName();
    if (!/^Sd\w+(Props|Ref)$/.test(name)) continue;
    const type = checker.getDeclaredTypeOfSymbol(sym);
    // Standard HTML attributes are documented elsewhere.
    const own = checker
      .getPropertiesOfType(type)
      .filter((p) => !p.declarations?.every((d) => /\/@types\/react\//.test(d.getSourceFile().fileName)));
    api[name] = own.map((p) => {
      const d = p.valueDeclaration ?? p.declarations?.[0] ?? file;
      const text = checker.typeToString(
        checker.getTypeOfSymbolAtLocation(p, d),
        d,
        ts.TypeFormatFlags.NoTruncation,
      );
      return {
        name: p.getName(),
        type: text,
        description: ts.displayPartsToString(p.getDocumentationComment(checker)),
      };
    });
  }
  const { inventorySha, items } = JSON.parse(
    readFileSync(new URL('../docs/parity/angular-baseline.json', import.meta.url), 'utf8'),
  ) as { inventorySha: string; items: Metadata['parity'] };
  const { version } = JSON.parse(
    readFileSync(new URL('../projects/sdcorejs-react/package.json', import.meta.url), 'utf8'),
  ) as { version: string };
  return {
    api,
    version,
    inventorySha,
    parity: items.map(({ name, implementationStatus, task, angularPath }) => ({
      name,
      implementationStatus,
      task,
      angularPath,
    })),
  };
}
export default defineConfig({
  // A project Pages site has a repository prefix. Also support local previews at /.
  base: './',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'reference', test: /virtual:sd-api/ },
            { name: 'react', test: /node_modules\/(?:react|react-dom|scheduler)\// },
            // With their helpers. Otherwise this chunk and the one of the library import each other.
            {
              name: 'icons',
              test: /node_modules\/(?:@ant-design\/(?:icons|icons-svg|colors|fast-color)|@rc-component\/util|clsx|is-mobile|react-is)\//,
            },
            ...['vi', 'en', 'zh', 'ko', 'ja'].map((locale) => ({
              name: 'messages-' + locale,
              test: new RegExp('/dist/i18n/locales/' + locale + '/'),
            })),
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'sd-public-docs',
      resolveId(id) {
        if (id === 'virtual:sd-api') return '\0' + id;
      },
      load(id) {
        if (id === '\0virtual:sd-api') return 'export default ' + JSON.stringify(metadata());
      },
    },
  ],
});
