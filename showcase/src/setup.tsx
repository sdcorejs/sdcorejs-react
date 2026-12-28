import { Fragment } from 'react';
import meta from 'virtual:sd-api';
import { exampleSources, extras, guideAt, guides, install, needServices, sourceOf } from './library';
import { Snippet } from './snippet';

/** Under the title of a page: its guides, and the provider it cannot do without. */
export function Setup({ page }: { page: string }) {
  const found = guides[page];
  const services = needServices[page];
  const source = exampleSources[page];
  if (source)
    return (
      <div className="setup">
        <p>
          <a href={sourceOf(source, '')}>Xem mã của ví dụ trên GitHub</a>. Cách kiểm tra và lưu:{' '}
          <a href="#forms">Biểu mẫu</a>.
        </p>
      </div>
    );
  if (!found) return null;
  return (
    <div className="setup">
      <p>
        Hướng dẫn đầy đủ (tiếng Anh):{' '}
        {found.map((path, index) => (
          <Fragment key={path}>
            {index > 0 && ', '}
            <a href={guideAt(path)}>{path.endsWith('README.md') ? path : path.split('/').pop()}</a>
          </Fragment>
        ))}
      </p>
      {services && (
        <p>
          {services} <code>SdServicesProvider</code> ở gốc ứng dụng, bên trong <code>SdCoreProvider</code>.
          Xem <a href="#start">ví dụ đầu tiên</a>.
        </p>
      )}
    </div>
  );
}

/** The optional packages of a component. */
export function Extras({ name }: { name: string }) {
  const found = extras.filter(({ users }) => users[name]);
  if (!found.length) return null;
  return (
    <>
      <h2>Cài thêm</h2>
      {found.map(({ packages, users }) => (
        <Fragment key={packages[0]}>
          <p>{users[name]!.needs}</p>
          <Snippet code={install(packages, meta.packages)} />
        </Fragment>
      ))}
    </>
  );
}

export function ExtrasTable() {
  return (
    <table className="extras">
      <thead>
        <tr>
          <th>Khi dùng</th>
          <th>Cài thêm</th>
        </tr>
      </thead>
      <tbody>
        {extras.map(({ packages, users }) => (
          <tr key={packages[0]}>
            <td>
              {Object.entries(users).map(([name, { page }], index) => (
                <Fragment key={name}>
                  {index > 0 && ', '}
                  <a href={'#' + page}>{name}</a>
                </Fragment>
              ))}
            </td>
            <td>
              <code>{install(packages, meta.packages)}</code>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
