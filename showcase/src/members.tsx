import type { Member } from './metadata';

/** A comment from the source, where names stand between backticks. */
export function Comment({ text }: { text: string }) {
  if (!text) return null;
  return <p>{text.split('`').map((part, index) => (index % 2 ? <code key={index}>{part}</code> : part))}</p>;
}

export function MemberTable({ items }: { items: readonly Member[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Tên</th>
          <th>Kiểu dữ liệu</th>
        </tr>
      </thead>
      <tbody>
        {items.map((m) => (
          <tr key={m.name}>
            <td>
              <code>{m.name}</code>
              {m.required && <span className="required">bắt buộc</span>}
            </td>
            <td>
              <code>{m.type}</code>
              {m.only && (
                <p>
                  Chỉ có khi <code>{m.only}</code>.
                </p>
              )}
              <Comment text={m.description} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
