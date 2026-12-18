import{r as e}from"./rolldown-runtime-C_36Fl_j.js";import{i as t,t as n}from"./react-C9ODenJk.js";import{a as r,t as i}from"./provider-1-q79Mq2-4GNwIA-u.js";import{t as a}from"./button-CYTBsZ3T-s4ow3vR3.js";import{a as o,o as s,r as c}from"./index-DU-wmlVl.js";var l=e(t(),1),u=n();function d({fail:e,onFail:t}){let{api:n,storage:i}=r(),d=(0,l.useRef)(null),[f,p]=(0,l.useState)(`Chưa có yêu cầu`),[m,h]=(0,l.useState)(!1),[g,_]=(0,l.useState)(!1);(0,l.useEffect)(()=>()=>{d.current?.abort(),d.current=null},[]);async function v(){if(d.current)return;let e=new AbortController;d.current=e,h(!0),p(`Đang tải`);try{let t=await n.get(`/example/customers`,{signal:e.signal,dedupe:!1,loading:`#service-host`,timeout:3e3,retry:{attempts:1,delayMs:80}});if(e.signal.aborted)return;if(g){let e=i.create(`lastCount`);try{e.set(t.length)}finally{e.destroy()}}p(t.map(e=>e.name).join(` · `))}catch{d.current===e&&p(e.signal.aborted?`Đã hủy`:`Không thể tải dữ liệu`)}finally{d.current===e&&(d.current=null,h(!1))}}function y(){d.current?.abort(),d.current=null,h(!1),_(!1),t(!1),p(`Chưa có yêu cầu`);let e=i.create(`lastCount`);try{e.remove()}finally{e.destroy()}}return(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(c,{controls:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(s,{label:`Giả lập lỗi 503`,value:e,set:t}),(0,u.jsx)(s,{label:`Lưu số bản ghi`,value:g,set:_})]}),feedback:f,code:`import { useSdApi } from '@sdcorejs/react/services';

function useReadCustomers() {
  const api = useSdApi();
  return (signal: AbortSignal) => api.get<{id: number, name: string}[]>(
    '/example/customers',
    { signal, dedupe: false, timeout: 3000, retry: { attempts: 1, delayMs: 80 } }
  );
}`,onReset:y,children:(0,u.jsxs)(`div`,{className:`request-example`,children:[(0,u.jsx)(`div`,{id:`service-host`,children:(0,u.jsx)(a,{title:`Tải khách hàng`,color:`primary`,type:`fill`,disabled:m,onClick:()=>void v()},e?`simulated-error`:`customers`)}),(0,u.jsx)(a,{title:`Hủy yêu cầu`,disabled:!m,onClick:()=>d.current?.abort()},m?`cancel`:`idle`)]})}),(0,u.jsx)(`p`,{className:`note`,children:`Bản thử dùng dữ liệu mẫu ngay trong trình duyệt. Lỗi 503 được thử lại một lần. Nếu bật lưu, ứng dụng chỉ ghi số bản ghi vào vùng lưu trữ của ví dụ. Nút đặt lại xóa giá trị này.`}),(0,u.jsx)(`h2`,{children:`Phạm vi dịch vụ`}),(0,u.jsx)(o,{code:`import { SdServicesProvider } from '@sdcorejs/react/services';

const configuration = {
  storage: { namespace: 'example' },
  cache: { namespace: 'example' },
  fetch: async () => Response.json([{ id: 1, name: 'An' }])
};

export function App() {
  return <SdServicesProvider configuration={configuration}>
    <Customers />
  </SdServicesProvider>;
}`}),(0,u.jsx)(`p`,{children:`Giữ cấu hình ổn định khi render. Khi người dùng đổi tài khoản, tạo phạm vi mới với namespace riêng. Truyền AbortSignal nếu thành phần có thể đóng khi đang tải.`}),(0,u.jsx)(`h2`,{children:`Cache và lưu trữ`}),(0,u.jsx)(o,{code:`const { cache, storage } = useSdServices();

async function refresh() {
  const users = cache.create<string[]>('users', { ttlMs: 60000 });
  const count = storage.create<number>('lastCount');
  try {
    const rows = await users.load(async () => ['An', 'Bình']);
    count.set(rows.length);
  } finally {
    count.destroy();
    users.release();
  }
}`})]})}function f(){let[e,t]=(0,l.useState)(!1),n=(0,l.useRef)(!1),r=(0,l.useMemo)(()=>({storage:{namespace:`sd-showcase-local`},fetch:(e,{signal:t})=>new Promise((e,r)=>{function i(){clearTimeout(a),r(new DOMException(`Aborted`,`AbortError`))}let a=setTimeout(()=>{t?.removeEventListener(`abort`,i),e(n.current?new Response(null,{status:503}):Response.json([{id:1,name:`Nguyễn Hà`},{id:2,name:`Mai Chi`}]))},520);t?.aborted?i():t?.addEventListener(`abort`,i,{once:!0})})}),[]);return(0,u.jsx)(i,{configuration:r,children:(0,u.jsx)(d,{fail:e,onFail:e=>{n.current=e,t(e)}})})}export{f as default};