import{i as e}from"./rolldown-runtime-9C0vUP4u.js";import{i as t,t as n}from"./react-D-rxcZ_z.js";import{$ as r,C as i,E as a,S as o,b as s,gt as c,i as l,o as u,r as d,w as f}from"./index-DrEMP8c9.js";import{n as p}from"./button-DuHhowUl-Bw3Z5XPn.js";import{t as m}from"./notify-DCTMj3bZ-CZo8HM4O.js";var h=e(t(),1),g=n(),_=[{id:`buy`,name:`Mua mới`,color:`primary`},{id:`rent`,name:`Thuê`,color:`warning`},{id:`own`,name:`Có sẵn`,color:`secondary`}],v=(e,t,n,r,i,a)=>({code:e,name:t,team:n,kind:r,cost:i,approved:i<3e7,children:a}),y=[v(`A`,`Sân khấu`,`Kỹ thuật`,`rent`,74e6,[v(`A1`,`Khung và sàn`,`Kỹ thuật`,`rent`,32e6),v(`A2`,`Âm thanh, ánh sáng`,`Kỹ thuật`,`rent`,42e6,[v(`A2.1`,`Loa và bàn trộn`,`Kỹ thuật`,`rent`,24e6),v(`A2.2`,`Đèn`,`Kỹ thuật`,`own`,18e6)])]),v(`B`,`Truyền thông`,`Nội dung`,`buy`,265e5,[v(`B1`,`Ấn phẩm in`,`Nội dung`,`buy`,95e5),v(`B2`,`Quay phim`,`Nội dung`,`rent`,17e6)]),v(`C`,`Tiệc trà`,`Hậu cần`,`buy`,128e5),v(`D`,`Bảng tên và quà`,`Hậu cần`,`buy`,21e6)],b=e=>e.flatMap(e=>e.children?b(e.children):[e]),x=[{field:`name`,type:`string`,title:`Hạng mục`,sortable:!0,aggregate:{templateRef:({kind:e})=>e===`total`?`Tổng cộng`:`Cộng`}},{field:`code`,type:`string`,title:`Mã`,cell:{copiable:!0}},{field:`team`,type:`string`,title:`Nhóm phụ trách`},{field:`kind`,type:`values`,title:`Hình thức`,option:{items:[..._],valueField:`id`,displayField:`name`},useBadge:e=>({color:_.find(t=>t.id===e)?.color})},{field:`approved`,type:`boolean`,title:`Phê duyệt`,option:{displayOnTrue:`Đã duyệt`,displayOnFalse:`Chờ duyệt`}},{field:`cost`,type:`number`,title:`Chi phí (₫)`,sortable:!0,aggregate:`SUM`}],S=[{value:`tree`,label:`Dòng cây`},{value:`group`,label:`Gom nhóm`},{value:`order`,label:`Đổi thứ tự`}],C={tree:`  items: () => plan, // mỗi dòng có thể có children
  tree: { loadType: 'static', defaultExpanded: 1 },
  aggregate: { tree: { subtotal: true } },`,group:`  items: () => works,
  group: { fields: ['team'], collapsible: true },
  aggregate: { group: true },`,order:`  items: () => works,
  rowReorder: { enabled: true, onChange: (rows) => saveOrder(rows) },`},w=(e,t)=>`import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';

const option: SdTableOption<Item> = {
  type: 'local', rowKey: 'code',
${C[e]}${t?`
  selector: { visible: true },`:``}
  columns: [
    { field: 'name', type: 'string', title: 'Hạng mục',
      aggregate: { templateRef: ({ kind }) => (kind === 'total' ? 'Tổng cộng' : 'Cộng') } },
    { field: 'code', type: 'string', title: 'Mã', cell: { copiable: true } },
    { field: 'kind', type: 'values', title: 'Hình thức',
      option: { items: kinds, valueField: 'id', displayField: 'name' },
      useBadge: (value) => ({ color: colorOf(value) }) },
    { field: 'approved', type: 'boolean', title: 'Phê duyệt' },
    { field: 'cost', type: 'number', title: 'Chi phí (₫)', aggregate: 'SUM' },
  ],
};

export const Budget = () => <SdTable option={option} />;`;function T(){let[e,t]=(0,h.useState)(`tree`),[n,r]=(0,h.useState)(!1),[o,s]=(0,h.useState)(``),c=(0,h.useMemo)(()=>({type:`local`,rowKey:`code`,items:()=>e===`tree`?y:b(y),columns:x,sort:{enable:e!==`order`},filter:{hideInlineFilter:!0,search:{containFields:[`name`,`code`],placeholder:`Tên hoặc mã hạng mục`}},paginate:{hidden:!0},selector:{visible:n},mobile:{rowLabel:e=>e.name,template:{data:e=>({title:`name`,subtitle:{text:e.code+` · `+e.team},highlight:`cost`,badge:`kind`,fields:[`approved`]})}},...{tree:{tree:{loadType:`static`,defaultExpanded:1},aggregate:{tree:{subtotal:!0}}},group:{group:{fields:[`team`],collapsible:!0},aggregate:{group:!0}},order:{rowReorder:{enabled:!0,onChange:(e,t,n,r)=>s(`${t.name}: vị trí ${n+1} → ${r+1}. Thứ tự mới: ${e.map(e=>e.code).join(`, `)}`)}}}[e]}),[e,n]);return(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(`h2`,{children:`Dòng cây, nhóm, dòng tổng và đổi thứ tự`}),(0,g.jsxs)(`p`,{className:`note`,children:[`Cột có `,(0,g.jsx)(`code`,{children:`aggregate`}),` được cộng ở cuối bảng. Tay kéo cũng dùng được bằng phím: Space để nhấc, mũi tên để chuyển, Space để đặt xuống, Escape để bỏ.`]}),(0,g.jsx)(d,{label:`Thử bảng dự toán`,code:w(e,n),onReset:()=>{t(`tree`),r(!1),s(``)},controls:(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(a,{label:`Kiểu bảng`,size:`sm`,items:S,model:e,onModelChange:e=>{t(e??`tree`),s(``)}}),(0,g.jsx)(u,{label:`Chọn dòng`,value:n,set:r})]}),feedback:e===`order`?o||`Chưa đổi thứ tự`:void 0,children:(0,g.jsx)(`div`,{className:`data-demo data-demo--table`,children:(0,g.jsx)(i,{option:c,autoId:`budget`})})})]})}var E=(e,t,n,r)=>({id:e,name:t,owner:n,children:r}),D=[E(`hr`,`Nhân sự`,`Mai Chi`,[E(`hr-rules`,`Quy định`,`Mai Chi`,[E(`hr-leave`,`Nghỉ phép 2026.pdf`,`Mai Chi`),E(`hr-travel`,`Công tác phí.pdf`,`Trần Sơn`)]),E(`hr-forms`,`Biểu mẫu`,`Trần Sơn`,[E(`hr-leave-form`,`Đơn nghỉ phép.docx`,`Trần Sơn`)])]),E(`sales`,`Kinh doanh`,`An Bình`,[E(`sales-price`,`Bảng giá quý 4.xlsx`,`An Bình`),E(`sales-plan`,`Kế hoạch 2027.docx`,`Nguyễn Hà`)]),E(`readme`,`Hướng dẫn chung.pdf`,`Nguyễn Hà`)],O=({id:e,name:t,owner:n,children:r})=>({id:e,label:t,data:{id:e,name:t,owner:n},hasChildren:!!r,icon:r?void 0:`description`,count:r?.length}),k=(e,t=[])=>e.flatMap(e=>[[...t,e],...k(e.children??[],[...t,e])]),A=k(D),j=e=>new Promise(t=>setTimeout(t,e)),M=e=>e.normalize(`NFD`).replace(/\p{M}/gu,``).replace(/đ/gi,`d`).toLowerCase(),N=`import { SdTree, type SdTreeComponentOption, type SdTreeRef } from '@sdcorejs/react/components/tree';

const option: SdTreeComponentOption<Doc> = {
  items: () => api.roots(),
  tree: {
    loadType: 'lazy',
    onExpandChildren: ({ id }) => api.children(id),
    onResolvePath: (id) => api.parentIds(id),          // cho ref.reveal(id)
    onSearch: (text, signal) => api.search(text, signal), // tìm trên máy chủ
  },
  navigation: true,
  onActivate: ({ item }) => openDocument(item),
  commands: [{ key: 'rename', title: 'Đổi tên', icon: 'edit', click: rename }],
  selector: { visible: true, actions: [{ title: 'Tải xuống', click: download }] },
};

export function Library() {
  const tree = useRef<SdTreeRef>(null);
  return (
    <>
      <SdInput label="Tìm tài liệu" onModelChange={(text) => tree.current?.filter(text)} />
      <SdTree option={option} ref={tree} />
    </>
  );
}`;function P(){let e=(0,h.useRef)(null),[t,n]=(0,h.useState)(``),[r,i]=(0,h.useState)(!1),[a,o]=(0,h.useState)(!1),[l,f]=(0,h.useState)(``),[m,_]=(0,h.useState)(``),v=(0,h.useMemo)(()=>({items:()=>D.map(O),tree:{loadType:`lazy`,onExpandChildren:async({id:e})=>(await j(350),(A.find(t=>t.at(-1).id===e)?.at(-1)?.children??[]).map(O)),onResolvePath:async e=>(A.find(t=>t.at(-1).id===e)??[]).slice(0,-1).map(e=>e.id),onSearch:async e=>(await j(350),A.filter(t=>M(t.at(-1).name).includes(M(e))).map(e=>({path:e.map(O)})))},navigation:!0,commands:[{key:`rename`,title:`Đổi tên`,icon:`edit`,click:({name:e})=>_(`Đổi tên `+e)},{key:`remove`,title:`Xoá`,icon:`delete`,color:`error`,disabled:({id:e})=>e===`readme`,click:({name:e})=>_(`Xoá `+e)}],selector:{visible:r,actions:[{title:`Tải xuống`,icon:`download`,click:e=>_(`Tải `+e.map(e=>e.name).join(`, `))}]}}),[r]);return(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(`h2`,{children:`Mở tài liệu, tìm trên máy chủ và menu của từng dòng`}),(0,g.jsx)(`p`,{className:`note`,children:`Bấm một dòng để mở tài liệu. Dùng phím mũi tên để đi lại, Shift+F10 để mở menu.`}),(0,g.jsx)(d,{label:`Thử cây tài liệu`,code:N,onReset:()=>{n(``),i(!1),o(!1),f(``),e.current?.filter(``),e.current?.reload(),_(``)},controls:(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(u,{label:`Chọn nhiều`,value:r,set:i}),(0,g.jsx)(u,{label:`Đường nối`,value:a,set:o}),(0,g.jsx)(p,{type:`outline`,size:`sm`,title:`Đi tới đơn nghỉ phép`,onClick:()=>{f(``),e.current?.filter(``),n(`hr-leave-form`)}})]}),feedback:m||(t?`Đang mở `+A.find(e=>e.at(-1).id===t)?.at(-1)?.name:`Chưa mở tài liệu`),children:(0,g.jsxs)(`div`,{className:`demo-stack`,children:[(0,g.jsx)(c,{label:`Tìm tài liệu`,placeholder:`Ví dụ: nghi phep`,model:l,onModelChange:t=>{f(t??``),e.current?.filter(t)}}),(0,g.jsx)(`div`,{className:`data-demo`,children:(0,g.jsx)(s,{ref:e,option:v,autoId:`library`,showLines:a,activeId:t,onActiveIdChange:e=>{n(e),_(``)}})})]})})]})}var F=[`Ba Đình`,`Cầu Giấy`,`Hoàn Kiếm`,`Long Biên`,`Tây Hồ`],I=[`Nguyễn Hà`,`Trần Sơn`,`Mai Chi`,`Lê Quang Vinh`],L=[{id:`waiting`,name:`Chờ lấy`,color:`secondary`},{id:`moving`,name:`Đang giao`,color:`info`},{id:`done`,name:`Đã giao`,color:`success`},{id:`late`,name:`Trễ hẹn`,color:`warning`}],R=Array.from({length:64},(e,t)=>({id:`GH-`+(2401+t),receiver:[`Công ty An Bình`,`Cửa hàng Thu Trang`,`Nhà sách Hải Âu`,`Quán Góc Phố`][t%4],area:F[t*3%F.length],driver:I[t%I.length],state:L[t*7%L.length].id,due:`2026-12-${String(t%27+1).padStart(2,`0`)}T${String(8+t%10).padStart(2,`0`)}:30:00`,weight:2+t*13%40/2,fee:25e3+t*17%23*5e3})),z=`color-mix(in srgb, var(--sd-warning-light) 45%, var(--sd-surface))`;async function B(e,t){await new Promise(e=>setTimeout(e,t));let n=e.search?.term.toLocaleLowerCase(`vi`)??``,{state:r,area:i}=e.rawColumnFilter,{orderBy:a,orderDirection:o,pageNumber:s,pageSize:c}=e,l=R.filter(e=>(e.id+` `+e.receiver).toLocaleLowerCase(`vi`).includes(n)&&(!r?.length||r.includes(e.state))&&(!i?.length||i.includes(e.area)));if(a){let e=o===`DESC`?-1:1,t=a;l.sort((n,r)=>n[t]<r[t]?-e:n[t]>r[t]?e:0)}return{items:l.slice(s*c,(s+1)*c),total:l.length}}function V({slow:e,fixed:t,auto:n}){let r=m(),a=(0,h.useMemo)(()=>({type:`server`,rowKey:`id`,items:t=>B(t,e?1500:120),reload:{visible:!0},export:{visible:`ALL`,fileName:`Phiếu giao hàng`,maxItemsPerRequest:20},style:{maxHeight:t?`360px`:void 0,rowCss:e=>e.state===`late`?{background:z}:void 0},config:{visible:!0},sort:{enable:!0},paginate:{pageSize:10,pages:[10,20,50]},filter:{hideInlineFilter:!0,search:{placeholder:`Mã phiếu, nơi nhận`},mode:`query-bar`},selector:{visible:!0,actions:[{title:`Giao cho tài xế`,click:e=>r.info(`Đã chọn `+e.length+` phiếu`)}]},columns:[{field:`id`,type:`string`,title:`Mã phiếu`,width:`120px`,fixed:!0,sortable:!0,filter:{disabled:!0}},{field:`receiver`,type:`string`,title:`Nơi nhận`,width:`180px`,filter:{disabled:!0}},{field:`state`,type:`values`,title:`Trạng thái`,width:`130px`,option:{items:L,valueField:`id`,displayField:`name`,selection:`MULTIPLE`},useBadge:e=>({color:L.find(t=>t.id===e)?.color})},{field:`area`,type:`values`,title:`Khu vực`,width:`120px`,option:{items:F.map(e=>({name:e})),valueField:`name`,displayField:`name`,selection:`MULTIPLE`}},{field:`driver`,type:`string`,title:`Tài xế`,width:`150px`,filter:{disabled:!0}},{field:`due`,type:`datetime`,title:`Hẹn giao`,width:`170px`,sortable:!0,filter:{disabled:!0}},{field:`weight`,type:`number`,title:`Khối lượng (kg)`,width:`140px`,filter:{disabled:!0}},{field:`fee`,type:`number`,title:`Phí giao`,width:`190px`,sortable:!0,filter:{disabled:!0},export:{description:`Chưa gồm VAT`},footer:({items:e})=>(0,g.jsxs)(`span`,{children:[`Trang này: `,e.reduce((e,t)=>e+t.fee,0).toLocaleString(`vi`)]})}],commands:[{title:`Gọi tài xế`,icon:`phone`,click:e=>r.info(`Gọi `+e.driver)},{title:`Phiếu giao`,children:[{title:`In phiếu`,icon:`print`,click:e=>r.info(`In `+e.id)},{title:`Huỷ phiếu`,icon:`delete`,color:`error`,disabled:e=>e.state===`done`,click:e=>r.warning(`Huỷ `+e.id)}]}],mobile:{rowLabel:e=>e.id,template:n?void 0:{data:e=>({title:`receiver`,subtitle:{text:e.id+` · `+e.driver},badge:`state`,highlight:`fee`,fields:[`due`,`area`,`weight`]})}}}),[e,t,n,r]);return(0,g.jsx)(i,{option:a,autoId:`deliveries`})}var H=`import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';

const option: SdTableOption<Delivery> = {
  type: 'server', rowKey: 'id', items: (request) => search(request),
  // Nút Tải lại dưới bảng. Trên điện thoại thì kéo danh sách xuống.
  reload: { visible: true },
  // Mọi dòng qua bộ lọc, đọc 1000 dòng một lần. Excel cần gói exceljs.
  export: { visible: 'ALL', fileName: 'Phiếu giao hàng', max: 50_000 },
  // Dòng cũ ở lại khi đọc trang mới. Quá 300 ms mới hiện thanh báo.
  loading: { showDelay: 300 },
  style: {
    maxHeight: '360px',
    rowCss: (item) => (item.state === 'late' ? { background: 'var(--sd-warning-light)' } : undefined),
  },
  columns: [
    { field: 'id', type: 'string', title: 'Mã phiếu' },
    { field: 'fee', type: 'number', title: 'Phí giao', footer: ({ items }) => <PageFee items={items} /> },
  ],
  mobile: {
    template: {
      data: (item) => ({ title: 'receiver', badge: 'state', highlight: 'fee', fields: ['due', 'area'] }),
    },
  },
};

export const Deliveries = () => <SdTable option={option} autoId="deliveries" />;`;function U(){let[e,t]=(0,h.useState)(!1),[n,i]=(0,h.useState)(!1),[a,s]=(0,h.useState)(!1);return(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(`h2`,{children:`Xuất file, tải lại và thẻ trên điện thoại`}),(0,g.jsx)(`p`,{className:`note`,children:`File có mọi dòng qua bộ lọc, không chỉ trang đang xem. Trên màn hình hẹp, mỗi dòng thành một thẻ, bộ lọc và công cụ mở từ mép dưới.`}),(0,g.jsx)(d,{label:`Thử bảng giao hàng`,code:H,onReset:()=>{t(!1),i(!1),s(!1)},controls:(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(u,{label:`Máy chủ chậm`,value:e,set:t}),(0,g.jsx)(u,{label:`Chiều cao cố định`,value:n,set:i}),(0,g.jsx)(u,{label:`Thẻ dựng từ cột`,value:a,set:s})]}),children:(0,g.jsx)(`div`,{className:`data-demo data-demo--table`,children:(0,g.jsx)(r,{children:(0,g.jsx)(o,{value:{mobile:{autoTemplate:!0}},children:(0,g.jsx)(V,{slow:e,fixed:n,auto:a})})})})})]})}var W=[`Nguyễn Hà`,`Trần Sơn`,`An Bình`,`Mai Chi`,`Lê Quang Vinh`,`Phạm Thu Trang`],G=[`Hà Nội`,`Huế`,`Đà Nẵng`,`Cần Thơ`],K=[{id:`new`,name:`Mới`},{id:`packing`,name:`Đang gói`},{id:`sent`,name:`Đã gửi`}],q=Array.from({length:24},(e,t)=>{let n=t%5+1,r=12e4+t*35e3;return{id:t+1,code:`DH-`+String(1001+t),customer:W[t%W.length],city:G[t%G.length],status:K[t%K.length].id,created:`2026-${String(t%12+1).padStart(2,`0`)}-${String(t%27+1).padStart(2,`0`)}`,quantity:n,price:r,total:n*r,note:t%3?`Giao giờ hành chính`:`Gọi trước khi giao 30 phút, để hàng ở quầy lễ tân tầng 1 nếu không có người nhận`}});function J({bar:e,group:t,multiple:n}){let r=m(),a=(0,h.useRef)(null),o=(0,h.useMemo)(()=>({type:`local`,key:`showcase-orders`,rowKey:`id`,items:()=>q,config:{visible:!0,resizable:!0},index:{enabled:!0},filler:{enabled:!0},sort:{enable:!0},paginate:{pageSize:5,pages:[5,10,20]},filter:{key:`showcase-orders`,mode:e?`query-bar`:`search-bar`,hideInlineFilter:!0,search:{containFields:[`code`,`customer`],placeholder:`Mã đơn, khách hàng`,filters:[{field:`city`,title:`Thành phố`,type:`string`},{field:`note`,title:`Ghi chú`,type:`string`,invisible:!0}]}},columns:[{field:`code`,type:`string`,title:`Mã đơn`,width:`110px`,fixed:!0,sortable:!0},{field:`customer`,type:`string`,title:`Khách hàng`,width:`160px`,sortable:!0},...t?[{type:`children`,field:`value`,title:`Giá trị đơn`,children:[{field:`quantity`,type:`number`,title:`Số lượng`,width:`90px`},{field:`price`,type:`number`,title:`Đơn giá`,width:`110px`},{field:`total`,type:`number`,title:`Thành tiền`,width:`130px`,sortable:!0}]}]:[{field:`total`,type:`number`,title:`Thành tiền`,width:`130px`}],{field:`status`,type:`values`,title:`Trạng thái`,width:`120px`,option:{items:K,valueField:`id`,displayField:`name`}},{field:`note`,type:`string`,title:`Ghi chú`,width:`200px`,cell:{truncate:{enable:!0}}},{field:`created`,type:`date`,title:`Ngày tạo`,width:`120px`,invisible:!0},{field:`city`,type:`string`,title:`Thành phố`,width:`120px`,invisible:!0}],expand:{multiple:n,onExpand:e=>new Promise(t=>setTimeout(()=>t(e.quantity),400)),templateRef:({item:e,data:t})=>(0,g.jsxs)(`dl`,{className:`order-details`,children:[(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:`Địa chỉ giao`}),(0,g.jsx)(`dd`,{children:e.city})]}),(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:`Số kiện`}),(0,g.jsx)(`dd`,{children:String(t)})]}),(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:`Ghi chú`}),(0,g.jsx)(`dd`,{children:e.note})]})]})},commands:[{title:`Sửa`,icon:`edit`,click:e=>r.info(`Sửa `+e.code)},{title:`Thao tác khác`,children:[{title:`In phiếu`,icon:`print`,click:e=>r.info(`In `+e.code)},{title:`Huỷ đơn`,icon:`delete`,color:`error`,disabled:e=>e.status===`sent`,click:e=>r.warning(`Huỷ `+e.code)}]}],mobile:{rowLabel:e=>e.code}}),[e,t,n,r]);return(0,g.jsx)(i,{ref:a,option:o,autoId:`orders`,syncQueryParams:!0})}var Y=new URLSearchParams(f(`orders`,{sort:{field:`total`,direction:`desc`},pageSize:10})).toString(),X=`import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';

const option: SdTableOption<Order> = {
  type: 'local', key: 'orders', rowKey: 'id', items: () => orders,
  // Nút Thiết lập dưới bảng, và kéo cạnh tiêu đề để đổi độ rộng cột.
  config: { visible: true, resizable: true },
  index: { enabled: true },
  filler: { enabled: true },
  filter: { key: 'orders', cacheable: true },
  columns: [
    { field: 'code', type: 'string', title: 'Mã đơn', width: '110px', fixed: true },
    { type: 'children', field: 'value', title: 'Giá trị đơn', children: [
      { field: 'quantity', type: 'number', title: 'Số lượng', width: '90px' },
      { field: 'total', type: 'number', title: 'Thành tiền', width: '130px' },
    ] },
    { field: 'note', type: 'string', title: 'Ghi chú', width: '200px', cell: { truncate: { enable: true } } },
    { field: 'city', type: 'string', title: 'Thành phố', invisible: true },
  ],
  expand: {
    onExpand: (order) => loadLines(order.id),
    templateRef: ({ data }) => <OrderLines lines={data as Line[]} />,
  },
  commands: [
    { title: 'Sửa', icon: 'edit', click: edit },
    { title: 'Thao tác khác', children: [
      { title: 'In phiếu', icon: 'print', click: print },
      { title: 'Huỷ đơn', icon: 'delete', color: 'error', click: cancel },
    ] },
  ],
};

export const Orders = () => <SdTable option={option} autoId="orders" syncQueryParams />;`;function Z(){let[e,t]=(0,h.useState)(!1),[n,i]=(0,h.useState)(!0),[a,o]=(0,h.useState)(!1);return(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(`h2`,{children:`Thiết lập cột, nhóm cột và menu thao tác`}),(0,g.jsxs)(`p`,{className:`note`,children:[`Nút Thiết lập dưới bảng cho người dùng ẩn, hiện, xếp và đổi tên cột. Thiết lập được giữ trong trình duyệt theo `,(0,g.jsx)(`code`,{children:`option.key`}),`. Bộ lọc, sắp xếp và trang nằm trên địa chỉ, ví dụ`,` `,(0,g.jsx)(`a`,{href:`?`+Y+`#table`,children:`mở bảng xếp theo thành tiền`}),`.`]}),(0,g.jsx)(d,{label:`Thử bảng đơn hàng`,code:X,onReset:()=>{t(!1),i(!0),o(!1)},controls:(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(u,{label:`Thanh bộ lọc`,value:e,set:t}),(0,g.jsx)(u,{label:`Nhóm cột`,value:n,set:i}),(0,g.jsx)(u,{label:`Mở nhiều dòng`,value:a,set:o})]}),children:(0,g.jsx)(`div`,{className:`data-demo data-demo--table`,children:(0,g.jsx)(r,{children:(0,g.jsx)(J,{bar:e,group:n,multiple:a})})})})]})}var Q=[{id:1,name:`Nguyễn Hà`,city:`Huế`,orders:12,since:`2024-03-02`},{id:2,name:`Trần Sơn`,city:`Hà Nội`,orders:3,since:`2025-07-18`},{id:3,name:`An Bình`,city:`Đà Nẵng`,orders:7,since:`2023-11-09`},{id:4,name:`Mai Chi`,city:`Hà Nội`,orders:0,since:`2026-01-21`}],$=[{field:`name`,type:`string`,title:`Khách hàng`,sortable:!0},{field:`city`,type:`values`,title:`Thành phố`,sortable:!0,option:{items:[{id:`Hà Nội`,name:`Hà Nội`},{id:`Huế`,name:`Huế`},{id:`Đà Nẵng`,name:`Đà Nẵng`}],valueField:`id`,displayField:`name`,selection:`MULTIPLE`}},{field:`orders`,type:`number`,title:`Đơn hàng`,filter:{operator:{enable:!0}}},{field:`since`,type:`date`,title:`Khách từ`}];function ee(){let[e,t]=(0,h.useState)(!0),[n,r]=(0,h.useState)(!0),[o,s]=(0,h.useState)(`search-bar`),[c,f]=(0,h.useState)(!1),[p,m]=(0,h.useState)([]),[_,v]=(0,h.useState)(0),y=(0,h.useMemo)(()=>({type:`local`,rowKey:`id`,items:()=>Q,columns:$,sort:{enable:!0},filter:{mode:o,applyOn:c?`search`:`commit`,savedFilters:{key:`showcase-customers`},search:{containFields:[`name`],placeholder:`Tên khách hàng`}},paginate:e?{pageSize:2,hidePageSize:!0}:{hidden:!0,pageSize:Q.length},selector:{visible:!0,single:!n,preserveSelection:!0,onSelect:(e,t)=>m(t??[]),onSelectAll:m}}),[e,n,o,c]);function b(){m([]),v(e=>e+1)}let x=`import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';

const rows = ${JSON.stringify(Q,null,2)};
const option: SdTableOption<typeof rows[number]> = {
  type: 'local', rowKey: 'id', items: () => rows,
  columns: ${JSON.stringify($,null,2)},
  sort: { enable: true },
  filter: {
    mode: '${o}', applyOn: '${c?`search`:`commit`}',
    savedFilters: { key: 'showcase-customers' },
    search: { containFields: ['name'], placeholder: 'Tên khách hàng' },
  },
  paginate: ${JSON.stringify(y.paginate)},
  selector: { visible: true, single: ${!n}, preserveSelection: true }
};

export const Customers = () => <SdTable option={option} />;`;return(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(d,{code:x,onReset:()=>{t(!0),r(!0),s(`search-bar`),f(!1),b()},controls:(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(a,{label:`filter.mode`,size:`sm`,items:[{value:`search-bar`,label:`search-bar`},{value:`query-bar`,label:`query-bar`}],model:o,onModelChange:e=>{s(e===`query-bar`?e:`search-bar`),b()}}),(0,g.jsx)(u,{label:`Chờ bấm Tìm kiếm`,value:c,set:e=>{f(e),b()}}),(0,g.jsx)(u,{label:`Phân trang`,value:e,set:e=>{t(e),b()}}),(0,g.jsx)(u,{label:`Chọn nhiều dòng`,value:n,set:e=>{r(e),b()}})]}),feedback:(0,g.jsxs)(g.Fragment,{children:[`Đã chọn `,p.length,` / `,Q.length]}),children:(0,g.jsx)(`div`,{className:`data-demo data-demo--table`,children:(0,g.jsx)(i,{option:y,autoId:`customers`},_)})}),(0,g.jsx)(Z,{}),(0,g.jsx)(T,{}),(0,g.jsx)(U,{}),(0,g.jsxs)(l,{name:`SdTable`,path:`components/table`,children:[(0,g.jsxs)(`p`,{className:`note`,children:[`Giữ tham chiếu `,(0,g.jsx)(`code`,{children:`option`}),` ổn định giữa các lần render. Với `,(0,g.jsx)(`code`,{children:`type="server"`}),`, hàm đọc nhận bộ lọc và số trang tính từ 0. Trả về `,(0,g.jsx)(`code`,{children:`items`}),` kèm `,(0,g.jsx)(`code`,{children:`total`}),` hoặc dùng`,` `,(0,g.jsx)(`code`,{children:`hasMore`}),` khi chưa có tổng số dòng.`]}),(0,g.jsxs)(`p`,{className:`note`,children:[`Bộ lọc theo Core UI Angular `,(0,g.jsx)(`code`,{children:`085d4788d`}),`: thanh tìm kiếm hoặc query bar,`,` `,(0,g.jsx)(`code`,{children:`applyOn`}),`, trường bắt buộc và bộ lọc đã lưu. Xem `,(0,g.jsx)(`code`,{children:`sd-table.md`}),`, mục Filters.`]})]})]})}var te=[{id:`vn`,label:`Việt Nam`,data:`VN`,children:[{id:`ha-noi`,label:`Hà Nội`,data:`HAN`},{id:`hue`,label:`Huế`,data:`HUI`},{id:`da-nang`,label:`Đà Nẵng`,data:`DAD`}]}];function ne(){let[e,t]=(0,h.useState)(!0),[n,r]=(0,h.useState)([]),[i,a]=(0,h.useState)(0),o=(0,h.useMemo)(()=>({items:te,tree:{loadType:`static`,defaultExpanded:!0},selector:{visible:!0,cascade:e?`descendants`:`independent`}}),[e]),c=`import { SdTree, type SdTreeComponentOption } from '@sdcorejs/react/components/tree';

const option: SdTreeComponentOption<string> = ${JSON.stringify(o,null,2)};

export const Places = () => <SdTree option={option} />;`;function f(){r([]),a(e=>e+1)}return(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(d,{code:c,onReset:()=>{t(!0),f()},controls:(0,g.jsx)(u,{label:`Chọn cả nhánh`,value:e,set:e=>{t(e),f()}}),feedback:n.length?n.join(` · `):`Chưa chọn địa điểm`,children:(0,g.jsx)(`div`,{className:`data-demo`,children:(0,g.jsx)(s,{option:o,onSelectedItemsChange:r},i)})}),(0,g.jsx)(P,{}),(0,g.jsx)(l,{name:`SdTree`,path:`components/tree`,children:(0,g.jsxs)(`p`,{className:`note`,children:[`Dữ liệu tĩnh dùng `,(0,g.jsx)(`code`,{children:`children`}),`. Với `,(0,g.jsx)(`code`,{children:`loadType="lazy"`}),`, trả về các nút con trong`,` `,(0,g.jsx)(`code`,{children:`onExpandChildren`}),`. Mỗi nút cần một mã duy nhất.`]})})]})}export{ee as TableDemo,ne as TreeDemo};