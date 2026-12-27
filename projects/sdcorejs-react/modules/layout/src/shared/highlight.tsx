// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/sidebar-v4/menu-tree), MIT.

// The characters that StringUtilities.changeAliasLowerCase turns into a space.
const PUNCTUATION = /[!@%^*()+=<>?/,.:;'"&#[\]~$_`\-{}|\\]/;
const fold = (character: string) =>
  PUNCTUATION.test(character)
    ? ' '
    : character
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\u0111/g, 'd');

/** Text without accents, and for each of its characters the place in the original. */
function foldText(text: string) {
  let folded = '';
  const sources: number[] = [];
  for (let index = 0; index < text.length; index++)
    for (const character of fold(text[index]!)) {
      const space = /\s/.test(character);
      if (space && (!folded || folded.endsWith(' '))) continue;
      folded += space ? ' ' : character;
      sources.push(index);
    }
  return { folded, sources };
}
/** Text before, inside and after the first match. */
export function splitMatch(text: string, query: string): readonly [string, string, string] {
  const needle = foldText(query).folded.trim();
  const { folded, sources } = foldText(text);
  const at = needle ? folded.indexOf(needle) : -1;
  if (at < 0) return [text, '', ''];
  const start = sources[at]!;
  let end = sources[at + needle.length - 1]! + 1;
  // An accent that is a character of its own belongs to the letter before it.
  while (end < text.length && !fold(text[end]!)) end++;
  return [text.slice(0, start), text.slice(start, end), text.slice(end)];
}

/** Mark what the search found in a name. */
export function Highlight({ text, query = '' }: { text: string; query?: string }) {
  const [before, match, after] = splitMatch(text, query);
  if (!match) return text;
  return (
    <>
      {before}
      <span className="sd-layout-match">{match}</span>
      {after}
    </>
  );
}
