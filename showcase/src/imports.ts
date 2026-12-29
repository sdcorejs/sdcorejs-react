/** Names that the main entry leaves out, because they need another package or are only for reading. */
const separate: readonly [RegExp, string][] = [
  [/^SdKeycloak/, 'modules/keycloak'],
  [/^useSdExcel$/, 'services/excel'],
  [/^SdPattern(Provider|Routes)$/, 'modules/pattern'],
];
const pathOf = (name: string) => {
  const [, path] = separate.find(([names]) => names.test(name)) ?? [];
  return '@sdcorejs/react' + (path ? '/' + path : '');
};
/** A component, a function or a class. Another name of the library in a sample is a type. */
const isValue = (name: string, code: string) =>
  new RegExp(`(?<![\\w)])<${name}[\\s/>]|\\b${name}\\(|\\bnew ${name}\\b`).test(code);

/** The sample with the imports from the library that it does not show itself, so that a copy of it is complete. */
export function withImports(code: string): string {
  const shown = new Set(
    [...code.matchAll(/import (?:type )?\{([^}]*)\}/g)].flatMap(([, names]) =>
      names!.split(',').map((name) => name.replace(/\btype\b/, '').trim()),
    ),
  );
  const names = [
    ...new Set([...code.matchAll(/\b(I?Sd[A-Z]\w+|useSd[A-Z]\w+|sd[A-Z]\w+(?=\())/g)].map(([name]) => name)),
  ].filter((name) => !shown.has(name) && !new RegExp(`(?:function|const|class|type) ${name}\\b`).test(code));
  if (!names.length) return code;
  const groups = new Map<string, string[]>();
  for (const name of names)
    groups.set(pathOf(name), [
      ...(groups.get(pathOf(name)) ?? []),
      isValue(name, code) ? name : 'type ' + name,
    ]);
  const lines = [...groups].map(([path, all]) => {
    const line = `import { ${all.join(', ')} } from '${path}';`;
    return line.length <= 90 ? line : `import {\n  ${all.join(',\n  ')},\n} from '${path}';`;
  });
  return lines.join('\n') + (code.startsWith('import ') ? '\n' : '\n\n') + code;
}
