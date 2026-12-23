/* Direct actions require a user request. Automatic idle checks can use
 * the read-only inspect operation. No site API calls.
 * The injected function lives in the extension's isolated world. A short-lived
 * ticket ties one explicit click to one top document, composer, draft and route.
 */
'use strict';
globalThis.BlinkRelay=(()=>{
  async function inTab(op,x){
    const here=()=>window===top && location.origin==='https://chatgpt.com' && location.href===x.url &&
      !document.prerendering && Date.now()<x.deadline;
    if(!here())return {status:'changed'};
    const q=(sel,root=document)=>Array.from(root.querySelectorAll(sel));
    const vis=n=>!!n && n.isConnected && !n.closest('[hidden],[inert],[aria-hidden="true"]') &&
      (n.checkVisibility?n.checkVisibility({visibilityProperty:true}):n.getClientRects().length>0);
    const turns=role=>{
      // Work / unified ChatGPT renders a transcript for each turn.
      // Ignore tool progress and recaps. Only the answer's own body is a reply.
      const fresh=role==='user'
        ?q('main [data-turn-transcript] [data-accepted-prompt-id],main [data-turn-transcript] [data-user-message-bubble]').filter(vis)
        :q('main [data-turn-transcript] [data-chatgpt-assistant-response] [data-response-body],main [data-local-conversation-final-assistant] [data-response-body]').filter(vis);
      if(fresh.length)return fresh;
      const a=q('main [data-message-author-role="'+role+'"]').filter(vis);
      return a.length?a:q('main article[data-turn="'+role+'"],main [data-testid^="conversation-turn-"][data-turn="'+role+'"]').filter(vis);
    };
    const last=role=>turns(role).at(-1);
    const tidy=s=>s.replace(/\r\n?/g,'\n').replace(/\u00a0/g,' ').replace(/\n+$/g,'');
    const running=()=>q('button[data-composer-stop],button[data-testid="stop-button"],button[data-testid="stop-generating"],button[data-testid="composer-stop-button"],button[aria-label],button[class*="size-token-button-composer"]').some(b=>vis(b)&&
      (b.matches('[data-composer-stop]')||/^(?:stop-button|stop-generating|composer-stop-button)$/.test(b.dataset.testid||'')||
       /^(停止|停止生成|停止回复|停止回答|停止运行|停止流式输出|停止流式传输|Stop|Stop generating|Stop streaming|Stop response)$/i.test((b.getAttribute('aria-label')||b.title||b.textContent).trim())));
    if(op==='read'){
      // A Work turn can have several public progress paragraphs before its
      // final response. Only take rendered prose from the latest user turn.
      const busy=running();
      const tail=q('main [data-turn-transcript]').reverse().find(vis);
      const main=tail||document.querySelector('main');
      if(!main)return {status:busy?'running':'empty'};
      const user='[data-user-message-bubble],[data-accepted-prompt-id],[data-message-author-role="user"],article[data-turn="user"]';
      const u=q(user,main).reverse().find(vis);
      const omit='[data-turn-recap],[data-reasoning],[data-thinking],[data-turn-disclosure-button],[data-tool-output],[data-tool-call],[data-tool-result],[data-tool-activity],[data-tool-use],[data-tool-name],[data-tool-message],[data-command-output],[data-message-author-role="tool"],[data-message-author-role="system"],[data-message-role="tool"],[data-testid*="thought" i],[data-testid*="reasoning" i],[data-testid*="tool-" i],[data-transcript-key^="tool" i],[data-transcript-key^="reasoning" i],[data-transcript-key^="thought" i],aside,dialog,[role=dialog],nav,[aria-hidden=true],[hidden],[inert],button,[role=button],script,style,textarea,form,template,'+user;
      const current=n=>vis(n)&&!n.closest(omit)&&(!u||(!u.contains(n)&&!!(u.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING)));
      const prose=n=>current(n)&&(!n.checkVisibility||n.checkVisibility({visibilityProperty:true,opacityProperty:true}));
      function visibleText(n){
        if(n.nodeType===3)return n.data;
        if(n.nodeType!==1||n.matches(omit)||!vis(n))return '';
        if(n.checkVisibility&&!n.checkVisibility({visibilityProperty:true,opacityProperty:true}))return '';
        if(!n.querySelector(omit))return n.innerText||'';
        return Array.from(n.childNodes,k=>visibleText(k)).filter(Boolean).join('\n');
      }
      const result=(text,partial,progress=0)=>({status:'ok',partial,progress,
        text:text.length>16000?'…'+text.slice(-16000):text,truncated:text.length>16000});
      const progress='[data-assistant-commentary],[data-turn-commentary],[data-message-phase="commentary"],[data-phase="commentary"],[data-assistant-progress]';
      const formal='[data-turn-response] [data-response-body],[data-local-conversation-final-assistant] [data-response-body],[data-turn-response] [data-markdown-text-style],[data-turn-response] [data-final-response],[data-turn-response] .markdown,[data-final-response] [data-response-body],[data-chatgpt-assistant-response] [data-response-body],[data-chatgpt-assistant-response] [data-markdown-text-style],[data-conversation-role="assistant"] [data-response-body]';
      const ordinary='[data-message-author-role="assistant"],article[data-turn="assistant"]';
      const finalFrame='[data-turn-response],[data-final-response],[data-local-conversation-final-assistant]';
      const streaming='[data-is-streaming="true"],[data-streaming="true"],.result-streaming,[aria-busy="true"]';
      let partial=busy||!!tail?.matches(streaming);
      // An empty final-response placeholder is present even during Work.
      // Prefer the complete response body over an individual markdown child.
      const actual=q(formal,main).filter(n=>!n.closest(progress)&&prose(n));
      const classic=q(ordinary,main).filter(n=>!n.closest(progress)&&!n.querySelector(progress)&&prose(n));
      let a=actual.at(-1)||classic.at(-1);
      if(a){
        const whole=a.closest('[data-response-body]');
        if(whole&&prose(whole))a=whole;
        partial=partial||!!a.closest(streaming);
        const text=visibleText(a).trim();
        if(text)return result(text,partial);
      }
      // These siblings are the user-visible messages between tool cards.
      // Never treat the surrounding activity window, transcript or a generic
      // markdown node as a message. No hidden trees or app state are read.
      const work='[data-transcript-key] [data-selected-text-overlay-target][data-markdown-text-style]';
      const candidates=q(tail?work+','+progress:progress,main).slice(-40)
        .filter(n=>!n.closest(finalFrame)&&prose(n));
      const parts=[];
      for(const n of candidates){
        if(candidates.some(p=>p!==n&&p.contains(n)))continue;
        const text=visibleText(n).trim();
        if(text&&text!==parts.at(-1))parts.push(text);
      }
      if(parts.length)return result(parts.join('\n\n'),true,parts.length);
      return {status:partial?'running':'empty'};
    }
    const count=x.count||0;
    if(!Number.isInteger(count)||count<0||count>4)return {status:'unsupported'};
    if(op!=='inspect'&&(!['stage','commit'].includes(op)||!x.nonce||typeof x.text!=='string'||!x.text.trim()&&!count||x.text.length>20000||
       new URL(location.href).searchParams.get('temporary-chat')==='true'))return {status:'unsupported'};
    const isNew=location.pathname==='/';
    if(!isNew&&!/^\/(?:g\/[\w-]+\/)?c\/[\w-]+\/?$/.test(location.pathname))return {status:'unsupported'};
    const scope='[data-composer-body],[data-composer-input],[data-composer-footer-responsive],#thread-bottom-container,#composer-parent,[data-type="unified-composer"],[data-composer],[data-testid="composer"],[class*="home-composer-layout"],[class*="--thread-composer-bottom-inset"],[class*=":not-data-footer-passthrough:"],[class*="--composer-overlay-placement"],[class*="group/composer"],[class*="thread-bottom-container"]';
    const ignored='[data-turn-transcript],[data-turn-response],[data-message-author-role],[data-testid^="conversation-turn-"],[data-testid*="canvas"],[role="dialog"],dialog,aside,nav';
    const editor=()=>{
      const list=q('#prompt-textarea,[data-testid="prompt-textarea"],.ProseMirror[contenteditable="true"]').filter(e=>
        vis(e)&&!e.closest(ignored)&&!e.matches(':disabled,[readonly],[aria-disabled=true]')&&
        (e.tagName==='TEXTAREA'||e.isContentEditable)&&e.closest(scope+',form'));
      return list.length===1?list[0]:null;
    };
    const area=e=>e.closest('form')||e.closest('[data-composer-body],#thread-bottom-container,#composer-parent,[data-type="unified-composer"],[data-composer],[data-testid="composer"]')||e.closest(scope);
    const locked=()=>q('dialog[open],[role="dialog"],[aria-modal="true"],[role="alertdialog"],[data-testid="login-button"]').some(vis);
    const hasExtras=(e,root)=>{
      if(e.querySelector('img,video,svg,[contenteditable="false"],[data-mention],a,code,pre,blockquote,li'))return true;
      if(q('input[type="file"]',root).some(i=>i.files?.length))return true;
      if(q('[data-composer-attachment],[data-composer-file-preview],[data-composer-file-chip],[data-composer-quote],[data-testid*="file-thumbnail" i],[data-testid*="file-preview" i],[data-testid*="attachment-preview" i],[data-testid*="file-chip" i],[data-testid*="remove-file" i],[data-testid*="remove-attachment" i],[data-attachment-id],[data-file-id],[data-testid="composer-attachments"]>*',root).some(vis))return true;
      if(q('img[src^="blob:"],img[src^="data:image/"],button[aria-label],button[title]',root).some(n=>vis(n)&&
        (n.tagName==='IMG'&&!n.closest('button')||/^(?:remove|delete|discard) (?:file|attachment|image|upload|photo|document|selection|quote)|^(?:移除|删除|取消)(?:文件|附件|图片|上传|引用|所选)/i.test(n.getAttribute('aria-label')||n.title||''))))return true;
      return false;
    };
    // Hand the selected files to the site's own composer. Never read or
    // overwrite the OS clipboard. Do not retry a paste, even on timeout.
    const chips='[data-composer-attachment],[data-composer-file-preview],[data-composer-file-chip],[data-testid*="file-thumbnail" i],[data-testid*="file-preview" i],[data-testid*="attachment-preview" i],[data-testid*="file-chip" i],[data-attachment-id],[data-file-id]';
    const previews=root=>q('img',root).filter(n=>vis(n)&&!n.closest('[contenteditable=true],nav,.avatar')&&
      (n.closest(chips+', [data-testid="composer-attachments"]')||/^(blob:|data:image\/)/.test(n.getAttribute('src')||'')||
       /^(upload|image|attachment|preview|上传|图片|附件|预览|blink-)/i.test(n.getAttribute('alt')||'')));
    const groups=root=>q(chips,root).filter(n=>vis(n)&&!q(chips,n).some(vis));
    const badUpload=root=>q('[role=progressbar],progress,[aria-busy=true],[data-uploading=true],[data-status=uploading],[data-state=uploading],[data-testid*="upload-progress" i],[data-testid*="upload-error" i],[data-state=error],[data-status=error],[data-composer-quote],[data-mention],[role=alert],.animate-spin',root).some(vis);
    const fingerprints=nodes=>nodes.map(n=>[n,n.getAttribute('src'),n.getAttribute('data-file-id'),n.getAttribute('data-attachment-id'),n.getAttribute('alt')]);
    const safeImages=t=>{
      if(!t.count)return !hasExtras(t.e,t.root);
      if(badUpload(t.root)||t.e.querySelector('img,video,svg,[contenteditable=false],[data-mention],a,pre,code,blockquote,li'))return false;
      const imgs=previews(t.root),cards=groups(t.root);
      const files=q('input[type=file]',t.root).flatMap(i=>Array.from(i.files||[]));
      if(files.length&&(files.length!==t.count||files.some((f,i)=>f.name!==t.names[i]||f.size!==t.sizes[i])))return false;
      if(cards.length&&cards.length!==t.count||imgs.length&&imgs.length!==t.count)return false;
      if(imgs.some(n=>!n.complete||n.naturalWidth===0))return false;
      const named=imgs.map(n=>n.getAttribute('alt')||'').filter(s=>/^blink-[a-f0-9]+-\d+\.(png|jpeg|webp)$/i.test(s));
      if(named.some(name=>!t.names.includes(name)))return false;
      if(imgs.length!==t.count&&!(cards.length===t.count&&t.names.every(n=>cards.some(c=>(c.innerText||'').includes(n)||c.getAttribute('title')===n))))return false;
      if(cards.length&&imgs.length&&cards.some(c=>!imgs.some(i=>c===i||c.contains(i)||i.contains(c))))return false;
      const nodes=fingerprints([...cards,...imgs]);
      if(t.receipt)return t.receipt.length===nodes.length&&t.receipt.every((a,i)=>a.every((v,k)=>v===nodes[i][k]));
      return true;
    };
    function pasteImages(t,images){
      const transfer=new DataTransfer();
      let bytes=0;
      if(!Array.isArray(images)||!images.length||images.length>4)return false;
      for(const [i,img] of images.entries()){
        if(!['image/jpeg','image/png','image/webp'].includes(img.type)||typeof img.data!=='string'||img.data.length>12000000)return false;
        const raw=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(img.data):Uint8Array.from(atob(img.data),c=>c.charCodeAt(0));
        bytes+=raw.byteLength;
        if(!raw.byteLength||raw.byteLength>8388608||bytes>12582912)return false;
        const file=new File([raw],'blink-'+x.nonce.slice(0,10)+'-'+(i+1)+'.'+img.type.slice(6),{type:img.type});
        transfer.items.add(file);t.names.push(file.name);t.sizes.push(file.size);
      }
      const fields=q('input[type=file]',t.root).filter(i=>!i.disabled&&!i.files?.length&&(i.multiple||images.length===1)&&
        !i.closest(ignored)&&(!i.accept||images.every(img=>i.accept.split(',').some(f=>['*/*','image/*',img.type,'.'+img.type.slice(6),img.type==='image/jpeg'?'.jpg':'!'].includes(f.trim().toLowerCase())))));
      if(fields.length===1){
        const field=fields[0];field.files=transfer.files;
        field.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
      }else{
        t.e.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,composed:true,cancelable:true,clipboardData:transfer}));
      }
      return true;
    }
    const sendButton=root=>{
      const buttons=q('button',root).filter(b=>{
        if(!vis(b)||b.matches(':disabled,[aria-disabled=true]')||b.closest('[aria-disabled=true],'+ignored))return false;
        const name=(b.getAttribute('aria-label')||b.title||b.innerText||'').trim();
        const exact=/^(?:发送|发送消息|发送提示|发送提示词|发出消息|提交消息|Send|Send prompt|Send message)(?:\s*[（(](?:Enter|Return|回车)[)）])?$/i.test(name);
        if(b.matches('[data-composer-voice-start],[data-composer-voice-stop],[data-composer-stop],[data-composer-dictation]'))return false;
        const id=/^(?:send-button|composer-send-button)$/.test(b.dataset.testid||'')||b.hasAttribute('data-composer-send')||b.hasAttribute('data-composer-submit');
        if(name&&!exact)return false;
        return id||exact&&(b.closest('[data-composer-trailing-controls]')||b.id==='composer-submit-button'||b.type==='submit'||b.matches('[class*="size-token-button-composer"]')||/^(?:发送消息|发送提示词|发送提示|Send prompt|Send message)$/i.test(name));
      });
      return buttons.length===1?buttons[0]:null;
    };
    const read=e=>{
      if(e.tagName==='TEXTAREA')return tidy(e.value);
      const parts=Array.from(e.childNodes);
      if(parts.length&&parts.every(a=>a.nodeName==='P'||a.nodeName==='DIV'))
        return tidy(parts.map(a=>a.textContent===''?'':a.innerText.replace(/\n$/,'')).join('\n'));
      return tidy(e.innerText);
    };
    const empty=e=>(e.tagName==='TEXTAREA'?e.value:e.textContent)==='';
    if(op==='inspect'){
      const e=editor();
      const extra=!!e&&hasExtras(e,area(e)),stream=running(),modal=locked();
      const other=q('main textarea,main [contenteditable=true],main input:not([type=hidden]):not([type=file])')
        .some(n=>n!==e&&!e?.contains(n)&&vis(n)&&!n.closest('aside,nav')&&
          (n.isContentEditable||!!n.value));
      const unstable='[data-is-streaming=true],[data-streaming=true],.result-streaming,[data-uploading=true],[data-status=uploading],[data-recording=true],[data-testid*="canvas" i],button[data-composer-voice-stop],[data-testid*="stop-recording" i],[data-testid*="stop-speaking" i]';
      const media=q('audio,video').some(n=>!n.paused&&!n.ended||n.srcObject);
      const restSafe=!!e&&empty(e)&&!extra&&!stream&&!modal&&document.hidden&&!document.hasFocus()&&
        !other&&!media&&!document.pictureInPictureElement&&!document.fullscreenElement&&
        !q(unstable).some(vis)&&!q('input[type=file]').some(n=>n.files?.length)&&
        !badUpload(area(e))&&!q('button[data-testid=send-button]:enabled,button[data-composer-send]:enabled',area(e)).some(n=>vis(n)&&n.getAttribute('aria-disabled')!=='true');
      return {status:'ok',user:!!last('user'),answer:!!last('assistant'),running:stream,
        form:!!e,blank:!!e&&empty(e),extras:extra,locked:modal,restSafe,isNew};
    }
    const ctx=globalThis.__blinkReply110||(globalThis.__blinkReply110={ticket:null,clicked:0});
    const matchHistory=t=>last('user')===t.user&&last('assistant')===t.answer;
    const ok=t=>here()&&t===ctx.ticket&&t.nonce===x.nonce&&t.href===location.href&&editor()===t.e&&area(t.e)===t.root&&
      !locked()&&!running()&&safeImages(t)&&matchHistory(t);
    const until=(root,check,end)=>new Promise(resolve=>{
      let done=false;const pulse=count?setInterval(inspect,180):0;const obs=new MutationObserver(inspect),timer=setTimeout(()=>finish(false),Math.max(0,end-Date.now()));
      function finish(v){if(done)return;done=true;clearTimeout(timer);clearInterval(pulse);obs.disconnect();resolve(v)}
      function inspect(){try{if(Date.now()>=end)finish(false);else if(check())finish(true)}catch{finish(false)}}
      obs.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','aria-disabled','aria-label','data-testid','contenteditable','hidden','src','aria-busy','data-state','data-uploading']});inspect();
    });
    if(op==='stage'){
      if(ctx.clicked&&Date.now()-ctx.clicked<5000||ctx.ticket&&ctx.ticket.until>Date.now())return {status:'recent'};
      if(running()||locked())return {status:'running'};
      const e=editor();if(!e)return {status:'wait'};
      const root=area(e),user=last('user'),answer=last('assistant');
      if(isNew?(user||answer):(!user||!answer||(answer.compareDocumentPosition(user)&Node.DOCUMENT_POSITION_FOLLOWING)))return {status:'history'};
      if(!empty(e))return {status:'busy'};
      if(hasExtras(e,root)||previews(root).length||groups(root).length)return {status:'extras'};
      const t=ctx.ticket={e,root,user,answer,href:location.href,nonce:x.nonce,until:x.deadline,ready:false,count,names:[],sizes:[],receipt:null};
      const fail=status=>{if(ctx.ticket===t)ctx.ticket=null;return {status}};
      setTimeout(()=>{if(ctx.ticket===t)ctx.ticket=null},Math.max(0,x.deadline-Date.now())+50);
      try{
        e.focus({preventScroll:true});
        if(document.activeElement!==e||!here()||!empty(e)||editor()!==e||hasExtras(e,root)||running()||locked()||!matchHistory(t))return fail('changed');
        if(count){
          if(x.images?.length!==count||!pasteImages(t,x.images))return fail('imagecheck');
          x.images=null;
          const ready=await until(root,()=>safeImages(t)||!here()||!e.isConnected,Math.min(x.deadline-200,Date.now()+17000));
          if(!ready||!ok(t)||!empty(e))return fail('imagecheck');
          e.focus({preventScroll:true});
          if(!empty(e)||document.activeElement!==e||!ok(t))return fail('imagecheck');
        }
        if(!x.text.trim()){
          if(!count)return fail('unsupported');
        }else if(e.tagName==='TEXTAREA'){
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,x.text);
          e.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:x.text}));
        }else{
          const r=document.createRange();r.selectNodeContents(e);r.collapse(true);
          const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
          if(!document.execCommand('insertText',false,x.text))return fail('check');
        }
        const ready=await until(root,()=>read(e)===tidy(x.text)&&safeImages(t)&&(x.fillOnly||!!sendButton(root)),
          Math.min(x.deadline-200,Date.now()+(count?10500:2600)));
        if(!ready||!ok(t)||read(e)!==tidy(x.text))return fail(count?'imagecheck':'check');
        if(count){
          t.receipt=fingerprints([...groups(root),...previews(root)]);
          if(x.fillOnly){ctx.ticket=null;return {status:'filled'}}
          await new Promise(r=>setTimeout(r,220));
          if(!ok(t)||!sendButton(root)||read(e)!==tidy(x.text))return fail('imagecheck');
        }
        t.ready=true;return {status:'staged'};
      }catch{return fail(count?'imagecheck':'check')}
    }
    const t=ctx.ticket;
    if(!t||t.count!==count||!t.ready||!ok(t)||t.until!==x.deadline||read(t.e)!==tidy(x.text))return {status:'check'};
    const send=sendButton(t.root);if(!send||!here())return {status:'check'};
    // Exactly one attempt. Consume the ticket before any click handler runs.
    ctx.ticket=null;ctx.clicked=Date.now();
    const oldUsers=new Set(turns('user'));
    const echoed=()=>{
      if(!isNew&&location.href!==t.href)return false;
      if(isNew&&location.pathname!=='/'&&!/^\/c\/[\w-]+\/?$/.test(location.pathname))return false;
      const u=last('user');if(!u||oldUsers.has(u))return false;
      if(t.answer?.isConnected&&!(t.answer.compareDocumentPosition(u)&Node.DOCUMENT_POSITION_FOLLOWING))return false;
      const line=u.querySelector('[data-user-message-bubble],.whitespace-pre-wrap,[data-message-content]')||u;
      const bubble=u.closest('[data-accepted-prompt-id]')||u;
      if(count&&q('img',bubble).filter(n=>vis(n)&&!n.closest('.avatar')).length!==count)return false;
      return tidy(line.innerText).trim()===tidy(x.text).trim()&&(!t.e.isConnected||empty(t.e)||running());
    };
    try{
      send.click();
      const accepted=await until(document.documentElement,echoed,Date.now()+4300);
      return {status:accepted?'echo':'uncertain',path:location.pathname};
    }catch{return {status:'uncertain'}}
  }
  function supported(t){
    return t?.kind==='web'&&typeof t.path==='string'&&/^\/(?:(?:g\/[\w-]+\/)?c\/[\w-]+\/?)?$/.test(t.path);
  }
  async function validate(t,href){
    let a;
    try{a=await chrome.tabs.get(t.tab)}catch{return {status:'changed'}}
    if(!a||a.incognito||a.id!==t.tab||t.id!==Blink.key(t.tab,t.path)||Blink.route(a.url)!==t.path||a.pendingUrl||href&&href!==a.url)return {status:'changed'};
    if(a.discarded||a.frozen)return {status:'sleep'};
    if(a.status!=='complete')return {status:'wait'};
    return {url:a.url};
  }
  async function execute(t,op,x,doc){
    const target=doc?{tabId:t.tab,documentIds:[doc]}:{tabId:t.tab,frameIds:[0]};
    const a=await chrome.scripting.executeScript({target,...(op==='read'?{injectImmediately:true}:{}),world:'ISOLATED',func:inTab,args:[op,x]});
    if(a.length!==1||a[0].frameId!==0||!a[0].documentId||doc&&a[0].documentId!==doc||!a[0].result)throw Error('document unavailable');
    return {...a[0].result,document:a[0].documentId};
  }
  function bounded(p,ms,fallback){
    let timer;return Promise.race([p,new Promise(r=>{timer=setTimeout(()=>r({status:fallback}),ms)})]).finally(()=>clearTimeout(timer));
  }
  // Sleeping or busy tabs can acknowledge a read much later than a normal
  // DOM query. A longer deadline here never applies to fill or submit.
  const pendingReads=new Map();
  async function read(t,probe=false){
    try{
      const a=await validate(t);if(a.status)return a;
      if(probe)return await bounded(execute(t,'inspect',{url:a.url,deadline:Date.now()+3400}),3600,'wait');
      const key=t.id+'|'+t.when+'|'+a.url;
      const same=pendingReads.get(key);
      if(same)return await same;
      const job=(async()=>{
        const r=await bounded(execute(t,'read',{url:a.url,deadline:Date.now()+17800}),18000,'unresponsive');
        if(r.status!=='ok')return r;
        const still=await validate(t,a.url);
        return still.status?still:r;
      })();
      pendingReads.set(key,job);
      try{return await job}finally{pendingReads.delete(key)}
    }catch{return {status:'wait'}}
  }
  async function payload(files){
    const images=[];
    for(const f of files){
      const data=await new Promise((resolve,reject)=>{
        const r=new FileReader();
        r.onload=()=>resolve(r.result.slice(r.result.indexOf(',')+1));
        r.onerror=r.onabort=()=>reject(Error('image read failed'));
        r.readAsDataURL(f);
      });
      images.push({type:f.type,data});
    }
    return images;
  }
  async function send(t,text,current,files=[],fillOnly=false){
    if(!supported(t))return {status:'unsupported'};
    const count=files.length;
    if(!text.trim()&&!count||text.length>20000||!current()||count>4||fillOnly&&!count)return {status:'changed'};
    if(count&&!text.trim())text='';
    const deadline=Date.now()+(count?31500:5000);
    let committed=false;
    try{
      const a=await validate(t);if(a.status)return a;
      if(!current()||Date.now()>=deadline)return {status:'changed'};
      const x={url:a.url,nonce:crypto.randomUUID(),text,deadline,count,fillOnly};
      const images=count?await payload(files):[];
      if(!current()||Date.now()>=deadline)return {status:'changed'};
      const one=await bounded(execute(t,'stage',count?{...x,images}:x),Math.max(1,deadline-Date.now()),count?'imagecheck':'check');
      if(fillOnly)return one;
      if(one.status!=='staged')return one;
      const fresh=await validate(t,a.url);
      if(fresh.status||!current()||Date.now()>=deadline)return {status:'check'};
      committed=true;
      return await bounded(execute(t,'commit',x,one.document),Math.max(4700,Math.min(5000,deadline-Date.now())+4700),'uncertain');
    }catch{return {status:committed?'uncertain':count?'imagecheck':'check'}}
  }
  return {read,inspect:t=>read(t,true),send,supported};
})();
