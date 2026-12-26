// @vitest-environment node
import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { canonical, contract } from './angular.mjs';
import { drift, eventProp, validate, isSpec } from './audit.mjs';
import { filesChanged, impact, comparisonGroups } from './diff.mjs';

// Deliberately unrelated names exercise the member/alias boundary.
const declaration = ts.createSourceFile(
  'control.ts',
  `
class Control {
  valueModel = model<string>('pending', {alias:'model'})
  @Input('size') privateSize = 0
  @Output('sdChange') valueChanged = new EventEmitter<string>()
  protected internal() {}
  reset() {}
}`,
  ts.ScriptTarget.Latest,
  true,
).statements[0];
const bindings = contract(declaration);
const symbol = {
  name: 'Control',
  path: 'forms/control.ts',
  kind: 'Component',
  entries: ['.', 'forms'],
  ...bindings,
};
const angular = {
  sha: '1234567890abcdef'.repeat(2) + '12345678',
  canonical,
  symbols: [symbol],
  dependencies: { '.': ['forms'], forms: [] },
};
const spec = 'forms/control.spec.ts';
const component = {
  path: 'forms/control.tsx',
  callable: true,
  props: { model: {}, onModelChange: { callback: true }, onSdChange: { callback: true } },
};
const react = { '.': { Control: component }, './forms': { Control: component } };
const item = {
  name: 'Control',
  angularPath: symbol.path,
  implementationStatus: 'Partial',
  task: 'P03-001',
  reactPath: 'forms',
  angularBaseline: null,
  apiParity: 'Partial',
  behaviorParity: 'Pending',
  implementedProperties: ['model'],
  missingProperties: ['size'],
  implementedEvents: ['modelChange', 'sdChange'],
  missingEvents: [],
  verification: [spec],
  knownDifferences: [],
};
const audit = (items, library = react) =>
  validate(
    angular,
    { inventorySha: angular.sha, items },
    library,
    new Map([
      [item.task, 'forms'],
      ['P04-001', 'components'],
    ]),
    (file) => file === spec,
  );
