import{i as e}from"./rolldown-runtime-9C0vUP4u.js";import{i as t,t as n}from"./react-D-rxcZ_z.js";import{n as r}from"./button-BwAwN5b6-pzCIvzkr.js";import{St as i,U as a,a as o,i as s,r as c}from"./index-EUzc8UNP.js";import{t as l}from"./side-drawer-C4svyytb-DA-uPONI.js";var u=e(t(),1),d=n();function f({drawer:e}){let t=e?l:a,n=e?`SdSideDrawer`:`SdModal`,f=(0,u.useRef)(null),[p,m]=(0,u.useState)(!1),[h,g]=(0,u.useState)(null),[_,v]=(0,u.useState)(0),[y,b]=(0,u.useState)(!1),x=`const [open, setOpen] = useState(false);${p?`
const [warned, warn] = useState(false);`:``}
<${n} open={open} onOpenChange={setOpen}
  title="Ghi chú" disableBackdropClose={false}${p?`
  beforeClose={() => {
    if (warned) return true;
    warn(true);
    return false;
  }}`:``}
  footer={<SdButton title="Xong" color="primary" type="fill" onClick={() => setOpen(false)} />}>
  <SdInput label="Nội dung" />
</${n}>`;return(0,d.jsxs)(d.Fragment,{children:[(0,d.jsxs)(c,{code:x,onReset:()=>{m(!1),v(0),g(null)},feedback:_>0?`onClosed × `+_:``,controls:(0,d.jsx)(o,{label:`Chặn lần đóng đầu`,value:p,set:m}),children:[(0,d.jsx)(r,{type:`fill`,color:`primary`,title:`Mở ghi chú`,onClick:()=>{b(!1),v(0),f.current?.open()}}),(0,d.jsxs)(t,{ref:f,title:`Ghi chú`,disableBackdropClose:!1,onClosed:()=>v(e=>e+1),beforeClose:()=>p&&!y?(b(!0),!1):!0,width:e?void 0:`sm`,footer:(0,d.jsx)(r,{title:`Xong`,color:`primary`,type:`fill`,onClick:()=>f.current?.close()}),children:[(0,d.jsx)(i,{label:`Nội dung`,model:h,onModelChange:g}),y&&(0,d.jsx)(`p`,{role:`alert`,children:`Đã giữ lại thay đổi. Đóng thêm lần nữa để thoát.`})]})]}),(0,d.jsx)(s,{name:n,path:`components/`+(e?`side-drawer`:`modal`),children:(0,d.jsxs)(`p`,{className:`note`,children:[`Dùng ref để mở, yêu cầu đóng hoặc bỏ qua bước xác nhận sau khi lưu. Hàm `,(0,d.jsx)(`code`,{children:`beforeClose`}),` có thể trả về Promise. Các yêu cầu đồng thời dùng chung một kết quả.`]})})]})}function p(){return(0,d.jsx)(f,{drawer:!1})}function m(){return(0,d.jsx)(f,{drawer:!0})}export{m as DrawerDemo,p as ModalDemo};