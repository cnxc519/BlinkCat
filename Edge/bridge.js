/* There are no HTTP requests or remote dependencies in this window. */
'use strict';
globalThis.IO=(()=>{
  const S=chrome.storage.session, L=chrome.storage.local, B=Blink;
  const invoke=(op,data={})=>chrome.runtime.sendMessage({op,...data});
  let paint, choose, version=0, nativeRows=[], peer, status='', machine=false;
  let hints=()=>{};
  const journal=BlinkTrail({
    load:async()=>(await S.get('trail18')).trail18,
    save:trail18=>S.set({trail18}),open:openConversation,changed:()=>hints()
  });
  let legacyReceipts,confirmed='',frontVersion=0;
  const observed=new Map();
  function attach(tab){
    if(!chrome.scripting?.executeScript||!chrome.runtime.getURL||tab.status!=='complete'||tab.frozen||tab.discarded||tab.incognito||!B.route(tab.url))return;
    if(observed.has(tab.id))return;
    observed.set(tab.id,true);
    // Install the tiny send observer on pre-upgrade foreground documents
    // only. It is idempotent on tabs that already have the content script.
    chrome.scripting.executeScript({target:{tabId:tab.id,frameIds:[0]},files:['turns.js'],injectImmediately:true})
      .catch(()=>observed.delete(tab.id));
  }
  function track(tabId,windowId,accepted=''){
    if(!chrome.windows?.get||!chrome.tabs.query)return;
    const seq=++frontVersion;
    (async()=>{
      const tabs=tabId!=null?[await chrome.tabs.get(tabId)]:await chrome.tabs.query(
        {active:true,url:B.base+'*',...(windowId==null?{}:{windowId})});
      for(const t of tabs){
        if(!t?.active)continue;
        const w=await chrome.windows.get(t.windowId);
        if(seq!==frontVersion)return;
        if(!w.focused||w.state==='minimized')continue;
        const path=B.route(t.url);
        if(!path||t.incognito||t.discarded||t.pendingUrl&&B.route(t.pendingUrl)!==path){journal.focus(null);return}
        const id=B.key(t.id,path);
        if(accepted&&accepted===path.replace(/\/$/,''))journal.record(id);
        else journal.focus(B.stable(id)?id:null);
        attach(t);
        legacyReceipts?.run(t.id);return;
      }
      if(seq===frontVersion&&windowId!=null&&windowId>0)journal.focus(null);
    })().catch(()=>{});
  }
  function nativeStart(enabled){
    if(enabled===machine)return;
    machine=enabled;
    if(!enabled){
      const old=peer;peer=null;old?.disconnect();nativeRows=[];status='';return;
    }
    status='正在连接 Codex';
    try{
      const port=shape?.port||chrome.runtime.connectNative('world.this_is_my.blink');
      peer=port;
      port.onMessage.addListener(m=>{
        if(peer!==port)return;
        if(m.activeThread){
          const item=nativeRows.find(t=>t.uuid===m.activeThread&&t.when===m.when);
          if(!item)return;
          const id='c'+item.uuid;
          if(m.confirmed)journal.record(id);
          const tag=id+'@'+item.when;
          if(m.confirmed&&tag!==confirmed&&['done','check'].includes(item.state)){
            confirmed=tag;S.set({['seen:'+id]:item.when}).catch(()=>{confirmed=''});
          }
          return;
        }
        if(!Array.isArray(m.rows))return;
        nativeRows=m.rows.filter(t=>/^[0-9a-f-]{36}$/i.test(t.uuid)).slice(0,8);
        status=m.error?'Codex 暂不可读':nativeRows.length?'Codex 已连接':'未发现近期记录';
        refresh();
      });
      port.onDisconnect.addListener(()=>{
        void chrome.runtime.lastError;
        if(peer!==port)return;
        peer=null;nativeRows=[];status='Codex 连接失败';refresh();
      });
      port.postMessage({op:'watch',version:1});
    }catch{status='Codex 连接失败'}
  }
  // Last real activity, independent of load/ping/DOM observer timestamps.
  const recents=new Map(),baseline=new Map();
  const validTime=t=>Number.isFinite(t)&&t>0&&t<=Date.now()+1000?t:0;
  const stampKey=id=>'sent18:'+B.stable(id);
  function sortInfo(t,local,old=0){
    const id=B.stable(t.id)||t.id;
    if(!baseline.has(id))baseline.set(id,t.activity||t.when||0);
    t.initialAt=baseline.get(id);
    t.sentAt=Math.max(validTime(old),validTime(t.sentAt),validTime(local[stampKey(t.id)]));
  }
  function bump(id,at=Date.now()){
    const v=Math.max(recents.get(id)||0,Number(at)||0);
    recents.set(id,v);return v;
  }
  async function refresh(){
    const seq=++version;
    const [all,l,tabs]=await Promise.all([S.get(null),L.get(null),
      chrome.tabs.query?chrome.tabs.query({url:B.base+'*'}).catch(()=>[]):[]]);
    if(seq!==version)return;
    const prefs={...B.prefs,...l.prefs},drafts={},list=[];
    for(const [key,t] of Object.entries(all)){
      if(key.startsWith('tab:'))list.push(t);
      if(key.startsWith('draft:'))drafts[key.slice(6)]=t;
    }
    const byId=new Map(tabs.map(a=>[a.id,a]));
    for(const t of list){
      const a=byId.get(t.tab);
      t.activity=bump(t.id,Math.max(t.activity||0,all['activity:'+t.id]||0,
          t.activity==null&&(t.unread||t.state==='run')?t.when||0:0,Number(a?.lastAccessed)||0));
      t.asleep=!!(a?.discarded||a?.frozen);
      sortInfo(t,l,all['activity:'+t.id]);
    }
    const alive=new Set(list.map(a=>a.id));
    for(const k of recents.keys())if(!alive.has(k))recents.delete(k);
    nativeStart(prefs.native);
    for(const t of nativeRows){
      const id='c'+t.uuid;
      list.push({id,kind:'codex',uuid:t.uuid,title:t.name||('Codex · '+t.uuid.slice(-6)),
        state:t.state,when:t.when,activity:t.activity||t.when,unread:['done','check'].includes(t.state)&&all['seen:'+id]!==t.when});
    }
    const remember={};
    for(const t of list)if(t.kind==='codex'){
      const row=nativeRows.find(a=>a.uuid===t.uuid);
      t.sentAt=row?.sentAt;sortInfo(t,l);
      if(t.sentAt>validTime(l[stampKey(t.id)]))remember[stampKey(t.id)]=t.sentAt;
    }
    if(Object.keys(remember).length)L.set(remember).catch(()=>{});
    const board=all.board14||l.blinkPins17||{};
    const migrating=!!all.board14&&!l.blinkPins17;
    paint({prefs,list,drafts,status,board,migrating});
    if(legacyReceipts&&list.some(t=>t.kind==='web'&&t.unread))legacyReceipts.scan();
  }
  function save(id,text,title){
    const k='draft:'+id;
    return text?S.set({[k]:{text,title,when:Date.now()}}):S.remove(k);
  }
  function read(t){
    return t.kind==='web'?invoke('read',{...tref(t),when:t.when}):S.set({['seen:'+t.id]:t.when});
  }
  function tref(t){return {id:t.id,tab:t.tab}}
  async function saveBoard(board14){
    const stars=board14.stars.map(B.stable).filter(Boolean);
    await Promise.all([S.set({board14}),L.set({blinkPins17:{limit:board14.limit,stars}})]);
  }
  async function focusConversation(id){
    const win=await chrome.windows.get(id);
    await chrome.windows.update(id,{focused:true,...(win.state==='minimized'?{state:'normal'}:{})});
  }
  async function openConversation(t,replay){
    const stable=B.stable(t.id),missing={status:'changed'};
    if(stable.startsWith('c')){
      const uuid=stable.slice(1);
      if(!machine||!nativeRows.some(v=>v.uuid===uuid)&&!t.pinned)return missing;
      const a=document.createElement('a');a.href='codex://threads/'+uuid;
      document.body.append(a);a.click();a.remove();
      // Launching a protocol does not prove the user saw the result.
      return {status:'codex',id:t.id};
    }
    if(!chrome.tabs.update||!chrome.windows?.get){
      if(t.kind!=='web')return missing;
      const status=await invoke('visit',tref(t));
      return {status,id:status==='ok'?t.id:null};
    }
    const id=Number(/^w(\d+)@/.exec(t.id)?.[1]);
    let tab=id?await chrome.tabs.get(id).catch(()=>null):null;
    const path=t.path||stable.slice(2);
    const same=a=>a&&!a.incognito&&path&&B.route(a.url)===path&&(!a.pendingUrl||B.route(a.pendingUrl)===path);
    if(!same(tab)){
      if(!stable.startsWith('w@')||(!replay&&!t.pinned))return missing;
      const chats=(await chrome.tabs.query({url:B.base+'*'})).filter(x=>!x.incognito);
      const found=chats.find(same);
      if(found)tab=found;
      else{
        // A closed tab is skipped during replay. For same-tab navigation,
        // recover the earlier route separately so no draft is overwritten.
        if(!t.pinned&&(!tab||tab.incognito||!B.route(tab.url)))return missing;
        const normal=await chrome.windows.getLastFocused({windowTypes:['normal']}).catch(()=>null);
        if(!normal||normal.incognito||normal.type!=='normal')return missing;
        const url=B.base.slice(0,-1)+stable.slice(2);
        const made=await chrome.tabs.create({windowId:normal.id,url,active:true});
        await focusConversation(normal.id);
        return {status:'ok',id:B.key(made.id,stable.slice(2))};
      }
    }
    const verified=await chrome.tabs.get(tab.id).catch(()=>null);
    if(!same(verified))return missing;
    await chrome.tabs.update(tab.id,{active:true});
    await focusConversation(verified.windowId);
    legacyReceipts?.run(tab.id);
    return {status:'ok',id:B.key(tab.id,path)};
  }
  async function set(k,value){
    const key={native:'nativeMessaging',alerts:'notifications'}[k];
    if(key&&value&&!await chrome.permissions.request({permissions:[key]}))return false;
    const result=await invoke('prefsSet',{delta:{[k]:!!value}});
    if(key&&!value)await chrome.permissions.remove({permissions:[key]}).catch(()=>{});
    return result==='ok';
  }
  async function start(render,pick){
    paint=render;choose=pick;
    // Keep at most 160 local send timestamps. Conversation bodies never enter
    // this index. Preserve the newest timestamps across browser restarts.
    if(L.remove)L.get(null).then(v=>{
      const old=Object.keys(v).filter(k=>k.startsWith('sent18:')).sort((a,b)=>v[b]-v[a]).slice(160);
      if(old.length)return L.remove(old);
    }).catch(()=>{});
    // During an in-place upgrade the old service worker may still be loaded.
    if(chrome.windows?.get&&chrome.tabs.update&&await invoke('visibility17').catch(()=>null)!=='ok17')
      legacyReceipts=BlinkReceipts(B,async id=>(await S.get('tab:'+id))['tab:'+id],read);
    chrome.storage.onChanged.addListener((changes,area)=>{
      const keys=Object.keys(changes);
      if(area==='local'&&keys.every(k=>k==='blinkKeyMode'||k==='blinkAutoHide'||k==='blinkPins17'||k==='napAuto18'||k==='napStats18'))return;
      if(area==='session'&&keys.every(k=>k.startsWith('draft:')||k==='win'||k==='login19'||k==='board14'||k==='trail17'||k==='trail18'))return;
      refresh();
    });
    chrome.tabs.onActivated?.addListener(({tabId})=>{
      track(tabId);
      S.get('tab:'+tabId).then(items=>{const t=items['tab:'+tabId];if(t){bump(t.id);refresh()}}).catch(()=>{});
    });
    chrome.tabs.onUpdated?.addListener((id,change,tab)=>{
      if(change.status==='loading')observed.delete(id);
      if(tab.active&&(change.url||change.status==='complete'))track(id);
    });
    chrome.tabs.onRemoved?.addListener(id=>observed.delete(id));
    chrome.windows?.onFocusChanged?.addListener(id=>{
      if(id>0)track(null,id);else{frontVersion++;journal.focus(null)}
    });
    chrome.runtime.onMessage.addListener((m,s)=>{
      if(s.id!==chrome.runtime.id)return;
      if(m.op==='select')choose(m.tab);
      if(m.op==='visited18'&&s.tab?.active&&!s.tab.incognito&&s.frameId===0&&B.route(s.url)&&
         typeof m.path==='string'&&B.stable(B.key(s.tab.id,m.path)))track(s.tab.id,null,m.path);
    });
    await refresh();
    await invoke('sync');await refresh();track();
  }
  // Share the already-open Codex pipe if available. A shape-only pipe never
  // requests session data. Only the topmost Blink popup can own this lease.
  let shape=null,hotEvents;
  function armKeys(mod,count,epoch){
    if(!shape?.ready||!shape.keys)return false;
    try{shape.port.postMessage({op:'keys',mod,count,epoch});return true}catch{return false}
  }
  function release(){
    const s=shape;if(!s)return;
    shape=null;clearTimeout(s.timer);hotEvents?.({frame:'gone'});
    if(document.title===s.marker)document.title=s.base;
    s.port.onMessage.removeListener(s.message);
    s.port.onDisconnect.removeListener(s.disconnect);
    try{s.port.postMessage({op:'release'})}catch{}
    if(s.port!==peer)try{s.port.disconnect()}catch{}
  }
  function frameHidden(){
    if(!shape?.ready)return;
    shape.last=null;
    if(shape.hideAware)try{shape.port.postMessage({op:'hidden'})}catch{shape.disconnect()}
  }
  function fit(folded=false,measure=false){
    if(!shape?.ready)return;
    const width=Math.round(innerWidth*devicePixelRatio),height=Math.round(innerHeight*devicePixelRatio);
    if(width<24||height<24||width>8000||height>8000)return;
    const signature=width+'x'+height+'/'+folded;
    if(!measure&&shape.last===signature)return;
    shape.last=signature;
    const m={op:'fit',width,height,folded};
    try{shape.port.postMessage(m)}catch{shape.disconnect()}
  }
  function frame(status){
    if(shape||!chrome.runtime.connectNative)return;
    const nonce=crypto.randomUUID().replaceAll('-','').slice(0,24);
    let port;
    try{port=peer||chrome.runtime.connectNative('world.this_is_my.blink')}catch{return status('error')}
    const s=shape={port,base:document.title,marker:'Blink · 一瞬 ['+nonce+']',ready:false};
    const fail=()=>{if(shape===s){release();status('error')}};
    s.disconnect=()=>{void chrome.runtime.lastError;fail()};
    s.message=m=>{
      if(s!==shape||!m.frame)return;
      if(m.frame==='key'||m.frame==='keys'){if(s.ready&&s.keys)hotEvents?.(m);return}
      if(m.frame==='error')return fail();
      if(m.frame==='skip')s.last=null;
      if(m.frame==='ready'){
        clearTimeout(s.timer);s.ready=true;s.keys=m.keys===true;s.hideAware=m.hideAware===true;
        if(document.title===s.marker)document.title=s.base;
      }
      status(m.frame);if(m.frame==='ready')hotEvents?.({frame:s.keys?'ready':'legacy',quick:m.quick===true,numpad:m.numpad===true,trail:m.trail===true});
    };
    port.onMessage.addListener(s.message);
    port.onDisconnect.addListener(s.disconnect);
    document.title=s.marker;
    s.timer=setTimeout(fail,6000);
    try{port.postMessage({op:'frame',version:1,nonce})}catch{fail()}
  }
  async function pin(on,passive=false){
    const permission={permissions:['nativeMessaging']};
    if(!await chrome.permissions.contains(permission)&&(passive||!await chrome.permissions.request(permission)))return 'denied';
    const nonce=crypto.randomUUID().replaceAll('-','').slice(0,24),orig=document.title;
    try{
      document.title='Blink · 一瞬 ['+nonce+']';
      const result=await chrome.runtime.sendNativeMessage('world.this_is_my.blink',{op:'pin',version:1,on,nonce});
      return result?.ok&&result.pinned===on?'ok':result?.reason||'window';
    }catch{return 'missing'}finally{document.title=orig}
  }
  function last(t){
    if(t.kind!=='codex')return BlinkRelay.read(t);
    const port=peer;
    if(!port||!nativeRows.some(a=>a.uuid===t.uuid))return Promise.resolve({status:'changed'});
    const request=crypto.randomUUID().replaceAll('-','').slice(0,24);
    return new Promise(resolve=>{
      const finish=v=>{clearTimeout(timer);port.onMessage.removeListener(receive);resolve(v)};
      const receive=m=>{if(m.request===request)finish(port===peer?m.result:{status:'changed'})};
      const timer=setTimeout(()=>finish({status:'wait'}),4000);
      port.onMessage.addListener(receive);
      try{port.postMessage({op:'answer',uuid:t.uuid,request})}catch{finish({status:'wait'})}
    });
  }
  async function sent(t){
    const a=Date.now(),stable=B.stable(t.id);
    bump(t.id,a);
    await S.set({['activity:'+t.id]:a});
    if(stable&&L.set)await L.set({[stampKey(t.id)]:a}).catch(()=>{});
    await read(t);
  }
  return {start,save,armKeys,onHotkey:fn=>{hotEvents=fn},
    autoHide:async()=>(await L.get('blinkAutoHide')).blinkAutoHide===true,
    storeAutoHide:on=>L.set({blinkAutoHide:on===true}),
    keyMode:async()=>(await L.get('blinkKeyMode')).blinkKeyMode,
    storeKeyMode:mode=>L.set({blinkKeyMode:mode}),
    focusWidget:async()=>{
      const w=await chrome.windows.getCurrent();
      if(shape?.ready&&w?.type==='popup'&&(!w.focused||w.state==='minimized'))
        await chrome.windows.update(w.id,{focused:true,...(w.state==='minimized'?{state:'normal'}:{})});
    },
    routePreview:journal.preview,onRoute:fn=>{hints=fn},saveBoard,visit:journal.visit,step:journal.step,read,set,pin,frame,fit,frameHidden,release,sent,supported:BlinkRelay.supported,send:BlinkRelay.send,last,inspect:BlinkRelay.inspect,initial:Number(new URLSearchParams(location.search).get('tab'))||null,
    newTab:()=>invoke('new'),measure:t=>invoke('measure',tref(t)),clearClip:t=>invoke('clearClip',tref(t)),
    shortcuts:async()=>Object.fromEntries((await chrome.commands.getAll()).map(v=>[v.name,v.shortcut])),
    async fill(t,text){
      const expires=Date.now()+3300;
      try{
        const cur=await chrome.tabs.get(t.tab);
        if(Blink.route(cur.url)!==t.path ||cur.pendingUrl&&Blink.route(cur.pendingUrl)!==t.path)return 'changed';
        if(cur.discarded || cur.frozen)return 'sleep';
        return await chrome.tabs.sendMessage(t.tab,{op:'fill',path:t.path,text,expires},{frameId:0});
      }catch{return 'manual'}
    }
  };
})();
