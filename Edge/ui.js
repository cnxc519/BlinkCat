'use strict';
(()=>{
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const paths={
  leaf:'M20.5 3.5c-2.8 2-6.4 1.4-10.5 2.7C4.5 8 3.1 13.7 6.9 17.3c3.1 3 8.3 2.2 10.9-1.6 2.4-3.4 2.3-8.1 2.7-12.2ZM3 21c2.7-5.6 6.6-8.2 11.6-11.2',
  photo:'M6 3.5h12a2.5 2.5 0 0 1 2.5 2.5v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5ZM4 17l5-5 3.5 3.5 3-3 5 5M16.5 8A1.5 1.5 0 1 1 13.5 8a1.5 1.5 0 1 1 3 0Z',
  keyboard:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9h.3m3.5 0h.3m3.5 0h.3m3.5 0h.3M6 12h.3m3.5 0h.3m3.5 0h.3m3.5 0h.3M9 15.5h6',
  star:'M12 2.7l2.9 6 6.7.9-4.9 4.7 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.6-4.9-4.7 6.7-.9Z',
  send:'M4 12 12 4l8 8M12 4v16',
  pin:'M8 3h8m-7 0v6l-4 4v2h14v-2l-4-4V3m-3 12v6',
  menu:'M4 6h16M4 12h16M4 18h16',
  minus:'M5 12h14',unfold:'M5 12h14M12 5v14',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  plus:'M5 12h14M12 5v14',x:'M6 6l12 12M18 6 6 18',
  tune:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  pen:'m15 5 4 4M4 20l4.5-1L21 6.5 17.5 3 5 15.5 4 20ZM12 20h8',
  reply:'M19 15v1a3 3 0 0 1-3 3H9l-5 3v-4a3 3 0 0 1-1-2V7a3 3 0 0 1 3-3h6M10 11l8.5-8.5 3 3L13 14l-4 1 1-4Zm6-6 3 3',
  up:'M5 19 19 5M6 5h13v13',chevron:'m9 6 6 6-6 6',
  copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 15q-1 0-1-2V5q0-2 2-2h8q2 0 2 1',
  next:'M4 12h12m-6-6 6 6-6 6M20 5v14',arrow:'M4 12h16m-7-7 7 7-7 7',
  repeat:'M20 12a8 8 0 1 1-2.5-5.8L20 9M20 3v6h-6',
  pulse:'M2 12h5l3-8 4 16 3-8h5',files:'M3 9v10q0 2 2 2h12M9 3h6l5 5v7q0 2-2 2H9q-2 0-2-2V5q0-2 2-2ZM14 3v6h6',
  bookmark:'M5 5q0-2 2-2h10q2 0 2 2v16l-7-4-7 4V5Z',
  chat:'M20 11c0 5-3 8-8 8q-2 0-4-.7L3 20l1.5-5.1C2 9 6 4 12 4c5 0 8 3 8 7ZM8 10h8M8 14h5',
  term:'m5 7 5 5-5 5m7 0h7',
  music:'M10 17V6l10-2v11M10 10l10-2M10 17c0 4-7 5-7 1s7-5 7-1ZM20 15c0 4-7 5-7 1s7-5 7-1Z',
  book:'M12 6C9 4 6 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-4-1-7-1-10 1Zm0 0v14',
  network:'M14 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM12 7v4H6v5m6-5h6v5',
  dots:'M6 7h12M6 12h12M6 17h7'
 };
 function icon(name,size=16){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   for(const [k,v] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.85,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))svg.setAttribute(k,v);
   const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',paths[name]);svg.append(p);return svg;
 }
 $$('[data-i]').forEach(el=>el.append(icon(el.dataset.i,el.closest('.icon')?20:el.closest('#jump')?13:16)));
 const el=(tag,cl,txt)=>{const a=document.createElement(tag);if(cl)a.className=cl;if(txt!==undefined)a.textContent=txt;return a};
 const btn=(text,act,cl)=>{const a=el('button',cl,text);a.type='button';a.onclick=act;return a};
 const D=$('#draft'), modal=$('#modal'), box=$('#dialogBody');
 const login=!IO.demo&&location.search==='?login=1';
 let data={prefs:{},list:[],drafts:{},status:''}, filter='all', chosen=null, initial=(!IO.demo&&Number(sessionStorage.getItem('blinkPickTab')))||IO.initial,
   pending=null, sending=false, focused=login, noteTimer, saved=true, rev=0;
 const drafts={}, local=new Set();
 let widget,flight=null,clicked=null,manualPeek=null,requestNumber=0;
 const recentTime=t=>Number(t.sentAt||t.initialAt||t.activity||t.when)||0;
 const uncertain=new Map();
 const reader=$('#reader'),answer=$('#response');
 let readTarget=null;
 function closeRead(){
   if(readTarget||!reader.hidden)requestNumber++;
   readTarget=null;reader.hidden=true;answer.textContent='';
   document.body.classList.remove('reading');
 }
 function readingFor(t){
   return !!readTarget&&readTarget.id===t?.id;
 }
 $('#shrink').onclick=()=>{closeRead();composer()};
 $('#recheck').onclick=()=>latest(true);
 $('#clipReply').onclick=()=>{if(readingFor(current())&&!$('#clipReply').disabled)copy(answer.textContent)};
 $('#last').prepend(icon('chat',16));
 $('#last').append(icon('chevron',14));
 function byRecent(a,b){return (b.sentAt||0)-(a.sentAt||0)||recentTime(b)-recentTime(a)||(b.tab||0)-(a.tab||0)||a.id.localeCompare(b.id)}
 const current=()=>data.list.find(t=>t.id===chosen);
 const key=()=>chosen||'scratch';
 const photos=BlinkPictures({$,key,current,notice,show,icon,busy:()=>!!flight||sending,
   change:()=>{cancel();typing();refresh()},onDraft:()=>{cancel();composer()}});
 const hasDraft=(id=key())=>!!(drafts[id]?.text||photos.get(id).length);
 const signature=(text,id=key())=>JSON.stringify([text,photos.stamp(id)]);
 const stateOf=t=>t.unread&&t.state!=='check'?'done':t.state;
 const labels={run:'生成中',idle:'就绪',load:'加载中',check:'请检查',done:'有更新',sleep:'已休眠',unknown:'待识别'};
 function notice(msg,bad=false,stay=false){
   clearTimeout(noteTimer);const node=$('#note');node.hidden=!msg;
   node.textContent=msg;node.classList.toggle('bad',bad);
   if(!stay)noteTimer=setTimeout(()=>{node.hidden=true},4800);
 }
 function cancel(msg=''){
   if(!pending)return;
   clearTimeout(pending.timer);pending=null;notice(msg);composer();
 }
 function record(id,text,title){
   const n=++rev;local.add(id);
   if(text||photos.get(id).length)drafts[id]={title,text,when:Date.now()};else delete drafts[id];
   IO.save(id,text,title).then(()=>{if(n===rev){saved=true;composer()}}).catch(()=>{
     saved=false;composer();notice('暂存失败，关闭前请复制草稿。',true,true);
   });
 }
 function typing(){
   cancel();saved=false;
   record(key(),D.value,current()?.title||drafts[key()]?.title||'临时草稿');
   composer();
   board.draft(chosen);
   const line=[...$('#list').children].find(n=>n.dataset.id===chosen);
   if(line&&current())line.querySelector('.sub').textContent=stamp(current());
 }
 function select(t,focus=false){
   initial=null;
   if(chosen!==(t?.id||null)){
     if(flight)flight.cancelled=true;
     requestNumber++;manualPeek=null;closeRead();
     cancel();if(!login||chosen||focus)notice('');chosen=t?.id||null;D.value=drafts[key()]?.text||'';
   }
   if(!IO.demo){
     if(t?.kind==='web')sessionStorage.setItem('blinkPickTab',String(t.tab));
     else sessionStorage.removeItem('blinkPickTab');
   }
   if((!widget?.active||widget.detail)&&(focus || (!focused&&!IO.demo))){
     D.focus({preventScroll:true});focused=true;
     D.setSelectionRange(D.value.length,D.value.length);
   }
   refresh();
   IO.selected?.(t);
   const item=[...$('#list').children].find(n=>n.dataset.id===chosen);
   if(item)item.scrollIntoView({block:'nearest'});
 }
 function update(v){
   v.list=v.list.slice().sort(byRecent);data=v;
   if(readTarget&&!readingFor(current()))closeRead();
   if(readTarget&&!readTarget.wait&&current()?.state==='run'&&current().when!==readTarget.when)
     $('#readSource').textContent='新一轮生成中，点刷新';
   if(readTarget&&!readTarget.wait&&current()?.unread&&current().when!==readTarget.when)
     $('#readSource').textContent='有新回复，点右侧刷新';
   if(manualPeek&&(!current()||current().id!==manualPeek.id||current().state==='run'&&!manualPeek.partial||current().unread&&current().when!==manualPeek.when))manualPeek=null;
   for(const [k,item] of Object.entries(v.drafts||{}))if(!local.has(k))drafts[k]=item;
   if(chosen&&!current()){
     cancel();
     if(D.value||photos.get().length){notice('目标已切换，原草稿仍在。可复制或从草稿夹取回。',true,true)}
     else{chosen=null;initial=null;if(widget?.detail)widget.home()}
   }
   if(!chosen && D.value && initial){
     // Preserve a first keystroke even if it arrived before the tab list.
     const early=data.list.find(t=>t.tab===initial);
     if(early){
       initial=null;
       if(!drafts[early.id]){
         chosen=early.id;record(early.id,D.value,early.title);
       }else notice('已留在临时草稿，原对话也有草稿。',false,true);
     }
   }
   if(!chosen&&!D.value){
     if(!initial && drafts.scratch?.text && !data.list.length){D.value=drafts.scratch.text;refresh();return}
     const candidate=data.list.find(t=>t.tab===initial)||data.list[0];
     if(candidate){select(candidate);return}
   }
   refresh();
   if(pending){
     const t=current();
     if(!t||t.id!==pending.id||D.value!==pending.text)cancel('草稿或目标已变，等待已取消。');
     else if(t.ready&&t.state==='idle'&&!modal.open)finish(t);
     else if(t.state!=='load' && t.state!=='idle')cancel('没有找到空闲的输入框，请检查网页。');
   }
 }
 function displayTitle(t){
   if(t?.kind==='web'&&t.path?.endsWith('?temporary-chat=true'))
     return '临时聊天 · #'+String(t.tab).slice(-4);
   if(t?.kind==='web'&&data.list.some(a=>a.id!==t.id&&a.title===t.title))
     return t.title+'  ·  #'+String(t.tab).slice(-4);
   return t.title;
 }
 function composer(){
   const t=current(),web=t?.kind==='web',codex=t?.kind==='codex',missing=chosen&&!t;
   const label=(t?displayTitle(t):'')||(missing?'已离开 · '+(drafts[key()]?.title||'原对话'):'临时草稿');
   $('#detailName').textContent=label;$('#detailName').title=label;
   $('#to').textContent=label;$('#to').title=label;
   $('#jump').hidden=!t;
   const size=[...D.value].length,files=photos.get().length;
   photos.paint();
   const writable=!!(D.value.trim()||files)&&!photos.waiting;
   $('#card').classList.toggle('hasFiles',!!files);
   $('#photo').hidden=!t;
   $('#copy').title=files?'只复制文字':'复制草稿';
   $('#savedCount').textContent='草稿'+(Object.keys(drafts).length?' '+Object.keys(drafts).length:'');
   $('#save').textContent=size?(size+' 字 · '+(saved?'暂存':'写入中')):'本次会话暂存';
   $('#copy').disabled=!D.value;
   D.placeholder=web&&t.state==='load'?'网页还在加载，先写下一句…':codex?'先写草稿，再复制到 Codex…':'想到了就先写在这里…';
   $('#fillText').textContent=sending?'正在核对':pending?'取消等待':codex?'复制并打开':!web?'复制草稿':t.state==='load'?'就绪后填入':t.state==='run'?'生成中':t.state==='sleep'?'先唤醒':'填入网页';
   $('#fill').disabled=!!flight||sending||(!pending&&(!writable||web&&t.state==='run'));
   $('#fill').classList.toggle('pending',!!pending);
   $('#copy').hidden=!t;
   const can=web&&IO.supported(t);
   const mini=!!widget?.active;
   $('#last').hidden=!t;
   $('#lastLabel').textContent=codex?'读 Codex 回复':web&&t.state==='run'?'看进度':'看回复';
   $('#last').title=codex?'仅读取这条主会话最近一轮已写出的回复':'读取本轮可见进度或正式回复，不切换网页';$('#last').disabled=!!flight||sending||!!pending;
   $('#send').hidden=!can;
   $('.measures').classList.toggle('replyable',!!can);
   $('#fill').classList.toggle('sideFill',!!can);
   if(can&&!pending&&!sending&&['idle','run'].includes(t.state))$('#fillText').textContent=mini?'填入':'填入并打开';
   if(files&&codex)$('#fillText').textContent='打开 Codex';
   $('#fill').title=files?(codex?'打开后请手动粘贴图片':'把图片和文字交给原网页并打开，尚未发送'):'Ctrl + Enter 填入并打开网页，仍需手动发送';
   if(files&&web&&!can)$('#fill').disabled=true;
   if(files&&!t)$('#fill').disabled=true;
   const block=uncertain.has(t?.id)&&uncertain.get(t?.id)===signature(D.value);
   const mine=flight?.id===t?.id;
   document.body.classList.toggle('inFlight',!!flight||sending);
   $('#quit').disabled=!!flight||sending||!!pending||!saved||photos.waiting;
   $('#fold').disabled=!!flight||sending;
   $('#recheck').disabled=$('#last').disabled||!!readTarget?.wait;
   $('#miniPreview').disabled=$('#last').disabled;
   $('#card').classList.toggle('written',!!size||!!files);
   $('#card').classList.toggle('hasWeb',!!web);
   $('#send').disabled=!!flight||!!pending||sending||!writable||t?.state==='run'||block;
   $('#sendText').textContent=mine?'核对中':block?'请先核对':t?.state==='run'?'生成中':'后台发送';
   $('#send').setAttribute('aria-label',$('#sendText').textContent);
   $('#send').title=block?'上次结果未知。请先点「打开」核对原网页，避免重复发送。':'向「'+label+'」提交一次，保持当前窗口';
   if(mini){
     const running=data.list.filter(board.live).length;
     const unread=data.list.filter(r=>r.unread).length;
     const badge=$('#parkCount'),count=unread||running;
     badge.textContent=count>9?'9+':count?String(count):'';
     badge.classList.toggle('active',!unread&&!!running);
     $('#wake').title='展开一瞬 · '+running+' 条进行中 · '+unread+' 条待看';
     if(!widget.parked)$('#wake').setAttribute('aria-label',$('#wake').title);
     $('#switcher').title=widget.drawer?'返回挂件':running?'只看进行中 · 按住拖动':'查看全部对话 · 按住拖动';
     $('#switcher').setAttribute('aria-label',widget.drawer?'返回挂件':'进行中 '+running);
     const latest=manualPeek?.id===t?.id&&manualPeek?.text||t?.snippet||t?.clip;
     $('#miniPreview').hidden=!t||!latest||readingFor(t)||t.state==='run'&&manualPeek?.id!==t.id;
     $('#miniPreview span').textContent=latest?(t.state==='run'?(manualPeek?.partial?'生成中 · ':'上一条 · '):latest===t.clip?'选段 · ':'')+latest.slice(0,240):'';
     $('#last').hidden=!t||!$('#miniPreview').hidden||readingFor(t);
     $('#jump span').textContent=codex?'打开 Codex':'原网页';
     $('#save').textContent=files?files+' 张图':size?size+' 字'+(!saved?' · 暂存中':''):'';
     if(files&&web)D.placeholder='补充一句，或直接发图…';
     else if(web&&t.state!=='load')D.placeholder=t.state==='run'?'等回复时，先写下一句…':'回一句…';
     else if(codex)D.placeholder='写给 Codex 的草稿…';
   }else{
     if(files)$('#save').textContent=files+' 张图';
     $('#jump span').textContent='打开';
     $('#miniPreview').hidden=true;
   }
   const peek=t?.clip||t?.snippet;
   $('#peek').hidden=!peek;
   $('#peekText').textContent=peek?((t.clip?'选段':'最近回复')+'  ·  '+peek.slice(0,95)):'';
 }
 async function visit(t){
   if(!t)return;
   const result=await IO.visit(t).catch(()=> 'error');
   if(result==='ok'){uncertain.delete(t.id);composer()}
   if(result==='codex')notice('已请求打开 Codex 主会话。');
   if(result==='error'||result==='changed')notice('原标签页发生了变化。草稿仍在这里。',true);
 }
 async function copy(text=D.value){
   try{await navigator.clipboard.writeText(text);notice('已复制。');return true}
   catch{
     const tmp=el('textarea');tmp.value=text;
     const host=modal.open?box:document.body;host.append(tmp);tmp.focus();tmp.select();
     const ok=document.execCommand('copy');tmp.remove();
     if(!ok){D.focus();D.select()}
     notice(ok?'已复制。':'无法自动复制。请手动复制选中的文字。',!ok);return ok;
   }
 }
 async function finish(t){
   if(sending||flight||t.id!==key()||photos.waiting||!D.value.trim()&&!photos.get().length)return;
   if(pending && (Date.now()>pending.until || modal.open))return cancel('等待已结束，草稿保留。');
   const text=D.value;cancel();sending=true;composer();notice('正在核对网页输入框…');
   if(photos.get().length){
     const hash=photos.stamp(),files=photos.files();
     notice('正在把图片填入原网页，尚未发送。',false,true);
     const same=()=>key()===t.id&&text===D.value&&hash===photos.stamp()&&!modal.open&&(!widget?.active||widget.detail);
     let r;
     try{r=await IO.send(t,text,same,files,true)}catch{r={status:'imagecheck'}}
     sending=false;composer();
     if(!same())return notice('对话或草稿已变。请核对原网页的附件。',true);
     if(r.status!=='filled')return notice(why(r.status),true,true);
     notice('图片已填入，尚未发送。');
     if(IO.demo){IO.filled(t);mockPage(t)}else await visit(t);
     return;
   }
   let timer;
   const result=await Promise.race([IO.fill(t,text).catch(()=> 'manual'),new Promise(r=>timer=setTimeout(()=>r('manual'),4000))]);
   clearTimeout(timer);sending=false;composer();
   if(key()!==t.id || D.value!==text)return notice('请检查原标签页，当前草稿未动。',true);
   if(result==='ok'){
     notice('已填入，尚未发送。草稿仍在。');
     if(IO.demo){IO.filled(t);if(innerWidth<860||widget?.active)mockPage(t)}
     else await visit(t);
     return;
   }
   notice(({busy:'网页里已经有内容，没覆盖。请打开核对或复制草稿。',changed:'对话地址变了，已停止。可从草稿夹取回。',
     wait:'网页还不能接收文字。可以继续写，或稍后再填入。',sleep:'页面已休眠。用「打开」唤醒后再填入。'})[result]||
     '未能确认填入结果，先检查网页，再决定要不要复制。',true,true);
 }
 async function fill(){
   if(pending)return cancel('已取消，草稿保留。');
   if($('#fill').disabled)return;
   const t=current();
   if(!t)return copy();
   if(t.kind==='codex'){
     if(photos.get().length){await IO.visit(t);notice('请在 Codex 手动粘贴。点击缩略图可以复制图片。');return}
     if(await copy())await visit(t);return
   }
   if(t.state==='sleep')return visit(t);
   if(photos.get().length&&t.state!=='idle')return notice('图片保留在一瞬。等页面就绪再点填入。');
   if(t.state==='load'){
     pending={id:t.id,text:D.value,until:Date.now()+45000,timer:setTimeout(()=>cancel('等了 45 秒，草稿已保留。'),45000)};
     notice('正在等这个网页。修改、切换或关窗会取消等待。',false,true);composer();IO.begin?.();
   }else finish(t);
 }
 function why(status){
   return ({
     sleep:'这个标签已休眠。请点「打开」唤醒，再决定是否发送。',
     wait:'网页暂时没准备好，这次没有提交。',
     history:'对话内容还没就绪，或上一条正在等待回复。请稍后再试。',
     running:'网页正在生成或有弹窗，这次没有提交。',
     unsupported:'这个页面仅支持填入，请在原网页核对。',
     busy:'原网页已有文字，未覆盖，也没有提交。',
     extras:'原网页可能带有附件、引用或提及。请打开核对。',
     recent:'刚操作过这个页面，已拦住重复点击。',
     changed:'对话或草稿发生了变化，这次没有提交。',
     check:'未完成发送核对。文字可能已填入，请打开原网页检查。',
     imagecheck:'未确认图片上传，已停止。请点斜箭头核对原网页，图片仍留在这里。',
     uncertain:'已尝试提交，尚未确认。请点「打开」核对，避免重复发送。'
   })[status]||'页面暂时不可用，草稿仍在。';
 }
 async function background(e){
   const t=current(),text=D.value,files=photos.files(),sig=signature(text);
   const down=clicked;clicked=null;
   if(!e.isTrusted||flight||sending||pending||widget?.active&&!widget.detail||!IO.supported(t)||photos.waiting||!text.trim()&&!files.length||$('#send').disabled||modal.open)return;
   if(e.detail>0&&(!down||down.id!==t.id||down.sig!==sig))return notice('目标或文字刚刚变过，请重新确认。',true);
   if(t.asleep||t.state==='sleep')return notice(why('sleep'),true);
   if(!t.ready||t.state!=='idle')return notice(why('wait'),true);
   const target={...t},op=flight={id:t.id,cancelled:false},name=displayTitle(t);
   const same=()=>flight===op&&!op.cancelled&&current()?.id===target.id&&signature(D.value)===sig&&!modal.open&&(!widget?.active||widget.detail);
   const guard=()=>same()&&!document.hidden&&current()?.ready&&current()?.state==='idle'&&!current()?.asleep;
   notice(files.length?'正在核对「'+name+'」的 '+files.length+' 张图片…':'正在核对「'+name+'」…',false,true);composer();
   let r;
   try{r=await IO.send(target,text,guard,files)}catch{r={status:'uncertain'}}
   const unchanged=same();
   flight=null;
   if(r.status==='echo'){
     if(key()===target.id){manualPeek=null;closeRead()}
     if(drafts[target.id]?.text===text&&!op.cancelled&&signature(text,target.id)===sig){
       photos.clear(target.id);
       if(key()===target.id&&D.value===text)D.value='';
       record(target.id,'',target.title);
     }
     const next=data.list.find(v=>v.kind==='web'&&v.tab===target.tab&&v.path===r.path);
     if(next&&next.id!==target.id&&chosen===target.id&&!D.value)select(next);
     IO.sent(next||(r.path&&r.path!==target.path?{...target,path:r.path,id:Blink.key(target.tab,r.path)}:target)).catch(()=>{});
     if(unchanged&&!modal.open){
       if(widget?.detail&&!D.value&&!photos.get().length)widget.home();
       else D.focus({preventScroll:true});
     }
     notice(IO.demo?'模拟提交完成。小窗仍在这里。':'「'+name+'」网页已显示这条消息。');
   }else{
     if(r.status==='uncertain')uncertain.set(target.id,sig);
     notice((t.id!==key()?'「'+name+'」':'')+why(r.status),true,true);
   }
   refresh();
 }
 function answerState(t,r){
   const live=r.status==='ok'&&!!r.text;
   const partial=live&&r.partial;
   const running=r.status==='running'||t.state==='run'&&!live;
   const progress=live&&Number(r.progress)>0;
   const same=manualPeek?.id===t.id&&manualPeek.when===t.when;
   const prev=same&&manualPeek.text;
   const delayed=r.status==='unresponsive'||r.status==='sleep'||r.status==='wait';
   const stored=delayed&&prev?prev:running||r.status==='empty'||r.status==='changed'?null:(prev||t.snippet||t.clip);
   const text=live?r.text:stored;
   const where=t.kind==='codex'?'Codex':'网页';
   const label=progress?'进度更新 · '+r.progress+' 条':live?(partial?'生成中 · '+r.text.length+' 字':(r.truncated?'最近 16,000 字':where+' · 最近回复')):
     r.status==='unresponsive'?(text?'网页未响应 · 上次内容':'网页暂时未响应'):
     r.status==='sleep'?(text?'休眠 · 上次内容':'页面已休眠'):
     text?(text===t.clip?'手动选段':'上次快照 · 可能已更新'):running?'正在生成':'暂无回复';
   const hint=r.status==='sleep'?'页面已休眠，点斜箭头唤醒。':r.status==='unresponsive'?'后台网页没有及时响应。点刷新重试，或点 ↗ 打开原对话。':
     running?'还没有可见的进度或正文。稍后点刷新。':
     t.kind==='codex'?'最近的日志片段里没有可读的回复。':'暂时读不到最近回复。可以刷新或打开原网页。';
   return {live,text,label,hint,partial,progress};
  }
 function scrollAnswer(node,toEnd){
   if(!toEnd){node.scrollTop=0;return}
   node.scrollTop=node.scrollHeight;
   requestAnimationFrame(()=>{if(node.isConnected)node.scrollTop=node.scrollHeight});
 }
 async function getReply(t,n,inlineMode){
   const timer=t.kind==='web'?setTimeout(()=>{
     if(n!==requestNumber||current()?.id!==t.id)return;
     if(inlineMode&&readTarget?.req===n&&readTarget.wait){
       $('#readSource').textContent='正在等网页…';
       if(!answer.textContent)answer.textContent='网页响应稍慢，进度返回后会自动显示。';
     }else if(!inlineMode&&modal.open&&!box.querySelector('.replyText')){
       const hint=box.querySelector('p');if(hint)hint.textContent='网页响应稍慢，进度返回后会自动显示。';
     }
   },1650):null;
   try{return await IO.last(t)}catch{return {status:'wait'}}finally{clearTimeout(timer)}
 }
 async function inline(t,toEnd=false){
   cancel();const id=t.id,n=++requestNumber;
   const existing=readingFor(t)&&!readTarget.wait&&readTarget.when===t.when;
   readTarget={id,when:t.when,wait:true,req:n};
   $('#readSource').textContent='正在读取…';
   $('#clipReply').disabled=true;$('#recheck').disabled=true;
   if(!existing){
     const recent=manualPeek?.id===t.id&&manualPeek.when===t.when&&manualPeek.text;
     answer.textContent=recent||'';answer.scrollTop=recent&&manualPeek.partial?answer.scrollHeight:0;
     if(recent)$('#readSource').textContent='上次内容 · 刷新中';
   }
   reader.hidden=false;document.body.classList.add('reading');composer();
   const r=await getReply(t,n,true);
   if(!widget?.active||!readingFor(current()))return;
   if(n!==requestNumber){if(readTarget?.wait&&readTarget.req===n){closeRead();composer()}return}
   if(current().state==='run'&&current().when!==t.when){
     readTarget.wait=false;$('#readSource').textContent='新一轮生成中，点刷新';answer.textContent='';composer();return;
   }
   const {live,text,label,hint,progress}=answerState(t,r);
   readTarget.wait=false;
   if(live){
     manualPeek={id,text:r.text,when:t.when,partial:r.partial};
     if(t.unread&&!r.partial&&widget.detail&&current().when===t.when)IO.read(t).catch(()=>{});
   }
   $('#readSource').textContent=label;
   $('#clipReply').disabled=!text;
   if(answer.textContent!==(text||hint))answer.textContent=text||hint;
   scrollAnswer(answer,toEnd||progress);composer();widget.size();
 }
 async function latest(toEnd=false){
   const t=current();if(!t||flight||sending)return;
   if(widget?.active)return widget.detail?inline(t,toEnd===true):undefined;
   const id=t.id;
   if(!modal.open||toEnd!==true){
     show(displayTitle(t));para('正在读最近一条回复…');
   }
   const n=++requestNumber;
   const r=await getReply(t,n,false);
   if(n!==requestNumber||!modal.open||current()?.id!==id)return;
   if(current().state==='run'&&current().when!==t.when){
     box.replaceChildren();para('新一轮生成中，点刷新。');group(btn('刷新',()=>latest(true)));return;
   }
   box.replaceChildren();
   const {live,text,label,hint,progress}=answerState(t,r);
   const retry=btn('刷新',()=>{retry.disabled=true;latest(true)});
   retry.prepend(icon('repeat',14));retry.title='重读并定位到最新一段';
   if(text){
     if(live){
       manualPeek={id,text:r.text,when:t.when,partial:r.partial};
       if(t.unread&&!r.partial&&current().when===t.when)IO.read(t).catch(()=>{});
       composer();
     }
     const node=el('div','clip replyText',text);
     box.append(el('small','peekOrigin',label),node);
     group(btn('复制',()=>copy(text)),retry,btn('回一句',()=>{modal.close();widget?.reset();D.focus()},'primary'));
     scrollAnswer(node,toEnd===true||progress);
   }else{
     para(hint);group(btn(t.kind==='codex'?'打开 Codex':'打开原网页',()=>{modal.close();visit(t)}),retry);
   }
 }
 function getMark(t){
   if(t.kind==='codex')return ['violet','term'];
   if(/音乐|旋律|歌词|music/i.test(t.title))return ['rose','music'];
   if(/课程|复习|英语|数学|学习/.test(t.title))return ['blue','book'];
   if(/dns|网络|数据|算法|分析/i.test(t.title))return ['mint','network'];
   return [['blue','rose','mint','violet'][Math.abs(t.tab||0)%4],'chat'];
 }
 function stamp(t){
   const run=t.state==='run',timed=run&&t.when&&t.kind==='web';
   const n=Math.max(0,Math.floor((Date.now()-t.when)/1000));
   const at=recentTime(t),date=new Date(at);
   const day=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
   const clock=String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0');
   const gap=Math.round((day(new Date())-day(date))/86400000);
   const stamp=!at?'时间未知':(gap===0?'':gap===1?'昨天 ':date.getMonth()+1+'/'+date.getDate()+' ')+clock;
   return (t.kind==='codex'?'Codex':'ChatGPT')+'  ·  '+(timed?(n>=60?Math.floor(n/60)+' 分 '+n%60+' 秒':n+' 秒'):(t.sentAt?'发于 ':'')+stamp)+(hasDraft(t.id)?'  ·  草稿':'');
 }
 function choose(t,viaKeys=false){
   if(!t||flight||sending||modal.open)return;
   if(widget.detail&&chosen===t.id){widget.home();return}
   widget.inspect();
   select(t,!IO.demo&&!viaKeys);
   latest();
   if(viaKeys)$('#reader').focus({preventScroll:true});
 }
 const board=BlinkBoard({$,icon,title:displayTitle,hasDraft,choose,open:visit,notice,all:f=>widget.list(f),create});
 function row(t){
   const line=el('div','row');line.dataset.id=t.id;line.setAttribute('role','listitem');
   const pick=btn('',e=>{if(e.detail<=1)visit(t)},'pick');
   const av=el('span','avatar'),info=el('span','info'),title=el('span','rowTitle'),sub=el('span','sub'),status=el('span','state');
   info.append(title,sub);pick.append(av,info,status);
   const reply=btn('',e=>{
     if(e.detail>1)return;
     if(widget?.active)return choose(t);
     select(t,!IO.demo||innerWidth>=860);
     if($('#card').getBoundingClientRect().top<0)window.scrollTo(0,0);
   },'quickReply');
   reply.append(icon('reply',16));
   const fav=board.starButton(t);line.append(pick,fav,reply);
   line.revise=a=>{
     t=a;board.setStar(fav,t);
     line.classList.toggle('selected',t.id===chosen);
     const [tone,pic]=getMark(t);line.dataset.tone=tone;
     if(av.dataset.pic!==pic){av.replaceChildren(icon(pic,20));av.dataset.pic=pic}
     title.textContent=displayTitle(t);pick.title='打开原对话 · '+title.textContent;sub.textContent=stamp(t);
     const st=stateOf(t);
     status.dataset.state=st;
     status.textContent=t.kind==='codex'?(t.state==='run'?'运行中':t.state==='done'?(t.unread?'已完成':'已看过'):labels[st]):labels[st];
     pick.setAttribute('aria-label',pick.title+' · '+sub.textContent+' · '+status.textContent);
     reply.title=t.kind==='codex'?'在一瞬写草稿':'在一瞬回复';
     reply.setAttribute('aria-label',reply.title+' · '+title.textContent);
   };return line;
 }
 function refresh(){
   composer();board.update(data,widget,chosen);if(napReady&&$('#napInfo'))paintRest();
   const list=data.list, count=list.filter(t=>t.unread).length;
   const mc=$('#miniCount');
   mc.textContent='待看 '+count;
   mc.setAttribute('aria-label','待看 '+count);
   mc.classList.toggle('fresh',count>0);
   mc.title=count?'待看 '+count+' 条':'目前没有待看，查看全部对话';
   $('#total').textContent=list.length;$('#count').textContent=count;
   $('#count').classList.toggle('active',!!count);
   $('#next').disabled=!count;
   $('#localText').textContent=IO.demo?'模拟数据 · 离线':data.status||'仅在本机';
   const query=$('#query').value.trim().toLowerCase();
   $('#search').hidden=list.length<6 && $('#searchline').hidden;
   const root=$('#list'), visible=list.filter(t=>(filter==='all'||(filter==='run'?board.live(t):t.unread))&&
     (!query||(displayTitle(t)+' '+(t.kind==='web'?'ChatGPT':'Codex')).toLowerCase().includes(query)));
   root.querySelector('.empty')?.remove();
   const existing=new Map([...root.children].map(n=>[n.dataset.id,n]));
   visible.forEach((t,i)=>{
     const r=existing.get(t.id)||row(t);
     r.revise(t);if(root.children[i]!==r)root.insertBefore(r,root.children[i]||null);
     existing.delete(t.id);
   });
   for(const e of existing.values())e.remove();
   if(!visible.length){
     const node=el('div','empty');
     node.append(icon(!list.length?'chat':'dots',28),el('b','',query?'没找到这条对话':!list.length?'先写草稿也可以':filter==='run'?'没有正在运行的对话':'都看过啦'));
     if(!list.length){
       node.append(el('span','','打开 ChatGPT 后，在这里选择对话。'),btn('打开新对话',create));
     }else node.append(btn('看全部对话',()=>filters('all')));
     root.append(node);
   }
 }
 function filters(f){
   if(f==='all'){$('#query').value='';$('#searchline').hidden=true}filter=f;$$('[data-f]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.f===filter)));refresh();
 }
 async function create(){
   const tmp=!chosen?D.value:'';
   const t=await IO.newTab().catch(()=>null);
   if(!t?.id)return notice('没有打开成功，可以先复制草稿。',true);
   if(!data.list.find(a=>a.id===t.id))data.list.push(t);
   filters('all');widget?.inspect();select(t,true);
   if(tmp&&!D.value){D.value=tmp;typing();notice('已带入临时草稿。原稿在草稿夹。')}
 }
 function show(title){
   requestNumber++;if(flight)flight.cancelled=true;cancel();$('#dialogTitle').textContent=title;box.replaceChildren();
   if(!modal.open)modal.showModal();box.parentElement.scrollTop=0;
 }
 function para(text){const p=el('p','',text);box.append(p);return p}
 function group(...items){const a=el('div','hbox');a.append(...items);box.append(a);return a}
 function mockPage(t){
   show(t.title);
   if(t.kind==='codex')return para('这里模拟跳转到 Codex，真实客户端需要手动粘贴。');
   para('这是模拟网页的输入框。填入的内容只留在本页。');
   const inp=el('textarea','mobileOther');inp.value=IO.other(t);inp.placeholder='还没有填入文字';inp.setAttribute('aria-label','模拟网页输入框');
   inp.oninput=()=>IO.setOther(t,inp.value);box.append(inp);
   group(btn('清空模拟框',()=>{IO.setOther(t,'');inp.value=''}),btn('回到小窗',()=>modal.close(),'primary'));
 }
 function preview(){
   const t=current();if(!t)return;
   show('速览');
   for(const [k,title] of [['clip','手动选段'],['snippet','最近回复 · 文字快照']]){
     if(!t[k])continue;
     box.append(el('h3','',title),el('div','clip',t[k]));
     const tools=group(btn('复制',()=>copy(t[k])));
     if(k==='clip')tools.append(btn('移除选段',()=>{IO.clearClip(t);modal.close()},'danger'));
   }
   para('快照可能落后于网页。以原对话为准。');
   group(btn('查看原对话',()=>{modal.close();visit(t)},'primary'));
 }
 function folder(){
   show('草稿夹');
   const items=Object.entries(drafts).sort((a,b)=>b[1].when-a[1].when);
   para(IO.demo?'试玩只在本页保留草稿。':'可找回关掉标签页前写的草稿。彻底退出浏览器或重载扩展后会清空。');
   if(!items.length)para('还没有草稿。');
   for(const [id,d] of items){
     const t=data.list.find(t=>t.id===id);
     box.append(el('h3','clipTitle',t?.title||d.title),el('div','clip',d.text));
     const remove=btn('删除',()=>{
       if(remove.textContent!=='确认删除'){remove.textContent='确认删除';return}
       if(id===key())D.value='';photos.clear(id);record(id,'',d.title);folder();refresh();
     },'danger');
     if(photos.get(id).length){
       const line=group();
       photos.get(id).forEach((item,i)=>{const thumb=btn('',()=>photos.view(item,i),'photoZoom');
         const img=el('img');img.alt='图片 '+(i+1);img.src=item.url;thumb.append(img);line.append(thumb)});
     }
     const line=group(remove);
     if(d.text)line.prepend(btn('复制文字',()=>copy(d.text)));
     if(t)line.append(btn('继续写',()=>{modal.close();filters('all');widget?.inspect();select(t,true)}));
     else if(!D.value&&d.text&&!photos.get(id).length)line.append(btn('带入空草稿',()=>{modal.close();D.value=d.text;typing();D.focus()}));
   }
 }
 function diag(){
   const t=current();show('页面耗时');
   if(!t||t.kind!=='web')return para('选中一个 ChatGPT 网页后再看。');
   para(t.title+(IO.demo?' · 模拟数值':''));
   if(IO.inspect){
     const result=para('正在检查页面结构…');
     IO.inspect(t).then(r=>{
       result.textContent=r.status==='ok'?'页面可读 · '+(r.isNew?'新对话':(r.user?'有提问':'未识别提问')+' · '+(r.answer?'有回复':'未识别回复'))+' · '+(r.running?'生成中':r.locked?'弹窗打开':!r.form?'输入框待识别':r.extras?'请检查附件':r.blank?'输入框空闲':'已有草稿'):'页面检查 · '+why(r.status);
     }).catch(()=>{result.textContent='暂时读不到页面。'});
   }
   const metric=(s,n)=>{const a=el('div','metric');a.append(el('span','',s),el('strong','',Number.isFinite(n)?n+' ms':'—'));box.append(a)};
   metric('文档请求到首字节',t.ttfb);metric('首次发现可用输入框',t.first);metric('近 30 秒最长的主线程长任务',t.maxTask||null);
   para('从加载或检测到对话切换开始计时。网页内部切换可能没有文档请求。长任务只记录超过约 50 毫秒的片段，空值表示没有样本。后台标签页会影响读数。');
   para('这里量不到模型推理时间。可以暂停大文件传输，再对比一次。');
   group(btn('更新样本',async()=>{await IO.measure(t);setTimeout(()=>{if(modal.open&&$('#dialogTitle').textContent==='页面耗时')diag()},350)},'primary'));
 }
 // The timer runs only while the real popup is open. Store counts, never
 // the titles of inspected tabs. A disabled setting interrupts pending work.
 const nap=$('#nap');
 let automatic=false,lastScan=null,napReady=false;
 const keeper=IO.demo?null:BlinkRest({
   api:chrome,inspect:t=>IO.inspect(t),rows:()=>data.list,pins:()=>board.pins().map(x=>x.id),
   enabled:()=>napReady&&automatic,
   protectedNow:t=>!!(flight||sending||pending||photos.waiting||!saved||
     data.list.some(v=>Blink.stable(v.id)===Blink.stable(t.id)&&
       (hasDraft(v.id)||v.unread||v.state==='run'||v.id===key()&&(D.value||widget.detail||!widget.active)))||
     Object.keys(drafts).some(id=>Blink.stable(id)===Blink.stable(t.id)&&hasDraft(id))),
   progress:v=>{lastScan=v;paintRest()}
 });
 function paintRest(){
   const r=lastScan,sleep=data.list.filter(t=>t.kind==='web'&&t.state==='sleep').length;
   const state=!automatic?'已关闭':r?.busy?'检查中':'已开启';
   const detail=r?' · 本轮休眠 '+r.done+' · 已在休眠 '+r.asleep+' · 近期 '+r.recent+' · 保护 '+r.protected+' · 状态未知 '+r.unknown+' · 页面未通过 '+r.unsafe+' · 未确认 '+r.failed:'';
   nap.title='省内存 · '+state+' · 12 小时'+detail;
   nap.setAttribute('aria-label',nap.title);
   nap.classList.toggle('on',automatic);nap.classList.toggle('scanning',!!r?.busy);
   const info=$('#napInfo');if(!info)return;
   info.replaceChildren();
   const clock=r?new Date(r.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'';
   info.append(el('strong','',sleep+' 个页面休眠中'),el('small','',r?(r.busy?r.queued?'正在检查，还剩 '+r.queued+' 个候选页面':'正在核对浏览器的休眠状态…':clock+' 检查了 '+r.total+' 个标签，本轮休眠 '+r.done+' 个。'):'等待首次检查。'));
   if(r&&!r.busy)info.append(el('small','',r.recent+' 个近期使用，'+(r.protected+r.unknown+r.unsafe)+' 个保留'+(r.failed?'，'+r.failed+' 个未能确认':'')+'。'));
   $('#napNow').disabled=!automatic||!!r?.busy;
 }
 async function scanRest(){
   if(!automatic||!napReady||!data.list.length||keeper?.active)return;
   try{
     const report=await keeper.run();
     if(report)await chrome.storage.local.set({napStats18:report});
   }catch{lastScan=null;paintRest()}
 }
 function restPage(){
   show('省内存');
   const label=el('label','switch'),text=el('span'),toggle=el('input');
   toggle.type='checkbox';toggle.id='napOn';toggle.checked=automatic;toggle.disabled=!napReady;
   text.append(el('b','','闲置 12 小时后自动休眠'),el('small','','保留标签和网址，点回去自动重新加载。'));
   label.append(text,toggle);
   const info=el('div','napInfo');info.id='napInfo';
   const now=btn('立即检查并休眠',scanRest,'primary');now.id='napNow';
   box.append(label,info);
   para('保留常看、固定、正在使用、生成中、待看、有草稿或附件的页面。无法确认状态时也保留。');
   para('一瞬打开期间约每 20 分钟检查一次。网页里未保存的其他状态可能会丢失。');
   group(now);paintRest();
   toggle.onchange=async()=>{
     const prior=automatic;automatic=toggle.checked;toggle.disabled=true;paintRest();
     try{await chrome.storage.local.set({napAuto18:automatic})}
     catch{automatic=prior;toggle.checked=prior;notice('设置未保存，请重试。',true)}
     toggle.disabled=false;paintRest();
   };
 }
 nap.hidden=IO.demo||!chrome.tabs?.discard;
 if(!nap.hidden){
   nap.onclick=restPage;
   chrome.storage.local.get(['napAuto18','napStats18']).then(async v=>{
     // Only migrate an existing installation that actually ran a verified scan.
     // New profiles must opt in. An explicit opt-out is always authoritative.
     lastScan=v.napStats18?.verified===true?v.napStats18:null;
     automatic=v.napAuto18===true;
     if(v.napAuto18===undefined&&lastScan){
       await chrome.storage.local.set({napAuto18:true});
       automatic=true;
     }
     napReady=true;paintRest();
     setTimeout(scanRest,12000);setInterval(scanRest,1200000);
   }).catch(()=>{nap.hidden=true});
 }
 async function options(){
   show('偏好设置');
   const option=(k,label,desc)=>{
     const a=el('label','switch'),s=el('span'),c=el('input');c.type='checkbox';c.checked=data.prefs[k];c.id='opt-'+k;
     s.append(el('b','',label),el('small','',desc));a.append(s,c);box.append(a);
     c.onchange=async()=>{
       const value=c.checked;c.disabled=true;
       const ok=await IO.set(k,value).catch(()=>false);
       if(!ok){c.checked=!value;s.querySelector('small').textContent='未获授权。'+desc}
       c.disabled=false;
     };
   };
   if(IO.demo)para('这是离线试玩。这里的开关只影响演示，网页权限和真实设备连接在 Edge 版提供。');
   group(btn('挂件快捷键',()=>hotkeys.help()),...(nap.hidden?[]:[btn('省内存',restPage)]));
   option('cache','最近回复速览','仅在本次浏览器会话保留每页最后一段可见回答，最多 2,600 字。关闭即清除自动快照。');
   if(!IO.demo){
     option('light','长对话轻渲染 · 实验','只给较早的对话轮次使用浏览器延迟渲染。若滚动位置跳动，请关闭。');
     option('alerts','网页更新通知','观察到生成停止时静默提示。通知不含对话标题和正文。');
     option('native','连接本机 Codex · 可选','只列主会话。置顶时用前台 Codex 窗口标题辅助识别已看。先运行包内的 Codex 注册工具。');
     const state=para('快捷键正在读取…');
     IO.shortcuts().then(s=>{state.textContent='打开小窗 '+(s._execute_action||'未绑定')+'　下一条网页 '+(s.jump||'未绑定')+'。在 Edge 扩展的键盘快捷方式中可更改。'}).catch(()=>{state.textContent='可在 Edge 扩展设置中绑定快捷键。'});
   }
   para('粘贴、拖入或选择 PNG、JPG、WebP。每张最多 8 MB，每条最多 4 张、共 12 MB。图片只在本窗口暂存，关闭后清空。填入或发送时才会交给网页。Codex 需手动粘贴。');
   para('后台发送只响应按钮点击。输入框空白且对话就绪时尝试一次。「看回复」按需读取本轮可见进度或回复，最多 16,000 字。按你发消息的时间排序。没有发送记录的旧对话排在后面。');
   para('图钉切换临时置顶。拖动小猫或进行中计数可把挂件移出屏幕一部分。双击小猫收在侧边，点侧边小猫回来。点星标把对话留在首页，点整行打开原网页或 Codex，点右侧气泡在一瞬看进度、写回复。点减号缩成一条，点小猫或加号展开。Windows 版需要本机连接器和本机通信权限。无需打开 Codex 记录。');
   para('侧边小猫可以右键隐藏一次。通过挂件快捷键面板可选贴边 3 秒后自动隐藏。');
   para('星标按顺序保留编号，收起时也能直达。常看链接保存在本机，在快捷键里整理。前进后退只记本次会话。原网页在前台且最新回复连续可见约一秒，会自动消除待看。');
   para('Ctrl + Enter 填入并打开，Enter 换行。若输入框已有内容，会保留原文。网页有更新只表示检测到生成停止，可能包含中断。');
   para('用鼠标选中 ChatGPT 网页上显示的进度文字，右键「收进 Blink 速览」。每页保留最近一次选段，最多 4,000 字。');
   para('草稿按标签页和地址区分。每条上限 20,000 字。关掉小窗仍保留，退出浏览器或重载扩展会清空。');
   if(!IO.demo)group(btn('重新检查网页',async()=>{await chrome.runtime.sendMessage({op:'sync'});modal.close();notice('已请求更新网页状态。')}));
 }
 IO.enable?.({mockPage,notice});
 widget=BlinkWidget({$,notice,filters,paint:refresh,icon,cancel,closeRead});
 const hotkeys=BlinkKeys({$,board,widget,choose,visit,current,show,notice,latest,
   busy:()=>!!(flight||sending||pending||photos.waiting),
   search:()=>{widget.list('all');$('#searchline').hidden=false;$('#query').focus()}});

 $('#send').onpointerdown=()=>{clicked={id:key(),sig:signature(D.value)}};
 $('#send').onclick=background;$('#last').onclick=()=>latest();$('#miniPreview').onclick=()=>latest();
 D.addEventListener('input',()=>{if(flight)flight.cancelled=true;typing();IO.begin?.()});
 D.addEventListener('keydown',e=>{
   if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();fill()}
 });
 $('#search').onclick=()=>{$('#searchline').hidden=false;$('#query').focus()};
 $('#query').oninput=()=>refresh();
 $('#dismiss').onclick=()=>{$('#query').value='';$('#searchline').hidden=true;refresh();D.focus()};
 $('#next').onclick=()=>{
   const t=data.list.filter(t=>t.unread).sort((a,b)=>a.when-b.when)[0];
   if(t){if(widget?.active)choose(t);else{select(t);visit(t)}}
 };
 $('#plus').onclick=create;$('#settings').onclick=options;$('#diag').onclick=diag;$('#drafts').onclick=folder;
 $('#close').onclick=()=>modal.close();modal.addEventListener('click',e=>{if(e.target===modal){
   const r=modal.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)modal.close();
 }});
 $('#copy').onclick=()=>copy();$('#fill').onclick=fill;$('#jump').onclick=()=>visit(current());$('#peek').onclick=preview;
 $$('[data-f]').forEach(b=>b.onclick=()=>filters(b.dataset.f));
 $('#replay').onclick=()=>{cancel();notice('');filters('all');IO.replay()};
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&e.keyCode!==229&&!modal.open){cancel('已取消等待。');if(widget?.drawer)widget.closeList();else if(widget?.detail)widget.home();else if(readTarget){closeRead();composer()}}});
 if(!IO.demo&&!login)D.focus();
 IO.start(update,tab=>{widget?.reset();const t=data.list.find(a=>a.tab===tab);if(modal.open)modal.close();filters('all');if(t&&widget?.active)widget.inspect();select(t||current(),true)}).catch(()=>{
   notice('连接暂不可用，请先复制草稿再重新打开。',true,true);
 });
 setInterval(()=>{if(document.hidden)return;for(const n of $$('.row')){
   const t=data.list.find(a=>a.id===n.dataset.id);if(t)n.querySelector('.sub').textContent=stamp(t)
 }},5000);
})();