describe('public API', () => {
  it('keeps aliases, synthetic model events, defaults and public methods', () => {
    expect(bindings.properties.map((p) => p.name)).toEqual(['model', 'size']);
    expect(bindings.events.map((e) => e.name)).toEqual(['modelChange', 'sdChange']);
    expect(bindings.methods).toEqual(['reset']);
    expect(bindings.properties[0].signature).toContain("model<string>('pending'");
  });
  it('surfaces additions and removals, including both sides of a renamed export', () => {
    const changed = { ...angular, symbols: [{ ...symbol, name: 'NewControl' }] };
    expect(drift(angular, changed)).toEqual([
      { id: 'forms/control.ts#NewControl', change: 'added' },
      { id: 'forms/control.ts#Control', change: 'removed' },
    ]);
  });
  it('flags changed public entries, inputs, events, types and defaults', () => {
    const next = {
      ...symbol,
      entries: ['forms'],
      properties: [{ name: 'model', signature: 'valueModel = model<number>(5)' }],
      events: [],
    };
    expect(drift(angular, { ...angular, symbols: [next] }).map((c) => c.field)).toEqual([
      'entries',
      'properties',
      'events',
    ]);
  });
});
describe('event names', () => {
  it('drops the Sd prefix except where the React name is a DOM event', () => {
    expect(
      ['sdCancel', 'sdReadStateChange', 'modelChange', 'sdChange', 'sdKeydown', 'sdCompositionEnd'].map(
        eventProp,
      ),
    ).toEqual([
      'onCancel',
      'onReadStateChange',
      'onModelChange',
      'onSdChange',
      'onSdKeydown',
      'onSdCompositionEnd',
    ]);
  });
});
describe('manifest', () => {
  it('accepts an honest partial implementation', () => expect(audit([item])).toEqual([]));
  it.each([
    { implementationStatus: 'Unknown' },
    { angularBaseline: angular.sha },
    { angularPath: 'other.ts' },
    { reactPath: '../forms' },
    { task: 'P03-999' },
    { task: 'P04-001' },
    { verification: [] },
    { verification: ['wrong.spec.ts'] },
    { implementedProperties: ['valueModel'] },
    { missingProperties: [] },
    { implementedEvents: ['modelChange', 'modelChange'] },
    { implementedEvents: [], missingEvents: ['modelChange', 'sdChange'] },
    { apiParity: 'Verified' },
    { implementationStatus: 'Verified', angularBaseline: angular.sha },
  ])('rejects invalid claims %j', (override) =>
    expect(audit([{ ...item, ...override }]).length).toBeGreaterThan(0),
  );
  it('accepts what React leaves out on purpose, with its reason', () => {
    const verified = {
      ...item,
      ...{ implementationStatus: 'Verified', angularBaseline: angular.sha },
      ...{ apiParity: 'Verified', behaviorParity: 'Verified', missingProperties: [] },
    };
    expect(audit([{ ...verified, leftOutProperties: { size: 'Material only' } }])).toEqual([]);
    expect(audit([{ ...verified, leftOutProperties: { size: ' ' } }])).not.toEqual([]);
    expect(audit([{ ...verified, leftOutProperties: { model: 'It is there' } }])).not.toEqual([]);
  });
  it('rejects duplicate and missing identities', () => {
    expect(audit([])).toContainEqual(expect.stringContaining('missing mapping'));
    expect(audit([item, item])).toContainEqual(expect.stringContaining('duplicate mapping'));
  });
  it('requires the same exported declaration and callable event props', () => {
    expect(audit([item], { '.': react['.'] })).toContainEqual(expect.stringContaining('React export'));
    const edited = structuredClone(react);
    edited['./forms'].Control.props.onModelChange.callback = false;
    expect(audit([item], edited)).toContainEqual(expect.stringContaining('onModelChange'));
  });
  it('follows a renamed property and an export with its own path only', () => {
    const renamed = structuredClone(react);
    const { props } = renamed['./forms'].Control;
    const [name] = item.implementedProperties;
    props.value = props[name];
    delete props[name];
    expect(audit([item], renamed)).toContainEqual(expect.stringContaining('stale Properties'));
    expect(audit([{ ...item, reactProperties: { [name]: 'value' } }], renamed)).toEqual([]);
    const own = { ...item, reactSubpathOnly: true };
    expect(audit([own])).toContainEqual(expect.stringContaining('React export'));
    expect(audit([own], { './forms': react['./forms'], '.': {} })).toEqual([]);
    expect(audit([own], { '.': {} })).toContainEqual(expect.stringContaining('React export'));
  });
  it('rejects verification paths outside the library or missing files', () => {
    for (const name of ['../other.spec.ts', '/other.spec.ts', 'missing.spec.ts', 'package.json'])
      expect(isSpec(import.meta.dirname, name)).toBe(false);
  });
});
describe('file impact', () => {
  it('keeps comparison-only rows distinct even if they share a verified SHA', () => {
    const verified = { ...item, implementationStatus: 'Verified', angularBaseline: angular.sha };
    const groups = comparisonGroups({ inventorySha: angular.sha, items: [item, verified] });
    expect(groups.map((g) => g.source)).toEqual(['inventory-only', 'verified']);
    expect(groups[0].rows).toEqual([item]);
    expect(() => comparisonGroups({ items: [{ ...item, angularBaseline: angular.sha }] })).toThrow(
      'Invalid verified baseline',
    );
  });
  const graph = {
    '.': ['forms', 'components'],
    shared: [],
    forms: ['shared', 'bridge'],
    bridge: ['forms'],
    components: [],
  };
  it('preserves renamed paths and identifies documentation and test changes', () => {
    const before = canonical + '/shared/old name.ts',
      after = canonical + '/components/new name.ts';
    const data = ['R094', before, after, 'A', 'guide.md', 'M', 'specs/a.spec.ts', ''].join('\0');
    const files = filesChanged(data);
    expect(files.map((f) => f.kind)).toEqual(['source', 'documentation', 'test']);
    expect(files[0]).toMatchObject({ oldPath: before, path: after });
    expect(impact(graph, files, [item]).direct).toEqual(['components', 'shared']);
  });
  it('follows shared consumers through cycles without attributing rollout duplicates', () => {
    const result = impact(
      graph,
      [
        { path: canonical + '/shared/base.ts' },
        { path: 'versions/v20/projects/sdcorejs-angular/components/x.ts' },
      ],
      [item],
    );
    expect(result.affected.sort()).toEqual(['.', 'bridge', 'forms', 'shared']);
    expect(result.verification).toEqual([spec]);
    expect(result.tasks).toEqual([item.task]);
  });
});
