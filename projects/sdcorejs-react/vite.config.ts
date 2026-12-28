import { defineConfig } from 'vite';
import { readdirSync, readFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  exports: Record<string, unknown>;
};
const entry = Object.fromEntries(
  Object.keys(pkg.exports)
    .filter((key) => !/\.(css|json)$/.test(key))
    .map((key) => {
      const path = key === '.' ? 'src/public-api' : key.slice(2) + '/index';
      return [path, path + '.ts'];
    }),
);
/**
 * Takes the names of an optional package out of the whole module. An application without the package still builds: Vite
 * puts an empty module in its place, and a single name that is not in there would be an error.
 */
function optionalNames(code: string) {
  let count = 0;
  return code.replace(
    /^import \{ ([^}]+) \} from ("@tiptap\/[^"]+");$/gm,
    (_, names: string, source: string) => {
      const module = `tiptap_${count++}`;
      return `import * as ${module} from ${source}; const { ${names.replaceAll(' as ', ': ')} } = ${module};`;
    },
  );
}
/** Packages that only run in the client part of an application with React Server Components. */
const clientPackages = /^(react(-dom)?|antd|lucide-react|@tiptap)(\/|$)/;
/** Pages an application copies to its public folder. */
const pages = 'modules/keycloak/htmls';
export default defineConfig({
  plugins: [
    {
      name: 'sd-optional-names',
      renderChunk: (code) => ({ code: optionalNames(code), map: null }),
    },
    {
      name: 'sd-use-client',
      /**
       * Marks every file that reaches React. A server component can then render the components. What has no part in
       * React, such as `utilities`, stays callable on the server.
       */
      generateBundle(_, bundle) {
        const chunks = new Map(
          Object.values(bundle).flatMap((file) => (file.type === 'chunk' ? [[file.fileName, file]] : [])),
        );
        const known = new Map<string, boolean>();
        const reaches = (name: string): boolean => {
          const found = known.get(name);
          if (found !== undefined) return found;
          // Two files can import each other.
          known.set(name, false);
          const file = chunks.get(name);
          const result = file ? file.imports.some(reaches) : clientPackages.test(name);
          known.set(name, result);
          return result;
        };
        // On the first line of the code, so the lines of the source map stay right.
        for (const [name, file] of chunks) {
          known.clear();
          if (reaches(name)) file.code = `'use client'; ${file.code}`;
        }
      },
    },
    {
      name: 'sd-pages',
      generateBundle() {
        const folder = new URL(`./${pages}/`, import.meta.url);
        for (const name of readdirSync(folder))
          this.emitFile({
            type: 'asset',
            fileName: `${pages}/${name}`,
            source: readFileSync(new URL(name, folder), 'utf8'),
          });
      },
    },
  ],
  build: {
    lib: { entry, formats: ['es'], fileName: (_, key) => key + '.js', cssFileName: 'sd-core' },
    sourcemap: true,
    minify: false,
    rolldownOptions: {
      external:
        /^(react(-dom)?|antd|lucide-react|@sdcorejs\/utils|@tiptap|exceljs|keycloak-js|pdfjs-dist|prismjs)(\/|$)/,
      output: { chunkFileNames: 'shared/[name]-[hash].js' },
    },
  },
});
