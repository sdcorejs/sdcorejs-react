import { useMemo, useState } from 'react';
import {
  SdButton,
  SdHref,
  SdNavigationProvider,
  SdPage,
  SdPageDetail,
  SdPageList,
  SdSection,
  SdServicesProvider,
  SdTable,
  SdView,
  type SdPageWidth,
  type SdTableOption,
} from '@sdcorejs/react';
import { Choice, Playground, Reference, Toggle } from './ui';

const parts = [
  ['Thông tin chung', 'Mã hợp đồng', 'HD-2026-118', 'Ngày ký', '02/11/2026'],
  ['Khách hàng', 'Tên', 'Khách sạn Sông Hàn', 'Người liên hệ', 'Lê Minh Châu'],
  ['Giá trị', 'Trước thuế', '412.000.000 đ', 'Thuế', '32.960.000 đ'],
  ['Giao hàng', 'Đợt 1', '10/12/2026', 'Đợt 2', '15/01/2027'],
  ['Bảo hành', 'Thời hạn', '24 tháng', 'Nơi bảo hành', 'Tại công trình'],
] as const;
const seconds = { 'Không có': 'none', 'Mục lục': 'toc', 'Thông tin': 'aside' } as const;

function PageSample() {
  const [width, setWidth] = useState<SdPageWidth>('full');
  const [second, setSecond] = useState<keyof typeof seconds>('Mục lục');
  const [back, setBack] = useState(true);
  const [footer, setFooter] = useState(true);
  const kind = seconds[second];
  return (
    <Playground
      wide
      code={`<SdPage
  title="Hợp đồng HD-2026-118"
  description="Khách sạn Sông Hàn"
  width="${width}"${back ? '\n  backLink="/contracts"' : ''}
  badges={[{ title: 'Đang hiệu lực', color: 'success' }]}
  headerRight={<SdButton title="Sửa" />}${kind === 'toc' ? '\n  toc' : kind === 'aside' ? '\n  aside={<ContractSummary />}' : ''}${footer ? '\n  footerRight={<SdButton type="fill" color="primary" title="Thanh lý" />}' : ''}
>
  <SdSection title="Thông tin chung">…</SdSection>
</SdPage>`}
      onReset={() => {
        setWidth('full');
        setSecond('Mục lục');
        setBack(true);
        setFooter(true);
      }}
      controls={
        <>
          <Choice
            label="Độ rộng"
            values={['full', 'wide', 'medium', 'narrow'] as const}
            value={width}
            set={setWidth}
          />
          <Choice
            label="Cột phụ"
            values={Object.keys(seconds) as (keyof typeof seconds)[]}
            value={second}
            set={setSecond}
          />
          <Toggle label="Nút quay lại" value={back} set={setBack} />
          <Toggle label="Hàng nút ở cuối" value={footer} set={setFooter} />
        </>
      }
    >
      <div className="page-frame">
        <SdPage
          title="Hợp đồng HD-2026-118"
          description="Khách sạn Sông Hàn"
          width={width}
          backLink={back ? '#page' : null}
          badges={[{ title: 'Đang hiệu lực', color: 'success' }]}
          headerRight={<SdButton title="Sửa" prefixIcon="edit" />}
          toc={kind === 'toc'}
          aside={
            kind === 'aside' && (
              <SdSection title="Phụ trách">
                <div className="section-body">
                  <SdView label="Nhân viên" display="Trần Quốc Bảo" />
                </div>
              </SdSection>
            )
          }
          footerRight={footer && <SdButton type="fill" color="primary" title="Thanh lý" />}
        >
          {parts.map(([title, first, one, next, two]) => (
            <SdSection key={title} title={title}>
              <div className="section-body">
                <div className="demo-grid">
                  <SdView label={first} display={one} />
                  <SdView label={next} display={two} />
                </div>
              </div>
            </SdSection>
          ))}
        </SdPage>
      </div>
    </Playground>
  );
}

