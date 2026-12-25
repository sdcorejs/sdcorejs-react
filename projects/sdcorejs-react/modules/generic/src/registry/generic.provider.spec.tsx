import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createAdapter, schemaOf } from '../generic.harness.js';
import { SdGenericProvider, useGenericRuntime } from './generic.provider.js';
import { SdGenericScope } from './generic-scope.js';

const adapterOf = (module: string) => ({ ...createAdapter(schemaOf(), []), module });

describe('what a provider registers', () => {
  it('finds an adapter by its module, the nearest one first', () => {
    const outer = { tms: adapterOf('tms'), wms: adapterOf('wms') };
    const inner = adapterOf('tms');
    const parent = new SdGenericScope({ adapters: [outer.tms, outer.wms] });
    const scope = new SdGenericScope({ adapters: [inner] }, [], parent);
    expect(scope.adapter('tms')).toBe(inner);
    expect(scope.adapter('wms')).toBe(outer.wms);
    expect(parent.adapter('tms')).toBe(outer.tms);
    expect(scope.adapter('nope')).toBeUndefined();
    expect(() => scope.requireAdapter('nope')).toThrow(/nope/);
  });

  it('refuses a module or an entity that is registered twice in one place', () => {
    expect(() => new SdGenericScope({ adapters: [adapterOf('tms'), adapterOf('tms')] })).toThrow(/tms/);
    const order = { module: 'tms', entity: 'order' };
    expect(() => new SdGenericScope({}, [order, { ...order }])).toThrow(/tms\.order/);
  });

  it('finds the changes of an entity, the nearest ones first', () => {
    const far = { module: 'tms', entity: 'order' };
    const near = { module: 'tms', entity: 'order' };
    const other = { module: 'wms', entity: 'order' };
    const scope = new SdGenericScope({}, [near], new SdGenericScope({}, [far, other]));
    expect(scope.entity('tms', 'order')).toBe(near);
    expect(scope.entity('wms', 'order')).toBe(other);
    expect(scope.entity('tms', 'customer')).toBeUndefined();
  });

  it('checks permissions unless the nearest provider that says something turns them off', () => {
    expect(new SdGenericScope().permissionEnabled()).toBe(true);
    const off = new SdGenericScope({ permission: false });
    expect(off.permissionEnabled()).toBe(false);
    expect(new SdGenericScope({}, [], off).permissionEnabled()).toBe(false);
    expect(new SdGenericScope({ permission: true }, [], off).permissionEnabled()).toBe(true);
  });

  it('shares one runtime below a provider, and a provider inside looks outwards', () => {
    const configuration = { adapters: [adapterOf('tms')], permission: false };
    const seen: ReturnType<typeof useGenericRuntime>[] = [];
    function Probe({ name }: { name: string }) {
      const runtime = useGenericRuntime();
      seen.push(runtime);
      return (
        <span>{name + ':' + !!runtime.scope.adapter('tms') + ':' + runtime.scope.permissionEnabled()}</span>
      );
    }
    const entities = [{ module: 'tms', entity: 'order' }];
    render(
      <SdGenericProvider configuration={configuration}>
        <Probe name="outer" />
        <SdGenericProvider entities={entities}>
          <Probe name="inner" />
          <Probe name="again" />
        </SdGenericProvider>
      </SdGenericProvider>,
    );
    for (const name of ['outer', 'inner', 'again'])
      expect(screen.getByText(name + ':true:false')).toBeVisible();
    expect(seen[1]).toBe(seen[2]);
    expect(seen[0]).not.toBe(seen[1]);
  });

  it('says what is missing without a provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Probe = () => <>{String(useGenericRuntime())}</>;
    expect(() => render(<Probe />)).toThrow('The generic screens require SdGenericProvider');
  });
});
