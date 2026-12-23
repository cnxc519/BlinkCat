'use strict';
// Contained, read-only test in the ChatGPT top frame. No message body, title or
// screenshot crosses this boundary. Only a boolean and the checked route matter.
globalThis.BlinkVisibleReply=async function visibleReply(path){
  const route=()=>location.pathname+(new URLSearchParams(location.search).get('temporary-chat')==='true'?'?temporary-chat=true':'');
  const here=()=>top===self&&location.origin==='https://chatgpt.com'&&route()===path&&
    document.visibilityState==='visible'&&document.hasFocus()&&!document.prerendering;
  if(!here())return false;
  const skip='[inert],[hidden],[aria-hidden=true],[data-turn-recap],[data-tool-call],[data-tool-result],[data-tool-output],[data-command-output],[data-tool-activity],[data-tool-use],[data-message-author-role=tool],[data-turn-disclosure-button],[data-testid*="thought" i],[data-testid*="reasoning" i],[data-transcript-key^=tool i],[data-transcript-key^=reasoning i],[data-reasoning],[data-thinking],[data-assistant-commentary],[data-turn-commentary],[data-message-phase=commentary],[data-phase=commentary],[data-assistant-progress],aside,dialog,[role=dialog],nav';
  const visible=n=>!!n&&n.isConnected&&!n.closest(skip)&&
    (!n.checkVisibility||n.checkVisibility({visibilityProperty:true,opacityProperty:true}));
  const last=(root,sel)=>Array.from(root.querySelectorAll(sel)).reverse().find(visible);
  function candidate(){
    const main=last(document,'main [data-turn-transcript]')||document.querySelector('main');
    if(!main||document.querySelector('dialog[open],[aria-modal=true]:not([aria-hidden=true])'))return null;
    const stopping='button[data-composer-stop],button[data-testid=stop-button],button[data-testid=stop-generating],button[data-testid=composer-stop-button],button[aria-label="停止"],button[aria-label="停止流式输出"],button[aria-label="停止流式传输"],button[aria-label="停止回答"],button[aria-label="停止运行"],button[aria-label="Stop" i],button[aria-label="Stop response" i],button[aria-label="停止生成"],button[aria-label="停止回复"],button[aria-label="Stop streaming" i],button[aria-label="Stop generating" i]';
    if(last(document,stopping))return null;
    const fresh=last(main,'[data-turn-response] [data-response-body],[data-local-conversation-final-assistant] [data-response-body],[data-chatgpt-assistant-response] [data-response-body],[data-turn-response] [data-markdown-text-style],[data-turn-response] [data-final-response],[data-turn-response] .markdown,[data-chatgpt-assistant-response] [data-markdown-text-style],[data-final-response] [data-response-body],[data-conversation-role=assistant] [data-response-body]');
    const answer=fresh?.closest('[data-response-body]')||fresh||last(main,'[data-message-author-role=assistant],article[data-turn=assistant]');
    if(!answer||!visible(answer)||answer.closest('[data-is-streaming=true],[data-streaming=true],.result-streaming,[aria-busy=true]')||
        (!fresh&&answer.querySelector('[data-assistant-commentary],[data-turn-commentary],[data-thinking],[data-tool-call]')))return null;
    const user=last(main,'[data-user-message-bubble],[data-accepted-prompt-id],[data-message-author-role=user],article[data-turn=user]');
    if(user&&(!(user.compareDocumentPosition(answer)&Node.DOCUMENT_POSITION_FOLLOWING)||user.contains(answer)))return null;
    // Ignore empty final-response placeholders, controls and progress cards.
    const walker=document.createTreeWalker(answer,NodeFilter.SHOW_TEXT);
    for(let n=walker.nextNode();n;n=walker.nextNode()){
      if(!n.parentElement.closest('button,script,style,template,[role=button]')&&/\S/.test(n.nodeValue)&&visible(n.parentElement))return answer;
    }
    return last(answer,'img:not([aria-hidden=true]),video,canvas')||null;
  }
  function inView(node){
    if(!visible(node))return false;
    const b=node.getBoundingClientRect(),lo=Math.max(0,b.top),hi=Math.min(innerHeight,b.bottom);
    if(b.height<8||hi-lo<Math.min(30,b.height*.65)||b.width<15)return false;
    // Check the actual painted surface, including clipping and opaque overlays.
    const left=Math.max(0,b.left),width=Math.min(innerWidth,b.right)-left;
    if(width<15)return false;
    for(const f of [.35,.65]){
      const n=document.elementFromPoint(left+width*.42,lo+(hi-lo)*f);
      if(n&&node.contains(n)&&!n.closest(skip))return true;
    }
    return false;
  }
  return new Promise(resolve=>{
    let target,started=0,timer,finished=false,changed=true,lastCheck=0;
    const deadline=performance.now()+24000;
    const watch=new MutationObserver(()=>{changed=true});
    function done(ok){
      if(finished)return;finished=true;clearTimeout(timer);watch.disconnect();
      window.removeEventListener('blur',abort);window.removeEventListener('pagehide',abort);
      document.removeEventListener('visibilitychange',abort);
      document.removeEventListener('scroll',scroll,true);resolve(ok);
    }
    function abort(){done(false)}
    function scroll(){if(target&&!inView(target))started=0}
    function sample(){
      if(finished)return;
      try{
        const now=performance.now();if(!here()||now>deadline)return done(false);
        if(changed||(!target&&now-lastCheck>=1800)||started&&now-started>=1000){
          lastCheck=now;
          const next=candidate();
          if(target!==next){target=next;started=0}
          changed=false;
        }
        if(!inView(target))started=0;
        else if(!started)started=now;
        else if(now-started>=1000)return done(true);
        timer=setTimeout(sample,started?180:450);
      }catch{done(false)}
    }
    watch.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','aria-hidden','aria-busy','aria-modal','aria-label','data-is-streaming','data-streaming']});
    window.addEventListener('blur',abort);window.addEventListener('pagehide',abort);
    document.addEventListener('visibilitychange',abort);
    document.addEventListener('scroll',scroll,{capture:true,passive:true});
    sample();
  });
};
// One lease for each eligible foreground tab. No polling sleeping or background tabs.
globalThis.BlinkReceipts=(B,get,accept)=>{
  const jobs=new Map();
  async function foreground(t){
    const tab=await chrome.tabs.get(t.tab);
    if(!tab?.active||tab.incognito||tab.frozen||tab.discarded||tab.status!=='complete'||
       B.route(tab.url)!==t.path||tab.pendingUrl&&B.route(tab.pendingUrl)!==t.path)return false;
    const win=await chrome.windows.get(tab.windowId);
    return !!win?.focused&&win.state!=='minimized';
  }
  async function check(id){
    if(!Number.isInteger(id)||!chrome.scripting?.executeScript||!chrome.windows?.get)return;
    const t=await get(id);
    if(!t?.unread||t.state==='run'||t.state==='sleep'||!await foreground(t))return;
    const key=t.id+'@'+t.when;
    if(jobs.get(id)===key)return;
    jobs.set(id,key);
    let retry=false;
    try{
      const [proof]=await chrome.scripting.executeScript({target:{tabId:id,frameIds:[0]},func:BlinkVisibleReply,args:[t.path]});
      if(jobs.get(id)!==key||!await foreground(t))return;
      const fresh=await get(id);
      if(fresh?.id!==t.id||!fresh.unread||fresh.when!==t.when||fresh.state==='run')return;
      if(proof?.frameId===0&&proof.result===true)await accept(t);
      else retry=proof?.result===false;
    }finally{
      if(jobs.get(id)===key)jobs.delete(id);
      if(retry)setTimeout(()=>run(id),1100);
    }
  }
  function run(id){check(id).catch(()=>{})}
  function scan(){
    if(!chrome.windows?.get||!chrome.tabs.query)return;
    chrome.tabs.query({active:true,url:B.base+'*'}).then(tabs=>tabs.forEach(t=>{if(t.active&&!t.incognito)run(t.id)})).catch(()=>{});
  }
  return {run,scan};
};
