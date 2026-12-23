import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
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
export default defineConfig({
  build: {
    lib: { entry, formats: ['es'], fileName: (_, key) => key + '.js', cssFileName: 'sd-core' },
    sourcemap: true,
    minify: false,
    rolldownOptions: {
      external: /^(react(-dom)?|antd|lucide-react|@sdcorejs\/utils|exceljs|pdfjs-dist)(\/|$)/,
      output: { chunkFileNames: 'shared/[name]-[hash].js' },
    },
  },
});
