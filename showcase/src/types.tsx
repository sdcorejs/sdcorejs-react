import { Fragment, useState } from 'react';
import types from 'virtual:sd-types';
import { guideAt, guides } from './library';
import { Comment, MemberTable } from './members';

/** The page of a folder, or its guide when it has no page of its own. */
function pageOf(folder: string) {
  const inside = (guide: string) => guide.startsWith(folder + '/');
  const page = Object.keys(guides).find((name) => inside(guides[name]![0]!));
  const guide = Object.values(guides).flat().find(inside);
  return page ? '#' + page : guide && guideAt(guide);
}

/** The types behind the properties, events and methods of a component. They fill a chunk of their own. */
export default function Types({ names, path }: { names: readonly string[]; path: string }) {
  const used = new Set(
    names.flatMap((name) => ['Props', 'Ref', 'Handle'].flatMap((end) => types.uses[name + end] ?? [])),
  );
  const here: string[] = [];
  const elsewhere: { name: string; href: string }[] = [];
  for (const name of used) {
    const folder = types.kinds[name]!.path;
    const href = folder && folder !== path ? pageOf(folder) : undefined;
    if (href) elsewhere.push({ name, href });
    else here.push(name);
  }
  const objects = here.filter((name) => types.kinds[name]!.members);
  const others = here.filter((name) => !types.kinds[name]!.members);
  const [first = ''] = objects;
  const [opened, setOpened] = useState<readonly string[]>(first.endsWith('Option') ? [first] : []);
  const all = objects.every((name) => opened.includes(name));
  if (!used.size) return null;
  return (
    <section className="members kinds" aria-label="Kiểu liên quan">
      <div className="kinds-title">
        <h3>Kiểu liên quan</h3>
        {objects.length > 1 && (
          <button type="button" onClick={() => setOpened(all ? [] : objects)}>
            {all ? 'Đóng tất cả' : 'Mở tất cả'}
          </button>
        )}
      </div>
      {objects.map((name) => {
        const { title, description, members = [] } = types.kinds[name]!;
        return (
          <details
            key={name}
            open={opened.includes(name)}
            onToggle={({ currentTarget: { open } }) =>
              setOpened((before) =>
                before.includes(name) === open
                  ? before
                  : open
                    ? [...before, name]
                    : before.filter((other) => other !== name),
              )
            }
          >
            <summary>
              <code>{title}</code>
              <span>{members.length} trường</span>
            </summary>
            {/* Some components have dozens of types. Closed ones would double the size of the page. */}
            {opened.includes(name) && (
              <>
                <Comment text={description} />
                <MemberTable items={members} />
              </>
            )}
          </details>
        );
      })}
      {others.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Tên</th>
              <th>Định nghĩa</th>
            </tr>
          </thead>
          <tbody>
            {others.map((name) => {
              const { title, description, text } = types.kinds[name]!;
              return (
                <tr key={name}>
                  <td>
                    <code>{title}</code>
                  </td>
                  <td>
                    <code>{text}</code>
                    <Comment text={description} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {elsewhere.length > 0 && (
        <p>
          Kiểu của phần khác:{' '}
          {elsewhere.map(({ name, href }, index) => (
            <Fragment key={name}>
              {index > 0 && ', '}
              <a href={href}>{name}</a>
            </Fragment>
          ))}
          .
        </p>
      )}
    </section>
  );
}
