import { createContext, useCallback, useState, type KeyboardEvent } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import type { SdCardGroupProps, SdCardConfiguration, SdCardLayout } from './card.model.js';
import { ariaName } from '../../../core/aria-name.js';

export const SD_CARD_CONFIGURATION = createContext<SdCardConfiguration>({});
export const SD_CARD_LAYOUT = createContext<SdCardLayout>({ compact: false });

interface Member {
  id: string;
  option: boolean;
  enabled: boolean;
  selected: boolean;
  value: unknown;
}
interface Group {
  color: Color;
  multiple: boolean;
  disabled: boolean;
  isSelected: (value: unknown) => boolean;
  toggle: (value: unknown) => void;
  register: (element: HTMLElement, member: Member) => () => void;
  radio: boolean;
  tabStop: string | undefined;
}
export const GroupContext = createContext<Group | null>(null);

/** A group accepts a controlled model. With no model prop, selection is local. */
export function SdCardGroup<T = unknown>({
  model,
  multiple = false,
  color,
  disabled = false,
  compareWith = Object.is,
  autoId,
  children,
  onModelChange,
  onSdChange,
  ...names
}: SdCardGroupProps<T>) {
  const [local, setLocal] = useState<T | T[] | null>(null);
  const current = model === undefined ? local : model;
  const [members, setMembers] = useState(() => new Map<HTMLElement, Member>());
  const register = useCallback((element: HTMLElement, member: Member) => {
    setMembers((old) => new Map(old).set(element, member));
    return () =>
      setMembers((old) => {
        const copy = new Map(old);
        copy.delete(element);
        return copy;
      });
  }, []);
  const ordered = Array.from(members.entries()).sort(([a], [b]) =>
    a.compareDocumentPosition(b) & 4 ? -1 : 1,
  );
  const radio = !multiple && ordered.length > 0 && ordered.every(([, m]) => m.option);
  const enabledRadios = radio ? ordered.filter(([, m]) => m.enabled) : [];
  const tabStop = (enabledRadios.find(([, m]) => m.selected) ?? enabledRadios[0])?.[1].id;
  function isSelected(value: unknown) {
    if (value === undefined) return false;
    return multiple
      ? Array.isArray(current) && current.some((item) => compareWith(item, value as T))
      : current !== null && !Array.isArray(current) && compareWith(current, value as T);
  }
  function toggle(value: unknown) {
    if (disabled || value === undefined) return;
    const selected = isSelected(value);
    const list = Array.isArray(current) ? current : [];
    const next = multiple
      ? selected
        ? list.filter((item) => !compareWith(item, value as T))
        : [...list, value as T]
      : selected
        ? null
        : (value as T);
    if (Object.is(current, next)) return;
    if (model === undefined) setLocal(() => next);
    onModelChange?.(next);
    onSdChange?.(next);
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (disabled || !radio) return;
    const step = ['ArrowRight', 'ArrowDown'].includes(e.key)
      ? 1
      : ['ArrowLeft', 'ArrowUp'].includes(e.key)
        ? -1
        : 0;
    if (!step) return;
    const enabled = ordered.filter(([el, m]) => m.enabled || el === e.target);
    const i = enabled.findIndex(([el]) => el === e.target);
    if (i < 0) return;
    e.preventDefault();
    const target = enabled[(i + step + enabled.length) % enabled.length];
    if (target && enabled.length > 1) {
      target[0].focus();
      if (!target[1].selected) toggle(target[1].value);
    }
  }
  return (
    <GroupContext.Provider
      value={{ multiple, color: color ?? 'primary', disabled, isSelected, toggle, register, radio, tabStop }}
    >
      <div
        className="sd-card-group"
        role={radio ? 'radiogroup' : 'group'}
        aria-label={ariaName(names)}
        aria-disabled={disabled}
        data-disabled={disabled}
        data-autoid={autoId ? 'components-card-group-' + autoId : undefined}
        onKeyDown={onKeyDown}
      >
        {children}
      </div>
    </GroupContext.Provider>
  );
}
