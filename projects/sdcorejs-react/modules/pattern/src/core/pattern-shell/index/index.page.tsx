// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/pattern-shell/index), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { SdSection } from '../../../../../../components/section/index.js';
import { SdHref } from '../../../../../../directives/index.js';
import { SdPage } from '../../../../../layout/index.js';
import { usePatternRouter } from '../../routing/pattern-router.js';
import { PATTERN_CATALOG } from '../catalog/pattern-catalog.js';
import { usePatternShell } from '../shell/pattern-shell-context.js';

/** The first page: the sample screens by entity, the layout each one uses and its docs. */
export default function IndexPage() {
  const { openSource } = usePatternShell();
  const { href } = usePatternRouter();
  return (
    <SdPage
      title="Pattern"
      description="Màn mẫu theo entity, chạy trên Core thật với mock API. Thanh dưới cùng đổi vai trò, độ trễ và lỗi giả lập."
      width="wide"
      headerRight={
        <SdButton
          type="outline"
          prefixIcon="description"
          title="README"
          autoId="pattern-readme"
          onClick={() => openSource('README.md')}
        />
      }
    >
      <div className="sd-pattern-stack">
        {PATTERN_CATALOG.map((group) => (
          <SdSection
            key={group.key}
            title={group.title}
            headerRight={
              <div className="sd-pattern-index__docs">
                {group.docs.map((doc) => (
                  <button
                    key={doc}
                    type="button"
                    className="sd-pattern-index__doc"
                    onClick={() => openSource(`docs/${doc}.md`)}
                  >
                    {doc}.md
                  </button>
                ))}
              </div>
            }
          >
            <div className="sd-pattern-index__summary">{group.summary}</div>
            <div className="sd-pattern-index__scroll">
              <table className="sd-pattern-index__routes" data-pattern-group={group.key}>
                <thead>
                  <tr>
                    <th scope="col">Route</th>
                    <th scope="col">Layout</th>
                    <th scope="col">Thể hiện</th>
                  </tr>
                </thead>
                <tbody>
                  {group.routes.map((route) => (
                    <tr key={route.path}>
                      <td>
                        <SdHref url={href(route.segments, route.query)}>{`/pattern/${route.path}`}</SdHref>
                      </td>
                      <td className="sd-pattern-index__layout">{route.layout}</td>
                      <td>{route.shows}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SdSection>
        ))}
      </div>
    </SdPage>
  );
}
