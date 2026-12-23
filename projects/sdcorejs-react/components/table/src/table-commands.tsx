// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/components/desktop-command), MIT.
import { useReducer, useState, type ReactNode } from 'react';
import { Button } from 'antd';
import { GlyphEllipsisVertical } from '../../icon/src/lucide.js';
import { SdButton, SdButtonItem } from '../../button/index.js';
import { SafeHtml } from './table-cell-content.js';
import type { TableRow } from './table-data.js';
import type { SdTableCommand, SdTableCommandNormal, SdTableOption } from './table.types.js';

export type CommandHidden<T> = (command: SdTableCommand<T>, row: TableRow<T>) => boolean;

/** Remembers the answers of asynchronous `hidden` functions, one per row that was read. */
function createAnswers<T>(changed: () => void): CommandHidden<T> {
  const rows = new WeakMap<TableRow<T>, Map<SdTableCommand<T>, { hidden: boolean }>>();
  return (command, row) => {
    const known = rows.get(row)?.get(command);
    if (known) return known.hidden;
    const value = typeof command.hidden === 'function' ? command.hidden(row.item) : command.hidden;
    if (!value || typeof value !== 'object') return !!value;
    const answer = { hidden: true };
    const own = rows.get(row) ?? new Map<SdTableCommand<T>, { hidden: boolean }>();
    rows.set(row, own.set(command, answer));
    void value.then(
      (hidden) => {
        answer.hidden = !!hidden;
        if (!hidden) changed();
      },
      // The application could not tell, so the command stays away.
      () => undefined,
    );
    return true;
  };
}
export function useCommandHidden<T>(): CommandHidden<T> {
  const [, changed] = useReducer((count: number) => count + 1, 0);
  const [hidden] = useState(() => createAnswers<T>(changed));
  return hidden;
}

export const tableCommands = <T,>(option: SdTableOption<T>): SdTableCommand<T>[] =>
  option.command?.commands ?? option.commands ?? [];

export interface ShownCommand<T> {
  id: string;
  title: string;
  icon: ReactNode;
  disabled: boolean;
  command: SdTableCommand<T>;
  children?: (Omit<ShownCommand<T>, 'command' | 'children'> & { command: SdTableCommandNormal<T> })[];
}
/** The commands of one row. A group without commands is gone. */
export function shownCommands<T>(
  commands: readonly SdTableCommand<T>[],
  row: TableRow<T>,
  hidden: CommandHidden<T>,
): ShownCommand<T>[] {
  const { item } = row;
  const describe = <C extends SdTableCommand<T>>(command: C, index: number) => ({
    id: String(index),
    title: typeof command.title === 'function' ? command.title(item) : command.title,
    icon: typeof command.icon === 'function' ? command.icon(item) : command.icon,
    disabled: !!(typeof command.disabled === 'function' ? command.disabled(item) : command.disabled),
    command,
  });
  return commands.flatMap((command, index): ShownCommand<T>[] => {
    if (hidden(command, row)) return [];
    if (!('children' in command)) return [describe(command, index)];
    const children = command.children.flatMap((child, position) =>
      hidden(child, row) ? [] : [{ ...describe(child, position), id: index + '-' + position }],
    );
    return children.length ? [{ ...describe(command, index), children }] : [];
  });
}

/** A command in a menu. The button finds its actions by element type, so this is not a component. */
export function commandItem<T>(
  {
    id,
    command,
    title,
    icon,
    disabled,
  }: Omit<ShownCommand<T>, 'command'> & { command: SdTableCommandNormal<T> },
  item: T,
  autoId?: string,
) {
  const html = command.htmlTemplate?.(item);
  return (
    <SdButtonItem
      key={id}
      prefixIcon={html ? undefined : icon}
      fontSet={command.fontSet}
      color={command.color}
      disabled={disabled}
      autoId={autoId}
      onClick={() => command.click(item)}
    >
      {html ? <SafeHtml html={html} /> : title}
    </SdButtonItem>
  );
}

/** The command cell: icons and menus, or text links for commands without an icon. */
export function RowCommands<T>({
  commands,
  row,
  autoId,
}: {
  commands: readonly ShownCommand<T>[];
  row: TableRow<T>;
  /** Prefix for the commands of this row. */
  autoId?: string;
}) {
  const key = (id: string) => (autoId ? autoId + '-' + id : undefined);
  return (
    <span className="sd-table__commands" data-icons={commands.every(isIcon) || undefined}>
      {commands.map((shown) => {
        const { id, title, icon, disabled, command, children } = shown;
        if (children)
          return (
            <SdButton
              key={id}
              type="text"
              size="sm"
              tooltip={title}
              prefixIcon={icon ?? <GlyphEllipsisVertical />}
              fontSet={command.fontSet}
              disabled={disabled}
              autoId={key(id)}
            >
              {children.map((child) => commandItem(child, row.item, key(child.id)))}
            </SdButton>
          );
        const { color, fontSet, click } = command as SdTableCommandNormal<T>;
        if (icon || color)
          return (
            <SdButton
              key={id}
              type="text"
              size="sm"
              color={color}
              title={icon ? undefined : title}
              tooltip={icon ? title : undefined}
              prefixIcon={icon}
              fontSet={fontSet}
              disabled={disabled}
              autoId={key(id)}
              onClick={() => click(row.item)}
            />
          );
        return (
          <Button
            key={id}
            type="link"
            className="sd-table__link"
            disabled={disabled}
            data-autoid={key(id)}
            onClick={() => click(row.item)}
          >
            {title}
          </Button>
        );
      })}
    </span>
  );
}
const isIcon = <T,>({ icon, children }: ShownCommand<T>) => !!icon || !!children;
/** Commands with an icon take little room, so their column can stay in view. */
export const hasIconCommands = <T,>(commands: readonly SdTableCommand<T>[]) =>
  commands.length > 0 && commands.every((command) => !!command.icon || 'children' in command);
