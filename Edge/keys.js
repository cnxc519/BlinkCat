'use strict';
// Pinned slots survive scrolling. Folded panels retain the last layout. A delayed shortcut
// must never open a replacement row that inherited the previous row's number.
globalThis.BlinkKeys=({$,board,widget,choose,visit,current,show,notice,latest,busy,search})=>{
  const help=$('#keyHelp'),dialog=$('#modal'),feed=$('#watchRows');
  let rows=[],mod=1,loaded=!!IO.demo,ready=false,epoch=0,mask=0,layout='',lastPress=0;
  let trail=!!IO.demo;
  let quick=true,numpad=!!IO.demo,acknowledged=false,changedAt=0,legacy=false,writing=false;
  let autoHide=false,loadingHide=!IO.demo,savingHide=false;
  const canWake=()=>!!(!IO.demo&&widget.active&&mod&&ready&&acknowledged&&(mask&1));
  const combo=()=>mod===3?'Ctrl + Alt':'Alt';
  const wake=()=>mod===1?'F8':'Ctrl + Alt + 空格';
  // The upper byte is a second set of independently registered row numbers.
  const bits=()=>{
    const main=mod?(1<<(rows.length+1))-1:0;
    return main|(numpad?(main&0xfe)<<8:0)|(mod&&trail?0x70000:0);
  };
  const editable=el=>el?.isContentEditable||!!el?.closest('input,textarea,select,[role=textbox]');
  const make=(tag,cl,content)=>{const el=document.createElement(tag);if(cl)el.className=cl;if(content!=null)el.textContent=content;return el};
  function describe(){
    if(IO.demo)return '离线试玩只在当前页面响应按键。';
    if(!mod)return '全局快捷键已关闭。仍可在挂件内使用单键。';
    if(!widget.active)return '点图钉置顶后启用桌面快捷键。';
    if(legacy||!ready)return '桌面快捷键未连接。仍可在挂件内使用单键。';
    if(!acknowledged)return '正在检查 Windows 快捷键…';
    const lost=[];
    if(!(mask&1))lost.push(wake());
    for(let n=1;n<=rows.length;n++){
      if(!(mask&(1<<n)))lost.push('上排 '+n);
      if(numpad&&!(mask&(1<<(8+n))))lost.push('小键盘 '+n);
    }
    if(trail)for(const [i,key] of [[16,'−'],[17,'+'],[18,'0']])if(!(mask&(1<<i)))lost.push('小键盘 '+key);
    if(lost.length)return '下列按键组合不可用，可能已被占用。'+lost.join('、');
    return '已启用 '+wake()+(rows.length?'、'+rows.length+' 个编号'+(numpad?'（含小键盘）':''):'')+(trail?'、前进后退 · 按发出排序':'')+'。';
  }
  function decorate(){
    for(const [i,{button:b,task}] of rows.entries()){
      if(!b)continue;
      const key=i+1,main=mask&(1<<key),pad=mask&(1<<(8+key));
      const on=task&&mod&&(main||pad)&&acknowledged;
      const hint=on?combo()+' + '+(main?'':'小键盘 ')+key+(main&&pad?'（含小键盘）':'')+'　':'';
      b.title=hint+b.dataset.name;
      b.setAttribute('aria-label',b.dataset.label+(on?' · '+hint.trim():'')+(rows[i].fixed?' · 常看':''));
      b.classList.toggle('keyLive',!!on);
      if(on&&main)b.setAttribute('aria-keyshortcuts',(mod===3?'Control+Alt+':'Alt+')+key);
      else b.removeAttribute('aria-keyshortcuts');
    }
    const lost=!!(mod&&ready&&acknowledged&&mask!==bits());
    help.classList.toggle('keyMiss',lost);
    help.title=(mod?combo()+' + 数字 打开原对话 · ':'')+'快捷键 ?\n'+describe();
    help.setAttribute('aria-label','快捷键 · '+describe());
    const edge=$('#wake'),enabled=canWake();
    widget.hideMode(enabled,autoHide);
    if(widget.parked&&edge){
      const brief=edge.title.split('\n')[0];
      edge.title=brief+(enabled?'\n右键隐藏一次 · '+wake()+' 唤回':'');
    }
    if(widget.parked&&edge)edge.setAttribute('aria-label',edge.title.split('\n')[0]+' · '+describe());
    const [back,forward]=board.routeNames();
    const routeHint=(back?'\n后退 · '+back:'')+(forward?'\n前进 · '+forward:'');
    if(mod&&trail){
      help.title+=routeHint;
      const cat=$('#cat');
      if(cat)cat.title=cat.title.split('\n')[0]+routeHint;
      if(edge&&widget.parked)edge.title+=routeHint;
    }
    const status=$('#keyStatus');
    if(status&&dialog.open){
      status.textContent=describe();status.classList.toggle('missing',lost);
      for(const b of document.querySelectorAll('[data-mod]'))b.setAttribute('aria-pressed',String(Number(b.dataset.mod)===mod));
      for(const el of document.querySelectorAll('.modifier'))el.textContent=mod?combo():'已关闭';
      $('#deskKeys').classList.toggle('muted',mod===0);
      $('#keyOptionsQuick').disabled=ready&&!quick;
      $('#wakeAction').textContent=mod===3?'叫回挂件首页':'收至侧边或放回屏内';
      $('#wakeKey').textContent=mod?wake():'已关闭';
      const toggle=$('#autoHide');
      if(toggle){
        toggle.checked=autoHide;
        toggle.disabled=loadingHide||savingHide||(!enabled&&!autoHide);
        $('#hideOnce').disabled=!enabled||busy();
        $('#hideHint').textContent=enabled?'右键点侧边小猫可隐藏一次。按 '+wake()+' 叫回。':'唤回快捷键不可用时，小猫会留在桌面。';
      }
    }
  }
  function sync(force=false){
    const next=JSON.stringify([widget.active,mod,rows.map(q=>q.task?[q.id,q.task.id]:null)]);
    if(!force&&next===layout){decorate();return}
    layout=next;epoch=(epoch%9999999)+1;changedAt=Date.now();
    mask=0;acknowledged=false;
    if(widget.active&&loaded){
      if(IO.demo){mask=bits();acknowledged=true}
      else if(ready&&!IO.armKeys(mod,mod?rows.length:0,epoch))ready=false;
    }
    decorate();
  }
  IO.onRoute?.(()=>decorate());
  board.onSlots(items=>{rows=items;sync()});
  function home(){
    if(dialog.open)return;
    if(!busy())widget.home();
    if(!widget.drawer&&!widget.tucked&&!widget.detail){
      feed.tabIndex=-1;
      feed.focus({preventScroll:true});
    }
    IO.focusWidget?.().catch(()=>{});
  }
  function trigger(i,direct=false){
    if(!widget.active||dialog.open||busy())return;
    if(!i){if(mod===1||widget.parked)widget.edge();else home();return}
    const r=rows[i-1],t=r?.task;
    if(!t)return;
    if(!r.button){if(!direct||!(r.fixed||widget.tucked||widget.drawer||document.hidden))return}
    else if(!r.button.isConnected||r.button.closest('.task')?.dataset.id!==t.id)return;
    if(direct)visit(t);
    else choose(t,true);
  }
  function direct(slot,revision,at){
    if(!mod||slot<0||slot>18||slot===8||!acknowledged||!(mask&(1<<slot)))return;
    const now=Date.now();
    if(!Number.isSafeInteger(at)||now-at>1400||at<changedAt-100||now-lastPress<(slot>=16?85:130))return;
    // A wheel event can update scrollTop just before its scroll event fires.
    board.sync();if(epoch!==revision)return;
    if(dialog.open||busy())return;
    lastPress=now;
    if(slot<16)return trigger(slot&7,true);
    if(!trail||!IO.step)return;
    const dir=slot===17?1:-1;
    IO.step(dir).then(result=>{
      if(result==='end'&&!widget.tucked)notice(dir===1?'已经是最近看的对话。':'没有更早的对话了。');
    }).catch(()=>{if(!widget.tucked)notice('暂时无法切换对话。',true)});

  }
  IO.onHotkey?.(m=>{
    if(['gone','legacy','ready'].includes(m.frame)){
      ready=m.frame==='ready';legacy=m.frame==='legacy';
      if(ready){trail=m.trail===true;quick=m.quick===true;numpad=m.numpad===true;if(!quick&&mod===1)mod=3}
      sync(true);return;
    }
    if(!ready||!loaded||!widget.active||m.epoch!==epoch||!Number.isInteger(m.value))return;
    if(m.frame==='keys'&&m.value>=0&&m.value<=0x7ffff&&!(m.value&0x100)){
      mask=m.value&bits();acknowledged=true;decorate();return;
    }
    if(m.frame==='key')direct(m.value,m.epoch,m.at);
  });
  if(!IO.demo)Promise.resolve(IO.keyMode?.()).catch(()=>null).then(v=>{
    if(!writing&&[0,1,3,5].includes(v))mod=v===5?1:v;
    if(ready&&!quick&&mod===1)mod=3;
    loaded=true;sync(true);
  });
  if(!IO.demo)Promise.resolve(IO.autoHide?.()).then(v=>{autoHide=v===true})
    .catch(()=>{}).finally(()=>{loadingHide=false;decorate()});
  function hideControls(){
    const wrap=make('div','hideControls');
    const label=make('label','switch'),words=make('span'),toggle=make('input');
    toggle.type='checkbox';toggle.id='autoHide';
    words.append(make('b','','贴边 3 秒后自动隐藏'));
    label.append(words,toggle);
    const once=make('button','','隐藏一次');once.id='hideOnce';once.type='button';
    const hint=make('small');hint.id='hideHint';
    const footer=make('div');footer.append(hint,once);wrap.append(label,footer);
    toggle.onchange=async()=>{
      if(loadingHide||savingHide||(!canWake()&&toggle.checked)){decorate();return}
      const value=toggle.checked;
      savingHide=true;toggle.disabled=true;
      try{await IO.storeAutoHide(value);autoHide=value}
      catch{notice('自动隐藏设置未保存，请重试。',true)}
      finally{savingHide=false;decorate()}
    };
    once.onclick=()=>{
      if(!canWake()||busy())return;
      dialog.close();widget.hideOnce();
    };
    return wrap;
  }
  function helpPage(){
    show('快捷键');
    const box=$('#dialogBody'),group=make('div','keyOptions');
    group.setAttribute('role','group');group.setAttribute('aria-label','桌面快捷键组合');
    for(const [value,label] of [[1,'F8 · Alt'],[3,'Ctrl + Alt'],[0,'关闭全局']]){
      const b=make('button','',label);b.dataset.mod=value;if(value===1)b.id='keyOptionsQuick';
      b.onclick=async()=>{
        if(writing)return;
        mod=value;writing=true;loaded=true;sync(true);
        try{await IO.storeKeyMode?.(mod)}catch{notice('本次已生效，无法保存快捷键设置。',true)}
        finally{writing=false}
      };
      group.append(b);
    }
    const desk=make('div','keyRows');desk.id='deskKeys';
    const local=make('div','keyRows');
    function line(host,label,keys){
      const p=make('div','keyLine');p.append(make('span','',label));
      for(const k of keys)p.append(make('kbd',k==='mod'?'modifier':'',k));
      host.append(p);
    }
    line(desk,'直达原对话 · 上排或小键盘',['mod','1–7']);
    if(trail){
      const [back,forward]=board.routeNames();
      line(desk,back?'后退 · '+back:'回到上一条对话',['mod','小键盘 − 或 0']);
      line(desk,forward?'前进 · '+forward:'前进一步',['mod','小键盘 +']);
      for(const r of [...desk.children].slice(-2)){r.classList.add('routeLine');r.title=r.firstChild.textContent}
    }
    line(desk,'收至侧边或放回屏内',['F8']);
    desk.lastElementChild.firstElementChild.id='wakeAction';
    desk.lastElementChild.lastElementChild.id='wakeKey';
    line(local,'在挂件里看进度',['1–7']);
    line(local,'进入当前原对话',['Enter']);
    line(local,'刷新进度',['R']);
    line(local,'开始写回复',['I']);
    line(local,'搜索对话',['/']);
    line(local,'回到上一层',['Esc']);
    line(local,'查看快捷键',['?']);
    const status=make('div','');status.id='keyStatus';status.setAttribute('role','status');
    const pins=make('details','keyPins'),caption=make('summary');
    function showPins(){
      const list=board.pins();pins.hidden=!list.length;
      caption.textContent='整理常看 · '+list.length;pins.replaceChildren(caption);
      list.forEach(({id,name},i)=>{
        const row=make('div','keyLine');
        const label=make('span','',(i<7?i+1+'　':'')+name);label.title=name;
        const up=make('button','','上移'),remove=make('button','','取消');
        up.disabled=i===0;up.title='往前移一位';remove.title='取消常看';
        up.onclick=()=>{board.editPin(id,true);showPins()};
        remove.onclick=()=>{board.editPin(id,false);showPins()};
        row.append(label,up,remove);pins.append(row);
      });
    }
    showPins();
    box.append(group,desk,status,...(IO.demo?[]:[hideControls()]),pins,make('div','keyCaption','挂件内 · 光标在输入框外时'),local,
      make('p','keyNote','星标在前，其余按你最近发消息的时间排列。滚动和收到回复不换号。后退略过停留不足 1.2 秒的路过页。小键盘数字请开 Num Lock。'));
    decorate();group.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  help.onclick=helpPage;
  function run(e,fn){
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)fn();
  }
  window.addEventListener('keydown',e=>{
    if(!e.isTrusted||e.defaultPrevented||e.isComposing||e.keyCode===229||!widget.active||dialog.open||e.metaKey)return;
    const n=/^(?:Digit|Numpad)[1-7]$/.test(e.code)?Number(e.code.slice(-1)):0;
    const pad=n&&e.code.startsWith('Numpad');
    // Num Lock off sends End, arrows, etc. Preserve their normal navigation.
    if(pad&&e.key!==String(n))return;
    const chord=(e.altKey||e.getModifierState('Alt'))&&!e.shiftKey&&((mod===1&&!e.ctrlKey)||(mod===3&&e.ctrlKey));
    const nav=e.code==='NumpadSubtract'?16:e.code==='NumpadAdd'?17:e.code==='Numpad0'&&e.key==='0'?18:0;
    if(nav&&chord&&trail&&(IO.demo||ready)&&(mask&(1<<nav)))return run(e,()=>direct(nav,epoch,Date.now()));
    if(IO.demo&&mod===1&&e.code==='F8'&&!e.altKey&&!e.ctrlKey&&!e.shiftKey)return run(e,()=>trigger(0,true));
    if(IO.demo&&chord&&(n||mod===3&&e.code==='Space'))return run(e,()=>trigger(n,true));
    // Some keyboard layouts also deliver a DOM event to the focused popup.
    // Share the native path's stale-row and duplicate-event guards.
    if(pad&&chord&&numpad&&ready&&(mask&(1<<(8+n))))return run(e,()=>direct(8+n,epoch,Date.now()));
    if(widget.parked)return;
    if(e.altKey||e.ctrlKey)return;
    if(e.key==='Escape'&&e.target===$('#query')){
      return run(e,()=>{if(e.target.value){e.target.value='';e.target.dispatchEvent(new Event('input'))}else widget.closeList()});
    }
    if(editable(e.target))return;
    if(e.key==='?'||e.key==='？'||e.shiftKey&&e.code==='Slash')return run(e,helpPage);
    if(e.shiftKey||busy())return;
    if((e.key==='/'||e.code==='Slash')&&!widget.drawer)return run(e,search);
    if(widget.drawer||widget.tucked)return;
    if(n)return run(e,()=>{board.sync();trigger(n)});
    if(!widget.detail||!current())return;
    if(e.code==='KeyR')return run(e,()=>{if(!$('#recheck').disabled)latest(true)});
    if(e.code==='KeyI')return run(e,()=>$('#draft').focus({preventScroll:true}));
    if(e.key==='Enter'&&!e.target.closest('button,a'))return run(e,()=>visit(current()));
  },true);
  return {help:helpPage};
};
