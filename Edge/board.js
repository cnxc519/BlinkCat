'use strict';
// Live overview of the extension's existing state. Painting and ticking never
// request transcripts, access other tabs, or acknowledge an unread conversation.
globalThis.BlinkBoard=({$,icon,title,hasDraft,choose,open,notice,all,create})=>{
  const feed=$('#watchRows'),shell=$('#watch'),body=document.body;
  let stars=[],limit=5,loaded=false,tasks=[],shown=new Map(),rendered=[],held=false;
  let announce=()=>{},enabled=false,frozen=[];
  let until=0,retry,focusId=null,opened=false,active=false;
  const timers=new Map();
  const name=t=>t.kind==='codex'?'Codex':'ChatGPT';
  const clock=n=>{const d=new Date(n);return n?pad(d.getHours())+':'+pad(d.getMinutes()):'—'};
  const pad=n=>String(n).padStart(2,'0');
  const elapsed=(started,now)=>{
    const n=Math.max(0,Math.floor((now-started)/1000));
    return (n>=3600?Math.floor(n/3600)+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60);
  };
  const live=t=>t.state==='run'&&!t.asleep;
  const warm=(t,now)=>t.kind==='codex'&&t.state==='unknown'&&(t.activity||t.when)>0&&now-(t.activity||t.when)<90000;
  const identity=id=>Blink.stable(id)||id;
  const spotted=t=>stars.some(k=>identity(k)===identity(t.id));
  const lookup=id=>shown.get(id)||tasks.find(t=>identity(t.id)===identity(id));
  function pinFor(id){
    const t=lookup(id);
    if(t)return {...t,pinned:true};
    const key=Blink.stable(id);
    if(key.startsWith('w@'))return {id:key,kind:'web',path:key.slice(2),pinned:true};
    if(key.startsWith('c'))return {id:key,kind:'codex',uuid:key.slice(1),pinned:true};
    return null;
  }
  const set=(node,s)=>{if(node.textContent!==s)node.textContent=s};
  function persist(){
    IO.saveBoard?.({limit,stars:[...stars]}).catch(()=>notice('本次已生效，暂时无法记住首页设置。',true));
  }
  function setStar(button,t){
    const on=spotted(t);
    button.setAttribute('aria-pressed',String(on));
    button.title=on?'取消首页常看':'设为首页常看';
    button.setAttribute('aria-label',button.title+' · '+title(t));
  }
  function toggle(t){
    const was=spotted(t);
    stars=stars.filter(id=>identity(id)!==identity(t.id));
    if(!was){
      if(stars.length>=48){notice('常看已满，可以在快捷键里整理。',true);return}
      stars.push(t.id);
    }
    persist();
    for(const item of document.querySelectorAll('#list .row')){
      const task=shown.get(item.dataset.id);if(task)setStar(item.querySelector('.favorite'),task);
    }
    render(true);
    if(!was)feed.scrollTop=0;
  }
  function starButton(t){
    const b=document.createElement('button');
    b.className='favorite';b.type='button';b.append(icon('star',15));
    b.onclick=e=>{e.stopPropagation();const current=shown.get(t.id);if(current)toggle(current)};
    setStar(b,t);return b;
  }
  function describe(t,now){
    if(live(t))return ['run',t.kind==='codex'?'运行中':'生成中'];
    if(t.state==='check')return ['check',t.unread?'请检查':'已中断'];
    if(t.unread)return ['fresh',t.kind==='codex'?'已完成':'有回复'];
    if(t.asleep||t.state==='sleep')return ['idle','休眠'];
    if(t.state==='load')return ['load','加载中'];
    if(warm(t,now))return ['warm','刚活跃'];
    if(t.state==='done')return ['idle','已看'];
    if(t.state==='unknown')return ['idle','待确认'];
    return ['idle','空闲'];
  }
  function row(t){
    const n=document.createElement('div');n.className='task';n.dataset.id=t.id;n.setAttribute('role','listitem');
    const pick=document.createElement('button');pick.className='taskPick';
    const mark=document.createElement('span');mark.className='taskApp';
    mark.append(icon(t.kind==='codex'?'term':'chat',15));
    const main=document.createElement('span');main.className='taskName';
    const draft=document.createElement('i');draft.className='taskDraft';draft.title='有草稿';draft.append(icon('pen',11));
    const status=document.createElement('span');status.className='taskState';
    const glyph=document.createElement('i');glyph.className='wave';glyph.setAttribute('aria-hidden','true');
    for(let j=0;j<3;j++)glyph.append(document.createElement('i'));
    const value=document.createElement('span');status.append(glyph,value);
    const num=document.createElement('span');num.className='keyNo';num.setAttribute('aria-hidden','true');
    pick.append(num,mark,main,draft,status);
    const reply=document.createElement('button');reply.className='taskReply';
    reply.append(icon('reply',16));
    const star=starButton(t);n.append(pick,star,reply);
    pick.onclick=e=>{const target=shown.get(t.id);if(target&&e.detail<=1)open(target)};
    reply.onclick=e=>{const target=shown.get(t.id);if(target&&e.detail<=1)choose(target)};
    n.update=(task,now)=>{
      t=task;
      const [key,label]=describe(t,now);
      const display=title(t),source=name(t),selected=opened&&focusId===t.id;
      n.dataset.source=t.kind;n.dataset.state=key;
      n.classList.toggle('chosen',selected);
      const info=source+' · '+label;
      pick.dataset.name='打开原对话 · '+display+'\n'+info+' · '+clock(t.activity||t.when);
      pick.dataset.label='打开原对话 · '+display+' · '+info;
      pick.setAttribute('aria-label',pick.dataset.label);
      reply.setAttribute('aria-expanded',String(selected));
      reply.title=selected?'收起详情':t.kind==='codex'?'在一瞬看进度、写草稿':'在一瞬看进度、回复';
      reply.setAttribute('aria-label',reply.title+' · '+display);
      set(main,display);draft.hidden=!hasDraft(t.id);
      setStar(star,t);
      const timed=key==='run'&&t.when>0;
      set(value,timed?elapsed(t.when,now):label);
      if(timed)pick.dataset.name+=' · 从 '+clock(t.when)+' 开始';
      if(timed)timers.set(n,{value,start:t.when});else timers.delete(n);
    };
    return n;
  }
  // The full list is already ordered by the last confirmed user message.
  // Reserve stars first. Avoid assigning two shortcuts to copies of one chat.
  function order(){
    const pinned=stars.map(lookup).filter(Boolean),seen=new Set(pinned.map(t=>identity(t.id)));
    return [...pinned,...tasks.filter(t=>{
      const id=identity(t.id);if(seen.has(id))return false;seen.add(id);return true;
    })];
  }
  function render(force=false){
    const now=Date.now();
    clearTimeout(retry);
    const count=tasks.filter(live).length;
    set($('#runNumber'),String(count));set($('#allNumber'),String(tasks.length));
    $('#switcher').classList.toggle('hasRun',count>0);
    if(!active){showOverflow();return}
    const available=order().length;
    if(!force&&rendered.length&&(held||until>now)){
      for(const r of feed.querySelectorAll('.task')){const t=shown.get(r.dataset.id);if(t)r.update(t,now)}
      showOverflow();
      retry=setTimeout(()=>render(),held?400:Math.max(40,until-now+30));return;
    }
    const sorted=order(now);
    rendered=sorted.map(t=>t.id);
    const cells=opened?Math.min(limit,3):limit;
    shell.style.setProperty('--watch-count',Math.max(1,Math.min(cells,available)));
    $('#watchEmpty').hidden=!!available;feed.hidden=!available;
    const priorTop=feed.scrollTop;
    const old=new Map([...feed.children].map(r=>[r.dataset.id,r]));
    sorted.forEach((t,i)=>{
      const r=old.get(t.id)||row(t);r.update(t,now);
      if(feed.children[i]!==r)feed.insertBefore(r,feed.children[i]||null);
      old.delete(t.id);
    });
    for(const r of old.values()){timers.delete(r);r.remove()}
    showOverflow();
    feed.scrollTop=priorTop;
    for(const b of $('#watchSize').children)b.setAttribute('aria-pressed',String(Number(b.dataset.cap)===limit));
  }
  function showOverflow(){
    const first=feed.firstElementChild;
    if(!enabled){frozen=[];set($('#extraLive'),'');announce([]);return}
    const height=first?.offsetHeight||38;
    const index=Math.max(0,Math.round(feed.scrollTop/height));
    const cells=opened?Math.min(3,limit):limit;
    const visible=new Set(rendered.slice(index,index+cells));
    // Scroll and completion events never change a number, even in the
    // reader or while folded. A newly confirmed send is the one exception.
    const fixed=stars.slice(0,7);
    const sorted=order();
    frozen=sorted.filter(t=>!spotted(t)).slice(0,Math.max(0,limit-fixed.length)).map(t=>t.id);
    const slots=fixed.map(id=>({id:identity(id),task:pinFor(id),fixed:true}));
    for(const id of frozen){
      if(slots.length>=7)break;
      slots.push({id,task:spotted({id})?null:shown.get(id)});
    }
    if(!active){set($('#extraLive'),'');announce(slots);return}
    for(const r of feed.children){
      const b=r.querySelector('.taskPick'),num=r.querySelector('.keyNo');
      const id=r.dataset.id,idx=slots.findIndex(s=>s.task?.id===id);
      if(idx>=0)slots[idx].button=b;
      set(num,idx>=0?String(idx+1):'');
      if(idx<0){b.setAttribute('aria-label',b.dataset.label);b.title=b.dataset.name;b.removeAttribute('aria-keyshortcuts');b.classList.remove('keyLive')}
    }
    announce(slots);
    const other=sorted.filter(t=>live(t)&&!visible.has(t.id)).length;
    set($('#extraLive'),other?'另有 '+other+' 条进行中':'');
  }
  feed.addEventListener('scroll',showOverflow,{passive:true});
  function update(data,widget,selected){
    const now=Date.now();
    tasks=data.list;shown=new Map(tasks.map(t=>[t.id,t]));
    if(!loaded){
      const prefs=data.board;
      if(prefs){
        if([3,5,7].includes(prefs.limit))limit=prefs.limit;
        if(Array.isArray(prefs.stars)){
          const used=new Set();
          stars=prefs.stars.filter(k=>{
            if(typeof k!=='string'||used.has(identity(k))||(!Blink.stable(k)&&!shown.has(k)))return false;
            used.add(identity(k));return true;
          }).slice(0,48);
          if(data.migrating){
            // Old favourites of closed tabs were invisible. Honour the shortcut
            // that was actually displayed at the time of the upgrade.
            stars.sort((a,b)=>Number(shown.has(b))-Number(shown.has(a)));persist();
          }
        }
      }
      if(prefs||data.list.length)loaded=true;
    }
    const before=opened,prevId=focusId,was=active;
    focusId=selected;opened=!!widget?.detail;
    enabled=!!widget?.active;
    active=enabled&&!widget.drawer&&!widget.tucked&&!document.hidden;
    const changed=before!==opened||was!==active||opened&&prevId!==focusId;
    render(changed);
    // The separate detail title identifies the chosen conversation. Do not
    // scroll running slots away when a lower unread item becomes read.
    if(changed&&active){feed.scrollTop=0;showOverflow()}
  }
  $('#watchSize').onclick=e=>{
    const next=Number(e.target.closest('button')?.dataset.cap);
    if(![3,5,7].includes(next))return;
    limit=next;persist();render(true);feed.scrollTop=0;
  };
  $('#allFromHome').onclick=()=>all('all');
  $('#extraLive').onclick=()=>all('run');
  $('#emptyCreate').onclick=create;
  feed.addEventListener('pointermove',()=>{until=Date.now()+850},{passive:true});
  feed.addEventListener('pointerdown',()=>{held=true;until=Date.now()+500},{passive:true});
  const end=()=>{held=false};
  for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,end);
  feed.addEventListener('pointerleave',()=>{until=0;if(retry&&!held)render()});
  let check=0;
  setInterval(()=>{
    if(!active||document.hidden)return;
    const now=Date.now();
    for(const [n,{value,start}] of timers)if(n.isConnected)set(value,elapsed(start,now));
    if(now-check>=5000){
      check=now;
      if([...feed.querySelectorAll('[data-state=warm]')].some(n=>!warm(shown.get(n.dataset.id)||{},now)))render();
    }
  },1000);
  function draft(id){
    const r=[...feed.children].find(el=>el.dataset.id===id);
    if(r)r.querySelector('.taskDraft').hidden=!hasDraft(id);
  }
  function pins(){return stars.map((id,i)=>{
    const t=lookup(id);
    return {id,name:t?title(t):(id.startsWith('c')?'Codex':'网页')+' · 未打开 '+id.slice(-6)};
  })}
  function editPin(id,up){
    const i=stars.indexOf(id);if(i<0)return;
    if(up&&i)[stars[i-1],stars[i]]=[stars[i],stars[i-1]];
    if(!up)stars.splice(i,1);
    persist();render(true);
    for(const row of document.querySelectorAll('#list .row')){
      const t=shown.get(row.dataset.id);if(t)setStar(row.querySelector('.favorite'),t);
    }
  }
  function routeNames(){
    const {back,forward}=IO.routePreview?.()||{};
    const label=id=>{const t=id&&lookup(id);return t?title(t):id?'先前对话':''};
    return [label(back),label(forward)];
  }
  return {routeNames,pins,editPin,update,setStar,starButton,live,draft,onSlots:fn=>{announce=fn;showOverflow()},sync:showOverflow};
};
