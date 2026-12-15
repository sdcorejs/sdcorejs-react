import { expect, expectTypeOf, it } from 'vitest';
import type { SdTreeComponentOption, SdTreeItemLazy, SdTreeItemStatic } from '../index.js';

it('keeps static children and lazy branch hints mutually exclusive', async () => {
  type Item = { name: string };
  const leaf = { id: 'a', label: 'A', data: { name: 'Alpha' } };
  const option: SdTreeComponentOption<Item> = {
    tree: { loadType: 'lazy', onExpandChildren: async (item) => [item] },
    items: [{ ...leaf, hasChildren: true }],
  };
  expectTypeOf<typeof leaf & { children: [] }>().not.toExtend<SdTreeItemLazy<Item>>();
  expectTypeOf<typeof leaf & { hasChildren: true }>().not.toExtend<SdTreeItemStatic<Item>>();
  if (option.tree?.loadType === 'lazy') expect(await option.tree.onExpandChildren(leaf)).toEqual([leaf]);
});
