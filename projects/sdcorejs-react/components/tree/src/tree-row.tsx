// Adapted from SDCoreJS Angular v19 at 085d4788d (components/tree/src/tree.component.html), MIT.
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { Checkbox, Radio } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { SdButton, SdButtonItem } from '../../button/index.js';
import { glyph } from '../../icon/src/glyph.js';
import {
  GlyphChevronDown,
  GlyphChevronRight,
  GlyphEllipsisVertical,
  GlyphLoading,
  GlyphRefreshCw,
} from '../../icon/src/lucide.js';
import type { SdTreeCommand } from './tree.types.js';
import type { TreeConnector, TreeLine } from './tree-data.js';

/** Controls of a row keep their own press. So does a button or a link in the template of the application. */
const controls =
  '.sd-tree__toggle,.sd-tree__check,.sd-tree__commands,button,a,input,select,textarea,[role="button"],[role="link"]';
/** The tab key stops once in the tree, so these get the focus from the mouse only. */
const passive = '.sd-tree__toggle,.sd-tree__check';

export interface TreeRowProps<T> {
  line: TreeLine<T>;
  /** The reading of the children failed. */
  failed: boolean;
  /** The row that takes the tab key. */
  current: boolean;
  /** The open item of a tree with `navigation`. */
  active: boolean;
  navigation: boolean;
  /** Absent when the tree does not select. */
  choice?: {
    single: boolean;
    checked: boolean;
    partial: boolean;
    disabled: boolean;
  };
  /** On the path to a match, not a match itself. */
  muted: boolean;
  connectors?: { connectors: TreeConnector[]; children: boolean };
  count?: string;
  commands: readonly SdTreeCommand<T>[];
  /** The content of the label. */
  children: ReactNode;
  custom: boolean;
  /** Prefix of the tree. */
  autoId?: string;
  onToggle: () => void;
  onSelect: () => void;
  onActivate: () => void;
  onFocus: () => void;
  /** Keys that move the focus or open and close. True when the tree used the key. */
  onMove: (key: string) => boolean;
}

