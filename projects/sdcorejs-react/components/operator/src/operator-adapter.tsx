import { createElement, useEffect, useRef } from 'react';
import { OPERATORS } from '@sdcorejs/utils/constants';
import type { Operator } from '@sdcorejs/utils/models';
import { isI18nKey, type SdI18n } from '../../../i18n/index.js';
import type { SdOperatorSize } from './operator.component.js';

const sizes = { xs: [14, 2.5], sm: [16, 2.25], md: [18, 2.1] } as const;
const families: Record<Operator, string> = {
  EQUAL: 'compare',
  NOT_EQUAL: 'compare',
  GREATER_THAN: 'compare',
  LESS_THAN: 'compare',
  GREATER_OR_EQUAL: 'compare',
  LESS_OR_EQUAL: 'compare',
  CONTAIN: 'text',
  NOT_CONTAIN: 'text',
  START_WITH: 'text',
  NOT_START_WITH: 'text',
  END_WITH: 'text',
  NOT_END_WITH: 'text',
  IN: 'list',
  NOT_IN: 'list',
  BETWEEN: 'range',
  NULL: 'empty',
  NOT_NULL: 'empty',
};

// The pinned constants contain self-closing shapes. Allow geometry and two paint
// values only. Never inject caller markup or create a DOM dependency for SSR.
function shapes(value: string) {
  return Array.from(
    value.matchAll(/<(rect|line|polyline|path|circle) ([^<>]+?)\s*\/>/g),
    ([, tag, attributes], key) => {
      const props: Record<string, string> = {};
      for (const [, name, attr] of attributes!.matchAll(
        /\b(x1|x2|y1|y2|x|y|rx|width|height|cx|cy|r|points|d|fill|stroke)="([^"]+)"/g,
      )) {
        if (
          name &&
          attr &&
          (name === 'fill' || name === 'stroke'
            ? /^(currentColor|none)$/.test(attr)
            : /^[\d., +A-Za-z-]+$/.test(attr))
        )
          props[name] = attr;
      }
      return createElement(tag!, { ...props, key });
    },
  );
}
const definitions = new Map(OPERATORS.map((item) => [item.value, { ...item, shapes: shapes(item.icon) }]));
export function resolveOperator(value: Operator | undefined, t: SdI18n['t'], size: SdOperatorSize = 'md') {
  const item = value === undefined ? undefined : definitions.get(value);
  const [width, stroke] = sizes[size];
  return {
    label: item && isI18nKey(item.display) ? t(item.display) : '',
    icon: (
      <svg
        viewBox="0 0 24 24"
        width={width}
        height={width}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {item?.shapes ?? <path d="M4 5h16l-6.5 7.5V19l-3 2v-8.5z" />}
      </svg>
    ),
  };
}
export function resolveOptions(values: readonly Operator[], t: SdI18n['t']) {
  const known = values.filter((value) => definitions.has(value));
  return known.map((value, i) => ({
    value,
    ...resolveOperator(value, t),
    separated: known.length > 4 && i > 0 && families[value] !== families[known[i - 1]!],
  }));
}
export function noData(value: Operator | undefined) {
  return value === 'NULL' || value === 'NOT_NULL';
}

/** A single allowed operator is implicit. Notify the owner once even on StrictMode effect replay. */
export function useFieldOperator({
  operators,
  operator,
  onOperatorChange,
}: {
  operators?: readonly Operator[];
  operator?: Operator;
  onOperatorChange?: (operator: Operator | undefined) => void;
}) {
  const single = operators?.length === 1 ? operators[0] : undefined;
  const lastSync = useRef<Operator>(undefined);
  useEffect(() => {
    if (!single || single === operator || !onOperatorChange) {
      lastSync.current = undefined;
      return;
    }
    if (lastSync.current === single) return;
    lastSync.current = single;
    onOperatorChange(single);
  }, [single, operator, onOperatorChange]);
  return { chip: (operators?.length ?? 0) > 1, locked: !!operators?.length && noData(single ?? operator) };
}
