import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { reference } from './reference.ts';

let known: ReturnType<typeof reference> | undefined;
/** Reading the whole package takes some seconds. */
const read = () => (known ??= reference());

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
            { name: 'types', test: /virtual:sd-types/ },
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
        if (id === 'virtual:sd-api' || id === 'virtual:sd-types') return '\0' + id;
      },
      load(id) {
        if (id === '\0virtual:sd-api') return 'export default ' + JSON.stringify(read().metadata);
        if (id === '\0virtual:sd-types') return 'export default ' + JSON.stringify(read().types);
      },
    },
  ],
});
