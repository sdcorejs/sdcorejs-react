import { expect, it } from 'vitest';
import { withImports } from './imports';

it('adds what a sample uses and does not import', () => {
  expect(withImports('<SdInput label="Tên" />')).toBe(
    'import { SdInput } from \'@sdcorejs/react\';\n\n<SdInput label="Tên" />',
  );
});
it('marks types, and leaves the names of the sample alone', () => {
  const code =
    'const option: SdTableOption<Order> = {};\nfunction SdOwn() { return <SdTable option={option} />; }';
  expect(withImports(code)).toBe(`import { type SdTableOption, SdTable } from '@sdcorejs/react';\n\n${code}`);
});
it('adds only what an import of the sample lacks', () => {
  const code =
    "import { SdForm, type SdInputRef } from '@sdcorejs/react';\nconst ref = useRef<SdInputRef>(null);";
  expect(withImports(code)).toBe(code);
  expect(withImports(code + '\nconst form = useSdForm();')).toMatch(
    /^import \{ useSdForm \} from '@sdcorejs\/react';\n/,
  );
});
it('names the entry of what the main one leaves out', () => {
  expect(withImports('const excel = useSdExcel();')).toContain(
    "import { useSdExcel } from '@sdcorejs/react/services/excel';",
  );
});
