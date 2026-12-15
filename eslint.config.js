import eslint from '@eslint/js';
import ts from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
export default [
  { ignores: ['**/dist/**', '**/coverage/**', '**/test-results/**', '**/playwright-report/**'] },
  { languageOptions: { globals: globals.node } },
  eslint.configs.recommended,
  ...ts.configs.recommended,
  { ...hooks.configs.flat.recommended, files: ['**/*.{ts,tsx}'] },
];
