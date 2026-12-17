import { describe, expect, it } from 'vitest';
import { collapse, drag, expand, resize, restore, toLayout, type Panel } from './splitter-layout.js';

const panel = (id: string, size: number, change: Partial<Panel> = {}): Panel => ({
  id,
  unit: 'px',
  minSize: 0,
  collapsible: false,
  declared: size,
  size,
  last: size,
  collapsed: false,
  ...change,
});
const sizes = (panels: readonly Panel[]) => panels.map(({ size, collapsed }) => (collapsed ? 'x' : size));

describe('drag', () => {
  it('moves space between a pixel panel and the flexible rest', () => {
    const panels = [panel('a', 200, { minSize: 100, maxSize: 300 }), panel('b', 1, { unit: 'flex' })];
    const [wider, used] = drag(panels, 0, 50, 1000, 0.5);
    expect([sizes(wider), used]).toEqual([[250, 1], 50]);
    expect(drag(panels, 0, 500, 1000, 0.5)[1]).toBe(100);
    expect(drag(panels, 0, -150, 1000, 0.5)[1]).toBe(-100);
  });
  it('keeps the total share of flexible panels', () => {
    const panels = [1, 1, 2].map((size, i) => panel('p' + i, size, { unit: 'flex' }));
    const [next] = drag(panels, 0, 100, 800, 0.5);
    expect(sizes(next)).toEqual([1.5, 0.5, 2]);
  });
  it('folds far below the minimum and opens past it', () => {
    const panels = [panel('a', 200, { minSize: 100, collapsible: true }), panel('b', 1, { unit: 'flex' })];
    const [short, stopped] = drag(panels, 0, -140, 1000, 0.5);
    expect([sizes(short), stopped]).toEqual([[100, 1], -100]);
    const [folded, used] = drag(panels, 0, -160, 1000, 0.5);
    expect([sizes(folded), used]).toEqual([['x', 1], -200]);
    expect(drag(folded, 0, 60, 1000, 0.5)).toEqual([folded, 0]);
    const [open] = drag(folded, 0, 120, 1000, 0.5);
    expect(sizes(open)).toEqual([200, 1]);
  });
  it('ignores a handle without neighbours', () => {
    const panels = [panel('a', 200)];
    expect(drag(panels, 0, 10, 100, 0.5)).toEqual([panels, 0]);
  });
});

it('folds, restores the last size and clamps', () => {
  const panels = [panel('a', 200, { collapsible: true, minSize: 80, maxSize: 240 })];
  const folded = collapse(resize(panels, 0, 500), 0);
  expect(collapse(folded, 0)).toBe(folded);
  expect(sizes(expand(folded, 0))).toEqual([240]);
  expect(collapse([panel('b', 1)], 0)).toHaveLength(1);
  expect(expand(panels, 0)).toBe(panels);
  expect(resize(panels, 4, 1)).toBe(panels);
});

it('restores by id and skips a changed unit or a broken size', () => {
  const a = panel('a', 200);
  const layout = toLayout([{ ...a, size: 320, collapsed: true }]);
  expect(restore(a, layout)).toMatchObject({ size: 320, last: 320, collapsed: true });
  expect(restore({ ...a, unit: 'flex' }, layout)).toMatchObject({ size: 200, collapsed: false });
  expect(restore({ ...a, id: 'z' }, layout).size).toBe(200);
  expect(restore(a, { v: 1, panels: [{ id: 'a', unit: 'px', size: NaN, collapsed: false }] })).toBe(a);
  expect(restore(a, {} as never)).toBe(a);
});
