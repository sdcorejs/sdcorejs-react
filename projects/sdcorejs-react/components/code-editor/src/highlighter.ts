import type { Grammar, Token, TokenStream } from 'prismjs';

type Prism = typeof import('prismjs');
type Holder = { Prism?: unknown };

/** One piece of colored code. Without `type` it is plain text. */
export interface Piece {
  type?: string;
  content: string | Piece[];
}

let library: Prism | undefined;
let loading: Promise<Prism> | undefined;

async function read(): Promise<Prism> {
  const page = globalThis as Holder;
  const before = page.Prism;
  let ours: unknown;
  const set = (value: unknown) => {
    page.Prism = ours = value;
  };
  // Without this, Prism colors every `code` element of the page by itself.
  set({ manual: true });
  try {
    const module = await import('prismjs');
    const prism = module.default ?? module;
    // The languages add themselves to the global name.
    set(prism);
    // @ts-expect-error -- the languages come without types
    await import('prismjs/components/prism-typescript.js');
    // @ts-expect-error -- the languages come without types
    await import('prismjs/components/prism-json.js');
    // @ts-expect-error -- the languages come without types
    await import('prismjs/components/prism-scss.js');
    return (library = prism);
  } finally {
    // Leave a Prism alone that the page loaded in the meantime.
    if (page.Prism === ours) {
      if (before === undefined) delete page.Prism;
      else page.Prism = before;
    }
  }
}

/** Loads Prism once. Fails when the application did not install it. */
export function loadPrism(): Promise<Prism> {
  loading ??= read().catch((cause: unknown) => {
    loading = undefined;
    throw new Error(
      'SdCodeEditor needs the package prismjs for its colors. See https://github.com/sdcorejs/sdcorejs-react/blob/main/projects/sdcorejs-react/components/code-editor/sd-code-editor.md',
      { cause },
    );
  });
  return loading;
}
export const loadedPrism = () => library;

const typeOf = ({ type, alias }: Token) => ['token', type].concat(alias ?? []).join(' ');
function pieces(stream: TokenStream): Piece[] {
  if (typeof stream === 'string') return [{ content: stream }];
  if (Array.isArray(stream)) return stream.flatMap(pieces);
  const { content } = stream;
  return [{ type: typeOf(stream), content: typeof content === 'string' ? content : pieces(content) }];
}
/** The code in colored pieces. As one piece while Prism is not there. */
export function highlight(prism: Prism | undefined, code: string, language: string): Piece[] {
  const grammar: Grammar | undefined = prism?.languages[language === 'html' ? 'markup' : language];
  return prism && grammar ? pieces(prism.tokenize(code, grammar)) : [{ content: code }];
}