export function TreeRow<T>(props: TreeRowProps<T>) {
  const { line, failed, active, navigation, choice, connectors, count, commands, custom, autoId } = props;
  const { node, branch, open } = line;
  const { t } = useSdI18n();
  const key = (part: string) =>
    autoId ? `${autoId}-${part}-${node.id.replace(/[^a-zA-Z0-9_-]/g, '-')}` : undefined;
  const checked = !!choice?.checked;
  const highlighted = navigation ? active : checked;
  const item = node.treeItem;
  const icon = item.icon || (branch ? (open ? 'folder_open' : 'folder') : null);
  const Choice = choice?.single ? Radio : Checkbox;

  function press(event: MouseEvent<HTMLElement>) {
    const row = event.currentTarget;
    const control = event.target instanceof Element ? event.target.closest(controls) : null;
    if (control && row.contains(control)) return;
    if (navigation) props.onActivate();
    else if (choice) props.onSelect();
  }
  function keyDown(event: KeyboardEvent<HTMLElement>) {
    const row = event.currentTarget;
    const own = event.target === row;
    if (!own && !(event.target instanceof Element && event.target.closest(passive))) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      const trigger = row.querySelector<HTMLButtonElement>('.sd-tree__commands button');
      if (!trigger || trigger.disabled) return;
      event.preventDefault();
      row.dataset.menu = '';
      if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (!own) return;
      if (navigation && event.key === 'Enter') props.onActivate();
      else if (choice) props.onSelect();
      else return;
      event.preventDefault();
    } else if (props.onMove(event.key)) event.preventDefault();
  }
  return (
    <div
      className="sd-tree__row"
      role="treeitem"
      tabIndex={props.current ? 0 : -1}
      style={{ '--sd-tree-level': node.level } as CSSProperties}
      aria-level={node.level + 1}
      aria-label={custom && !count ? undefined : count ? `${node.label}, ${count}` : node.label}
      aria-expanded={branch ? open : undefined}
      aria-selected={navigation ? active : choice ? checked : undefined}
      aria-checked={choice ? (choice.partial ? 'mixed' : checked) : undefined}
      aria-disabled={(choice?.disabled && !navigation) || undefined}
      aria-busy={node.isLoading || undefined}
      data-active={active || undefined}
      data-selected={(highlighted && !active) || undefined}
      data-branch={branch || undefined}
      data-muted={props.muted || undefined}
      data-press={navigation || (choice && !choice.disabled) || undefined}
      data-tree-node={node.id}
      data-autoid={key('row')}
      onClick={press}
      onKeyDown={keyDown}
      onFocus={(event) => {
        if (event.target === event.currentTarget) props.onFocus();
      }}
    >
      {connectors && (
        <span className="sd-tree__lines" aria-hidden="true">
          {connectors.connectors.map(({ level, branch: own, last }) => (
            <span
              key={level}
              className="sd-tree__line"
              data-branch={own || undefined}
              data-last={last || undefined}
              style={{ '--sd-tree-line-level': level } as CSSProperties}
            />
          ))}
          {connectors.children && (
            <span
              className="sd-tree__line"
              data-children=""
              style={{ '--sd-tree-line-level': node.level } as CSSProperties}
            />
          )}
        </span>
      )}
      {branch ? (
        <button
          type="button"
          tabIndex={-1}
          className="sd-tree__toggle"
          disabled={node.isLoading}
          aria-label={t(
            failed
              ? 'core.component.tree.retry-item'
              : open
                ? 'core.component.tree.collapse'
                : 'core.component.tree.expand',
          )}
          data-autoid={key('toggle')}
          onClick={props.onToggle}
        >
          {node.isLoading ? (
            <GlyphLoading aria-hidden="true" />
          ) : failed ? (
            <GlyphRefreshCw aria-hidden="true" />
          ) : open ? (
            <GlyphChevronDown aria-hidden="true" />
          ) : (
            <GlyphChevronRight aria-hidden="true" />
          )}
        </button>
      ) : (
        <span className="sd-tree__toggle" aria-hidden="true" />
      )}
      {choice && (
        <Choice
          className="sd-tree__check"
          tabIndex={-1}
          aria-label={node.label}
          checked={checked}
          disabled={choice.disabled}
          {...(choice.single ? {} : { indeterminate: choice.partial })}
          data-autoid={key('checkbox')}
          onChange={props.onSelect}
        />
      )}
      {icon && (
        <span className="sd-tree__icon" aria-hidden="true" data-autoid={key('icon')}>
          {glyph(icon)}
        </span>
      )}
      <div className="sd-tree__content" data-custom={custom || undefined} data-autoid={key('label')}>
        {custom ? props.children : <span className="sd-tree__label">{props.children}</span>}
      </div>
      {count && (
        <>
          {/* The space keeps the label and the number two words. */}{' '}
          <span className="sd-tree__count">{count}</span>
        </>
      )}
      {commands.length > 0 && (
        <span
          className="sd-tree__commands"
          data-autoid={key('command')}
          onFocus={(event) => {
            // A menu that was opened from the row gives the focus back to the row.
            const row = event.currentTarget.closest<HTMLElement>('.sd-tree__row');
            if (!row || row.dataset.menu === undefined || event.target.closest('[role="menu"]')) return;
            delete row.dataset.menu;
            row.focus();
          }}
        >
          <SdButton
            type="text"
            size="sm"
            prefixIcon={<GlyphEllipsisVertical />}
            tooltip={t('core.component.tree.open-menu', { label: node.label })}
          >
            {commands.map((command) => {
              const { data } = node;
              return (
                <SdButtonItem
                  key={command.key}
                  prefixIcon={typeof command.icon === 'function' ? command.icon(data) : command.icon}
                  fontSet={command.fontSet}
                  color={command.color}
                  disabled={
                    typeof command.disabled === 'function' ? command.disabled(data) : command.disabled
                  }
                  autoId={
                    key('command') && `${key('command')}-${command.key.replace(/[^a-zA-Z0-9_-]/g, '-')}`
                  }
                  onClick={() => command.click(data)}
                >
                  {typeof command.title === 'function' ? command.title(data) : command.title}
                </SdButtonItem>
              );
            })}
          </SdButton>
        </span>
      )}
    </div>
  );
}