export function PageDemo() {
  return (
    <SdServicesProvider>
      <PageSample />
      <Reference name="SdPage" path="modules/layout">
        <p>
          SdPageDetail và SdPageForm nhận cùng thuộc tính, chỉ khác độ rộng mặc định: wide cho trang chi tiết,
          medium cho biểu mẫu. Trang cần một chiều cao, SdLayout đã cho sẵn.
        </p>
        <p>
          Trước khi rời biểu mẫu chưa lưu, gọi kết quả của useSdPageFormLeave ở chỗ router hỏi, ví dụ
          useBlocker của React Router.
        </p>
      </Reference>
    </SdServicesProvider>
  );
}

const products = Array.from({ length: 48 }, (_, index) => ({
  id: 'SP-' + (201 + index),
  name: ['Bàn ăn gỗ sồi', 'Ghế Eames', 'Kệ sách 5 tầng', 'Tủ giày thông minh', 'Đèn cây phòng khách'][
    index % 5
  ]!,
  stock: (index * 7) % 40,
  price: 890_000 + (index % 9) * 1_250_000,
}));
type Product = (typeof products)[number];
const option: SdTableOption<Product> = {
  type: 'local',
  rowKey: 'id',
  items: () => products,
  paginate: { pageSize: 20, pages: [20, 50] },
  columns: [
    {
      field: 'id',
      type: 'string',
      title: 'Mã hàng',
      width: '110px',
      cell: { templateRef: ({ item }) => <SdHref url={'/products/' + item.id}>{item.id}</SdHref> },
    },
    { field: 'name', type: 'string', title: 'Tên hàng', width: '220px' },
    { field: 'stock', type: 'number', title: 'Tồn kho', width: '100px' },
    { field: 'price', type: 'number', title: 'Giá bán', width: '130px' },
  ],
};
const details = { 'Thay danh sách': 'page', 'Ngăn kéo': 'drawer' } as const;

function PageListSample() {
  const [detail, setDetail] = useState<keyof typeof details>('Thay danh sách');
  const [url, go] = useState('/products');
  const product = useMemo(() => products.find(({ id }) => url === '/products/' + id), [url]);
  return (
    <Playground
      wide
      code={`function Products() {
  // useOutlet() của React Router trả về trang con, hoặc null.
  const product = useOutlet();
  return (
    <SdPageList title="Hàng hoá" detail="${details[detail]}" child={product}>
      <SdTable option={option} />
    </SdPageList>
  );
}`}
      feedback={'Địa chỉ: ' + url}
      onReset={() => {
        setDetail('Thay danh sách');
        go('/products');
      }}
      controls={
        <Choice
          label="Mở chi tiết"
          values={Object.keys(details) as (keyof typeof details)[]}
          value={detail}
          set={setDetail}
        />
      }
    >
      <div className="page-frame">
        <SdNavigationProvider url={url} onNavigate={(next) => go(next)}>
          <SdPageList
            title="Hàng hoá"
            description="48 mặt hàng đang bán"
            detail={details[detail]}
            headerRight={<SdButton title="Xuất Excel" prefixIcon="download" />}
            child={
              product && (
                <SdPageDetail title={product.name} description={product.id} backLink="/products">
                  <SdSection title="Kho và giá">
                    <div className="section-body">
                      <div className="demo-grid">
                        <SdView label="Tồn kho" display={product.stock} />
                        <SdView label="Giá bán" display={product.price.toLocaleString('vi-VN') + ' đ'} />
                      </div>
                    </div>
                  </SdSection>
                </SdPageDetail>
              )
            }
          >
            <SdTable option={option} />
          </SdPageList>
        </SdNavigationProvider>
      </div>
    </Playground>
  );
}

export function PageListDemo() {
  return (
    <SdServicesProvider>
      <PageListSample />
      <Reference name="SdPageList" path="modules/layout">
        <p>
          Bảng cuối cùng trong trang nhận phần chiều cao còn lại: đầu bảng và thanh phân trang luôn thấy được.
          Đánh dấu phần khác bằng SdPageListMain.
        </p>
        <p>Danh sách giữ vị trí cuộn, bộ lọc và chỗ đang chọn khi quay lại từ trang chi tiết.</p>
      </Reference>
    </SdServicesProvider>
  );
}
