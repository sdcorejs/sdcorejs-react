import { useEffect, useState } from 'react';
import { plain } from './search';

interface Entry {
  id: string;
  text: string;
  level: number;
}
const slug = (text: string) =>
  plain(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** The titles of a page. A preview can have titles of its own, which do not count. */
function titles(root: HTMLElement, page: string) {
  const used = new Set<string>();
  return [...root.querySelectorAll<HTMLElement>('h2, h3')]
    .filter((title) => !title.closest('.playground, .example'))
    .map((title): Entry => {
      const text = title.textContent?.trim() ?? '';
      const name = slug(text) || 'muc';
      let id = name;
      for (let count = 2; used.has(id); count++) id = `${name}-${count}`;
      used.add(id);
      title.id = `${page}/${id}`;
      return { id: title.id, text, level: title.tagName === 'H2' ? 2 : 3 };
    });
}

/** Gives every title of the page an address, `#select/api`, and lists them. The samples and the types load later. */
export function Contents({ page, section }: { page: string; section: string }) {
  const [entries, setEntries] = useState<readonly Entry[]>([]);
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.docs');
    if (!root) return;
    let asked = section ? `${page}/${section}` : '';
    const read = () => {
      const next = titles(root, page);
      setEntries((last) => (JSON.stringify(last) === JSON.stringify(next) ? last : next));
      const target = asked && document.getElementById(asked);
      if (!target) return;
      asked = '';
      target.scrollIntoView();
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [page, section]);
  if (entries.length < 3) return null;
  return (
    <details className="contents">
      <summary>Trên trang này</summary>
      <ul>
        {entries.map(({ id, text, level }) => (
          <li key={id} data-level={level}>
            <a href={'#' + id}>{text}</a>
          </li>
        ))}
      </ul>
    </details>
  );
}
