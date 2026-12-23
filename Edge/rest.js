'use strict';
// The open Blink panel owns this timer. No persistent service, browser-wide
// settings, tab replacement, reload loop, or lock manipulation.
globalThis.BlinkRest=({api,inspect,rows,pins,protectedNow,enabled,progress=()=>{},pause=ms=>new Promise(r=>setTimeout(r,ms))})=>{
  const threshold=12*60*60*1000,stable=Blink.stable;
  let active=false;
  const latest=(t,a)=>Math.max(t.activity||0,t.sentAt||0,Number(a.lastAccessed)||0);
  function skip(t,a){
    if(!t||!a||t.kind!=='web'||!Number.isInteger(t.tab)||t.tab<=0||t.tab!==a.id||t.id!==Blink.key(t.tab,t.path)||
       !stable(t.id)||Blink.route(a.url)!==t.path||a.incognito||a.pendingUrl)return 'unknown';
    if(a.discarded)return 'asleep';
    if(a.active!==false||a.pinned||a.audible||a.autoDiscardable===false||a.frozen||a.status!=='complete'||
       t.asleep||t.state!=='idle'||!t.ready||t.unread||protectedNow(t)||pins().some(id=>stable(id)===stable(t.id)))return 'protected';
    const when=latest(t,a);
    if(!Number.isFinite(when)||when<=0||!Number.isFinite(a.lastAccessed)||a.lastAccessed<=0)return 'unknown';
    if(Date.now()-when<threshold)return 'recent';
    return '';
  }
  function proof(r){
    return r?.status==='ok'&&!!r.document&&r.user&&r.answer&&r.form&&r.blank&&r.running===false&&r.extras===false&&
      r.locked===false&&r.restSafe===true;
  }
  async function recheck(t,initial){
    const k='tab:'+t.tab;
    const [session,local,a]=await Promise.all([api.storage.session.get([k,'draft:'+t.id,'board14']),
      api.storage.local.get(['napAuto18','blinkPins17']),api.tabs.get(t.tab)]);
    const current=rows().find(v=>v.id===t.id),saved=session[k];
    if(!enabled()||local.napAuto18!==true||!current||!saved||saved.id!==t.id||saved.when!==t.when||
       saved.unread||saved.state!=='idle'||!saved.ready||session['draft:'+t.id]?.text||skip(current,a)||
       a.url!==initial.url||a.lastAccessed!==initial.lastAccessed||a.windowId!==initial.windowId)return false;
    return ![...(session.board14?.stars||[]),...(local.blinkPins17?.stars||[])].some(id=>stable(id)===stable(t.id));
  }
  async function apply(t,initial,issued){
    if(!await recheck(t,initial))return 'protected';
    const first=await inspect(t);
    if(!proof(first))return 'unsafe';
    await pause(230);
    if(!await recheck(t,initial))return 'protected';
    const second=await inspect(t);
    if(!proof(second)||second.document!==first.document)return 'unsafe';
    if(!await recheck(t,initial))return 'protected';
    // Always supply an explicit, freshly checked positive id. Never use
    // automatic tab selection even if the conversation just vanished.
    const request={id:t.tab,path:t.path,windowId:initial.windowId,index:initial.index};
    issued.push(request);
    try{
      const result=await api.tabs.discard(t.tab);
      if(Number.isInteger(result?.id))request.returned=result.id;
    }catch{/* A response can be lost when the old document goes away. */}
    return 'issued';
  }
  // Some browsers replace a tab or settle the discarded flag after the API
  // promise resolves. Reconcile by window and chat, never repeat a discard.
  function audit(before,after,issued){
    const known=new Set(before.map(a=>a.id));
    const claimed=new Set();
    let count=0;
    for(const r of issued){
      const match=a=>!a.incognito&&a.windowId===r.windowId&&Blink.route(a.url)===r.path;
      const sleeping=after.filter(a=>match(a)&&a.discarded===true&&!claimed.has(a.id));
      let hit=sleeping.find(a=>a.id===r.id);
      if(!hit)hit=sleeping.find(a=>a.id===r.returned&&!known.has(a.id));
      if(!hit&&Number.isInteger(r.index)&&!after.some(a=>a.id===r.id)&&before.filter(match).length===after.filter(match).length)
        hit=sleeping.find(a=>!known.has(a.id)&&a.index===r.index);
      if(hit){claimed.add(hit.id);count++}
    }
    return count;
  }
  async function run(){
    if(active||!enabled()||!api.tabs?.discard)return;
    active=true;
    const stats={verified:true,at:Date.now(),total:0,asleep:0,protected:0,recent:0,unknown:0,unsafe:0,failed:0,done:0,queued:0,busy:true};
    try{
      const tabs=await api.tabs.query({url:Blink.base+'*'}),byId=new Map(rows().map(t=>[t.tab,t])),work=[],issued=[];
      stats.total=tabs.length;
      for(const a of tabs){
        const t=byId.get(a.id),why=skip(t,a);
        if(why)stats[why]++;else work.push({t,a});
      }
      work.sort((x,y)=>latest(x.t,x.a)-latest(y.t,y.a));stats.queued=work.length;
      progress({...stats});
      for(const {t,a} of work){
        if(!enabled())break;
        let outcome='unknown';
        try{outcome=await apply(t,a,issued)}catch{}
        if(outcome!=='issued')stats[outcome]++;
        stats.queued--;progress({...stats});
        if(stats.queued)await pause(outcome==='issued'?750:120);
      }
      if(issued.length){
        for(const wait of [320,900,1800]){
          await pause(wait);
          const after=await api.tabs.query({url:Blink.base+'*'});
          stats.done=audit(tabs,after,issued);
          if(stats.done===issued.length)break;
        }
        stats.failed=issued.length-stats.done;
      }
    }finally{active=false}
    stats.busy=false;stats.at=Date.now();progress({...stats});
    return stats;
  }
  return {run,skip,get active(){return active}};
};
