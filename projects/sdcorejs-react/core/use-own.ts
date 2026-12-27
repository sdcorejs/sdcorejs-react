import { useState } from 'react';

/** A value of the parent, or an own one as long as the parent gives none. */
export function useOwn<V>(given: V | undefined, start: V) {
  const [own, setOwn] = useState(start);
  return [given === undefined ? own : given, setOwn] as const;
}
