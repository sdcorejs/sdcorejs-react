import { defineConfig } from 'vite';
import { readdirSync, readFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  exports: Record<string, unknown>;
};
const entry = Object.fromEntries(
  Object.keys(pkg.exports)
    .filter((key) => !key.endsWith('.css'))
    .map((key) => {
      const path = key === '.' ? 'src/public-api' : key.slice(2) + '/index';
      return [path, path + '.ts'];
    }),
);
/** Pages an application copies to its public folder. */
const pages = 'modules/keycloak/htmls';
export default defineConfig({
  plugins: [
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
        /^(react(-dom)?|antd|lucide-react|@sdcorejs\/utils|exceljs|keycloak-js|pdfjs-dist|prismjs)(\/|$)/,
      output: { chunkFileNames: 'shared/[name]-[hash].js' },
    },
  },
});
