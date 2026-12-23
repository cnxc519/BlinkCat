/* Isolated content world, top frame only. Never sends a message to ChatGPT. */
(() => {
  'use strict';
  if (globalThis.__blinkObserved102 || location.origin!=='https://chatgpt.com' || top!==self) return;
  globalThis.__blinkObserved102=true;
  let route='', born=0, first=null, hadRun=false, settleAt=0, prev='', pulse=0, dispose=false, css;
  let prefs={cache:false,light:false}, snippet='', sampleAt=0, peaks=[], runStart=0, previousPage=false;
  const path=()=>location.pathname+(new URLSearchParams(location.search).get('temporary-chat')==='true'?'?temporary-chat=true':'');
  const inputSel='#prompt-textarea,textarea[data-testid="prompt-textarea"],[contenteditable="true"][data-testid="prompt-textarea"]';
  const stopSel='button[data-composer-stop],button[data-testid="composer-stop-button"],button[aria-label="停止流式输出"],button[aria-label="停止回复"],button[data-testid="stop-button"],button[data-testid="stop-generating"],button[aria-label="Stop generating" i],button[aria-label="Stop streaming" i],button[aria-label="Stop response" i],button[aria-label="停止生成"],button[aria-label="停止回答"],button[aria-label="停止流式传输"]';
  const showing = el => el && el.isConnected && !el.closest('[hidden],[inert],[aria-hidden=true]') &&
    (el.checkVisibility? el.checkVisibility({visibilityProperty:true}) : el.getClientRects().length>0);
  // Isolate the chat composer from canvases, rich text documents, and inline editing.
  // Newer ChatGPT pages use an unlabelled ProseMirror inside a composer layout.
  const composerRoot='[data-composer-body],[data-composer-input],[class*="--thread-composer-bottom-inset"],[class*=":not-data-footer-passthrough:"],#thread-bottom-container,#composer-parent,[data-type="unified-composer"],[data-composer],[data-testid="composer"],[class*="home-composer-layout"],[class*="--composer-overlay-placement"],[class*="group/composer"],[class*="thread-bottom-container"]';
  const ignored='[data-message-author-role],[data-testid^="conversation-turn-"],[data-testid*="canvas"],[role="dialog"],dialog,aside,nav';
  const usable=el=>showing(el)&&!el.matches(':disabled,[readonly],[aria-disabled=true]')&&(el.isContentEditable||el.tagName==='TEXTAREA');
  function prompt(){
    const exact=[...document.querySelectorAll(inputSel)].filter(usable);
    if(exact.length)return exact;
    return [...document.querySelectorAll('.ProseMirror')].filter(el=>usable(el)&&
      !el.closest(ignored) && !!el.closest(composerRoot));
  }
  const running=()=>[...document.querySelectorAll(stopSel+',button[aria-label="停止"],button[aria-label="Stop" i],button[class*="size-token-button-composer"]')].some(el=>{
    if(!showing(el))return false;
    if(el.matches(stopSel))return true;
    const name=(el.getAttribute('aria-label')||el.title||el.textContent||'').trim();
    return /^(停止|停止生成|停止回复|停止回答|停止运行|Stop|Stop generating|Stop streaming)$/i.test(name)&&
      !!el.closest(composerRoot);
  });
  function syncStyle(){
    if(!prefs.light){css?.remove();css=undefined;return}
    if(css?.isConnected || !document.head)return;
    css=document.createElement('style');
    css.textContent='main :is(article,section)[data-testid^="conversation-turn-"]:nth-last-of-type(n+12){content-visibility:auto;contain-intrinsic-size:auto 340px}';
    document.head.append(css);
  }
  function getLast(){
    // Only rendered answer text. No network, React state, hidden reasoning, or raw page HTML.
    const els=document.querySelectorAll('main [data-message-author-role="assistant"],main [data-turn-transcript] [data-chatgpt-assistant-response] [data-response-body],main [data-local-conversation-final-assistant] [data-response-body]');
    const last=els[els.length-1];
    if(!showing(last))return '';
    const text=last.innerText.trim();
    return text.length>2600?'…'+text.slice(-2600):text;
  }
  const reply = msg => {
    try{return chrome.runtime.sendMessage(msg).catch(()=>{})}catch{dispose=true;observer.disconnect();return Promise.resolve()}
  };
  function schedule(ms=280){
    if(pulse || dispose)return;
    pulse=setTimeout(()=>{pulse=0;scan()},ms);
  }
  function scan(force=false){
    if(dispose)return;
    const now=performance.now();
    if(path()!==route){
      previousPage=!!route; born=previousPage?now:0;route=path();first=null;hadRun=false;
      settleAt=runStart=0;sampleAt=now+600;snippet=prev='';peaks=[];schedule(750);
    }
    syncStyle();
    const editors=prompt();
    const ready=editors.length===1;
    if(ready && first===null)first=Math.round(now-born);
    const active=running();
    let update=false;
    if(active){if(!hadRun)runStart=Date.now();hadRun=true;settleAt=0}
    else if(hadRun){
      if(!settleAt)settleAt=now+1350;
      if(now>=settleAt){
        hadRun=false;settleAt=runStart=0;update=true;
      }else schedule(Math.max(50,settleAt-now+30));
    }
    if(!prefs.cache)snippet='';
    if(prefs.cache&&!hadRun&&ready&&(now>sampleAt||update||force)){
      snippet=getLast(); sampleAt=now+2200;
    }
    const nav=performance.getEntriesByType('navigation')[0];
    const ttfb=!previousPage&&nav?.responseStart>nav?.requestStart&&nav?.requestStart>0?
      Math.round(nav.responseStart-nav.requestStart):null;
    if(!ready&&!hadRun&&now-born<15000)schedule(850);
    const state=hadRun?'run':ready?'idle':now-born<15000?'load':'unknown';
    peaks=peaks.filter(a=>now-a.t<30000);
    const maxTask=peaks.reduce((m,a)=>Math.max(m,a.ms),0);
    const msg={op:'state',path:route,state,first,ttfb,runStart,snippet,ready,maxTask};
    // Time samples alone must not cause IPC on every mutation.
    const sign=JSON.stringify([route,state,ready,first,ttfb,runStart,snippet]);
    if(force||update||prev!==sign){
      prev=sign;
      reply({...msg,update}).then(v=>{if(v?.retry && !dispose){prev=''; schedule(500)}});
    }
  }
  function readEditor(el){
    if(el.tagName==='TEXTAREA')return el.value;
    // Chromium inserts a blank line between consecutive <p> elements in innerText.
    // In a rich composer those adjacent blocks are consecutive message lines.
    const blocks=Array.from(el.childNodes);
    if(blocks.length && blocks.every(x=>x.nodeName==='P'||x.nodeName==='DIV'))
      return blocks.map(x=>x.textContent===''?'':x.innerText.replace(/\n$/,'')).join('\n');
    return el.innerText;
  }
  function canonical(t){return t.replace(/\r\n?/g,'\n').replace(/\u00a0/g,' ').replace(/\n+$/,'')}
  async function fill(msg){
    const text=msg.text;
    if(typeof text!=='string'||!text.trim()||text.length>20000)return 'bad';
    if(msg.path!==path()||msg.path!==route)return 'changed';
    if(document.prerendering || Date.now()>msg.expires)return 'wait';
    const a=prompt();
    if(a.length!==1 || running())return 'wait';
    const el=a[0];
    // Reject if the site or user has put anything in the editor (including a chip).
    const busy=()=> (el.tagName==='TEXTAREA'?el.value:el.textContent).length>0 ||
        !!el.querySelector('img,video,svg,[contenteditable="false"]');
    if(busy())return 'busy';
    el.focus({preventScroll:true});
    if(busy())return 'busy';
    const still=prompt();
    if(!el.isConnected || msg.path!==path() || still.length!==1 || still[0]!==el)return 'changed';
    if(document.activeElement!==el || Date.now()>msg.expires || running())return 'wait';
    if(el.tagName==='TEXTAREA'){
      const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;
      set.call(el,text);
      el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));
    }else{
      const r=document.createRange();r.selectNodeContents(el);r.collapse(true);
      const s=getSelection();s.removeAllRanges();s.addRange(r);
      if(!document.execCommand('insertText',false,text))return 'manual';
    }
    await new Promise(res=>setTimeout(res,100));
    if(!el.isConnected||msg.path!==path())return 'changed';
    return canonical(readEditor(el))===canonical(text)?'ok':'manual';
  }
  const observer=new MutationObserver(()=>schedule());
  observer.observe(document,{childList:true,subtree:true,attributes:true,
    attributeFilter:['aria-label','data-testid','contenteditable','disabled','hidden']});
  try{
    new PerformanceObserver(list=>{
      for(const e of list.getEntries())peaks.push({t:e.startTime,ms:Math.round(e.duration)});
      peaks=peaks.slice(-100);
    }).observe({type:'longtask',buffered:true});
  }catch{}
  chrome.runtime.onMessage.addListener((m,s,respond)=>{
    if(s.id!==chrome.runtime.id)return;
    if(m.op==='ping'){
      if(m.prefs)prefs=m.prefs;scan(true);respond('ok');
    }else if(m.op==='fill'){
      fill(m).then(respond,()=>respond('manual'));return true;
    }
  });
  addEventListener('pageshow',()=>scan(true));
  addEventListener('popstate',()=>schedule(20));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)scan(true)});
  reply({op:'prefs'}).then(v=>{if(v)prefs=v;scan(true)});
})();
