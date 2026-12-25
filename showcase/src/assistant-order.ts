// The order beside the chat: two fields, and which of them hold a draft from the assistant.
import { useCallback, useRef, useState } from 'react';
import type { SdAiChange } from '@sdcorejs/react/components/ai-chat';

export type OrderKey = 'due' | 'note';
const start: Record<OrderKey, string> = { due: 'Thứ Tư', note: '' };
const isKey = (key: string): key is OrderKey => key in start;

export function useForm() {
  const [values, setValues] = useState(start);
  const [drafts, setDrafts] = useState<readonly OrderKey[]>([]);
  // The chat asks for the value of a field while it shows its answer.
  const latest = useRef(start);
  const put = useCallback((change: Partial<Record<OrderKey, string>>) => {
    latest.current = { ...latest.current, ...change };
    setValues(latest.current);
  }, []);
  const read = useCallback((key: string) => (isKey(key) ? latest.current[key] : undefined), []);
  const save = useCallback(() => {
    setDrafts([]);
    return true;
  }, []);
  const keysOf = (changes: readonly SdAiChange[]) => changes.map(({ key }) => key).filter(isKey);
  return {
    values,
    drafts,
    read,
    save,
    write: (key: OrderKey, value: string) => {
      put({ [key]: value });
      setDrafts((known) => known.filter((other) => other !== key));
    },
    take: (changes: readonly SdAiChange[]) => {
      put(Object.fromEntries(changes.filter(({ key }) => isKey(key)).map(({ key, to }) => [key, to])));
      setDrafts((known) => [...new Set([...known, ...keysOf(changes)])]);
    },
    giveBack: (changes: readonly SdAiChange[]) => {
      put(Object.fromEntries(changes.filter(({ key }) => isKey(key)).map(({ key, from }) => [key, from])));
      const gone = keysOf(changes);
      setDrafts((known) => known.filter((key) => !gone.includes(key)));
    },
  };
}
