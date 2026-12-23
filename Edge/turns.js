// Isolated top frame. A send gesture must be followed by a new user turn.
// No draft text, keyboard history, message body or query string is stored.
(()=>{
 'use strict';
 if(top!==self||location.origin!=='https://chatgpt.com'||globalThis.__blinkTurns18)return;
 globalThis.__blinkTurns18=true;
 const path=()=>new URLSearchParams(location.search).get('temporary-chat')==='true'?'':location.pathname.replace(/\/$/,'')||'/';
 const stable=p=>/^\/(?:g\/[\w.-]+\/)?c\/[\w-]+$/.test(p)&&!p.includes('..')&&p.length<390;
 const root='form,[data-composer-body],[data-type="unified-composer"],#thread-bottom-container,#composer-parent,[data-composer],[data-testid="composer"],[class*="--thread-composer-bottom-inset"],[class*="group/composer"]';
 const editor='#prompt-textarea,[data-testid=prompt-textarea],.ProseMirror[contenteditable=true]';
 const user='main [data-message-author-role=user],main [data-turn=user],main [data-turn-transcript] [data-accepted-prompt-id],main [data-turn-transcript] [data-user-message-bubble]';
 const ignore='[hidden],[inert],[aria-hidden=true],dialog,aside,nav,[data-turn-recap],[data-tool-output],[data-tool-call]';
 let pending=null,watch=null,expiry,coalesce;
 function stop(){
   watch?.disconnect();watch=null;pending=null;clearTimeout(expiry);clearTimeout(coalesce);coalesce=0;
 }
 function snapshot(){
   const nodes=Array.from(document.querySelectorAll(user)).filter(n=>!n.closest(ignore));
   const el=nodes.at(-1),attr='[data-accepted-prompt-id],[data-message-id],[data-turn-id]';
   const a=el?.closest(attr)||el?.querySelector(attr);
   const id=a?.getAttribute('data-accepted-prompt-id')||a?.getAttribute('data-message-id')||a?.getAttribute('data-turn-id')||'';
   return {el,id,n:nodes.length};
 }
 function note(p,at){
   if(!stable(p)||!Number.isFinite(at)||at<=0||at>Date.now()+1000)return;
   const name='sent18:w@'+p;
   try{
     chrome.storage.local.get(name).then(v=>{
       if((Number(v[name])||0)>=at)return;
       return chrome.storage.local.set({[name]:at});
     }).catch(()=>{});
   }catch{}
 }
 function check(){
   coalesce=0;
   const op=pending;if(!op)return;
   const p=path();
   if(!p||Date.now()-op.at>30000||stable(op.path)&&op.path!==p)return stop();
   if(!stable(p)){coalesce=setTimeout(check,400);return}
   const now=snapshot(),old=op.prev;
   if(!now.el||old.id&&old.id===now.id||now.n<=old.n&&!(old.id&&now.id&&old.id!==now.id)&&!(old.el&&!old.el.isConnected&&now.el!==old.el))return;
   if(!old.el&&op.path!=='/'&&!op.ready)return;
   stop();note(p,op.at);
   if(!document.hidden&&document.hasFocus()&&chrome.runtime?.sendMessage){
     try{chrome.runtime.sendMessage({op:'visited18',path:p}).catch(()=>{})}catch{}
   }
 }
 function start(el){
   const p=path();
   if(!el||!p||!(p==='/'||stable(p)||/^\/g\/[\w.-]+$/.test(p))||el.closest(ignore)||document.hidden)return;
   const now=Date.now();
   if(pending&&now-pending.at<450)return;
   stop();pending={at:now,path:p,prev:snapshot(),ready:document.readyState!=='loading'};
   watch=new MutationObserver(()=>{if(!coalesce)coalesce=setTimeout(check,75)});
   watch.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-accepted-prompt-id','data-message-id','data-message-author-role','data-turn-id']});
   expiry=setTimeout(stop,30000);coalesce=setTimeout(check,100);
 }
 function editable(target){
   return target?.closest?.(editor)||target?.closest?.(root)?.querySelector(editor);
 }
 document.addEventListener('keydown',e=>{
   if(!e.isTrusted||e.isComposing||e.keyCode===229||e.key!=='Enter'||e.repeat||e.shiftKey||e.altKey)return;
   const el=e.target?.closest?.(editor);if(el)start(el);
 },true);
 document.addEventListener('click',e=>{
   if(!e.isTrusted)return;
   const b=e.target.closest?.('button,[role=button]');if(!b||b.disabled||b.getAttribute('aria-disabled')==='true')return;
   const match=b.matches('[data-composer-send],[data-composer-submit],[data-testid=send-button],[data-testid=composer-send-button]')||
    /^(?:发送|发送消息|发送提示词?|Send|Send message|Send prompt)(?:\s*[（(]Enter[)）])?$/i.test(b.getAttribute('aria-label')||b.title||'');
   if(match)start(editable(b)||document.querySelector('#prompt-textarea'));
 },true);
 document.addEventListener('submit',e=>{if(e.isTrusted)start(editable(e.target))},true);
 window.addEventListener('pagehide',stop);
})();
