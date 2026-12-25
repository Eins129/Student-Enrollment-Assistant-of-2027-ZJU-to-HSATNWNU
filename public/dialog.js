// 兼容只有 <dialog> 标签或完全没有模态接口的内置浏览器。仅补足两个查看器的行为。
export function setupDialog(dialog) {
  if(typeof dialog.showModal==='function' && typeof dialog.close==='function')return dialog;
  const shade=document.createElement('div');
  shade.className='modal-shade';
  shade.setAttribute('aria-hidden','true');
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  dialog.tabIndex=-1;
  if(!('open' in dialog)){
    Object.defineProperty(dialog,'open',{get:()=>dialog.hasAttribute('open')});
  }
  let trigger;
  function controls(){
    return Array.from(dialog.querySelectorAll('button:enabled,a[href]')).filter(el=>el.getClientRects().length);
  }
  function handleKey(event){
    if(event.key==='Escape'){
      event.preventDefault();
      dialog.close();
    }else if(event.key==='Tab'){
      const items=controls(), first=items[0], last=items[items.length-1];
      if(document.activeElement===(event.shiftKey?first:last) || !items.includes(document.activeElement)){
        event.preventDefault();
        ((event.shiftKey?last:first)||dialog).focus();
      }
    }
  }
  function focusInside(){
    const target=dialog.querySelector('[autofocus]')||controls()[0]||dialog;
    target.focus({preventScroll:true});
  }
  function contain(event){
    if(!dialog.contains(event.target))focusInside();
  }
  dialog.showModal=()=>{
    if(dialog.open)return;
    trigger=document.activeElement;
    dialog.classList.add('modal-fallback');
    dialog.before(shade);
    dialog.setAttribute('open','');
    document.addEventListener('keydown',handleKey);
    document.addEventListener('focusin',contain);
    focusInside();
    dialog.dispatchEvent(new Event('toggle'));
  };
  dialog.close=()=>{
    if(!dialog.open)return;
    document.removeEventListener('keydown',handleKey);
    document.removeEventListener('focusin',contain);
    dialog.removeAttribute('open');
    shade.remove();
    if(trigger && trigger.isConnected)trigger.focus({preventScroll:true});
    trigger=null;
    dialog.dispatchEvent(new Event('toggle'));
    dialog.dispatchEvent(new Event('close'));
  };
  shade.addEventListener('click',dialog.close);
  return dialog;
}
