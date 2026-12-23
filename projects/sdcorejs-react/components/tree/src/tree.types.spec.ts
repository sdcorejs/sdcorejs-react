import { expect, expectTypeOf, it } from 'vitest';
import type {
  SdTreeCommand,
  SdTreeComponentOption,
  SdTreeItemLazy,
  SdTreeItemStatic,
  SdTreeRef,
} from '../index.js';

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
it('types commands, actions, searches and the ref', async () => {
  type Item = { name: string };
  const known: SdTreeItemLazy<Item> = { id: 'a', label: 'A', data: { name: 'Alpha' }, hasChildren: true };
  const command: SdTreeCommand<Item> = {
    key: 'rename',
    title: ({ name }) => 'Rename ' + name,
    icon: 'edit',
    hidden: ({ name }) => !name,
    click: (item) => expectTypeOf(item).toEqualTypeOf<Item>(),
  };
  const option: SdTreeComponentOption<Item> = {
    items: async () => [known],
    navigation: true,
    commands: [command],
    selector: {
      visible: true,
      cascade: 'descendants',
      message: (items) => `${items.length} of them`,
      actions: [{ title: 'Move', click: (items) => expectTypeOf(items).toEqualTypeOf<Item[]>() }],
    },
    tree: {
      loadType: 'lazy',
      onExpandChildren: () => [],
      onResolvePath: async (id, signal) => (signal.aborted ? [] : [id]),
      onSearch: async () => [{ path: [known] }],
    },
    emptyTemplate: ({ searching, text }) => (searching ? text : 'Nothing'),
    onActivate: ({ item, node }) => expectTypeOf([item, node.data]).toEqualTypeOf<Item[]>(),
  };
  expect(option.commands).toEqual([command]);
  expectTypeOf<SdTreeRef['reveal']>().toEqualTypeOf<(id: string) => Promise<boolean>>();
  if (option.tree?.loadType === 'lazy')
    expect(await option.tree.onSearch?.('a', new AbortController().signal)).toEqual([{ path: [known] }]);
});
