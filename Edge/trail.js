'use strict';
// A brief stop is provisional. Back while still there uses it as the origin,
// but passing straight through it does not leave a step on the return path.
globalThis.BlinkTrail=({load,save,open,dwell=1200,changed=()=>{}})=>{
  const key=id=>Blink.stable(id);
  let log=[],at=-1,busy=false,pending=null,alarm;
  let queue=Promise.resolve().then(load).then(data=>{
    if(!data||!Array.isArray(data.log)||data.log.length>80||!Number.isInteger(data.at)||data.at<0||data.at>=data.log.length)return;
    if(!data.log.every(x=>x&&typeof x.id==='string'&&key(x.id)))return;
    log=data.log.map(({id})=>({id}));at=data.at;
  }).catch(()=>{});
  function ordered(fn){
    const next=queue.then(fn);queue=next.catch(()=>{});return next;
  }
  function preview(){
    return {back:pending?log[at]?.id:log[at-1]?.id,forward:pending?undefined:log[at+1]?.id};
  }
  function commit(){
    changed(preview());
    return Promise.resolve(save({log:log.map(({id})=>({id})),at})).catch(()=>{});
  }
  function cancel(){
    if(!pending)return;
    clearTimeout(alarm);pending=null;changed(preview());
  }
  function remember(id){
    if(!key(id))return;
    cancel();
    if(key(log[at]?.id)===key(id)){
      if(log[at].id===id)return;
      log[at]={id};
    }else{
      log=log.slice(0,at+1);log.push({id});if(log.length>80)log.shift();at=log.length-1;
    }
    return commit();
  }
  function provisional(id){
    if(!key(id)){cancel();return}
    if(at===-1||key(log[at]?.id)===key(id)||!dwell)return remember(id);
    if(pending?.id===id)return;
    cancel();
    const token=pending={id,started:Date.now()};changed(preview());
    alarm=setTimeout(()=>ordered(()=>{if(pending===token)return remember(id)}),dwell);
  }
  function finishStop(){
    if(pending&&Date.now()-pending.started>=dwell)return remember(pending.id);
    cancel();
  }
  function focus(id){
    if(busy)return;
    return ordered(async()=>{
      // Moving into the desktop client blurs Edge before the native
      // title probe can identify it. Keep an intentional Codex launch.
      if(!id&&pending?.id.startsWith('c'))return;
      if(id!==pending?.id)await finishStop();
      return provisional(id);
    });
  }
  function record(id){
    if(busy)return;
    return ordered(()=>remember(id));
  }
  function visit(t){
    return ordered(async()=>{
      busy=true;
      try{
        await finishStop();
        const out=await open(t,false);
        if(out.id)await provisional(out.id);
        return out.status;
      }finally{busy=false}
    });
  }
  function step(delta){
    return ordered(async()=>{
      if(delta!==1&&delta!==-1)return 'bad';
      busy=true;
      try{
        if(pending)await remember(pending.id);
        for(let i=at+delta;i>=0&&i<log.length;i+=delta){
          if(key(log[i].id)===key(log[at]?.id))continue;
          const out=await open(log[i],true);
          if(out.status==='changed')continue;
          if(out.id&&key(out.id)===key(log[i].id)){
            at=i;log[i]={id:out.id};await commit();
          }
          return out.status;
        }
        return 'end';
      }finally{busy=false}
    });
  }
  return {visit,record,focus,preview,step};
};
