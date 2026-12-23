'use strict';
globalThis.BlinkWidget=({$,notice,filters,paint,icon,cancel,closeRead})=>{
  const body=document.body,pin=$('#pin'),fold=$('#fold'),sw=$('#switcher'),count=$('#miniCount');
  const head=$('header'),cat=$('#cat');
  let active=false,detail=false,drawer=false,tucked=false,busy=false,prior=null,timer=0,seq=0;
  let anchor=null,last=null,drag=null,skipClick=false,retries=0,settle=0,move=null;
  let reconnect=0,failures=0,park=null,parking=false,returning=false,partial=false;
  // Hiding uses the popup's standard minimized state. The frame, registration
  // for F8, in-memory files and per-chat editor all stay in the same window.
  let hideTimer=0,autoHide=false,wakeReady=false,overCat=false,hiding=null;
  const wakeButton=$('#wake');
  function cancelHide(){
    clearTimeout(hideTimer);hideTimer=0;
  }
  function canHide(){
    return !IO.demo&&active&&wakeReady&&prior&&!document.hidden&&!busy&&
      !drag&&!move&&!parking&&!$('#modal').open&&!$('#quit').disabled&&
      !body.classList.contains('inFlight');
  }
  function hideOnce(automatic=false){
    cancelHide();
    if(hiding||!canHide())return;
    const target=prior.id,wasParked=park;
    hiding=(async()=>{
      const w=await chrome.windows.getCurrent();
      if(!canHide()||park!==wasParked||w.id!==target||w.type!=='popup'||w.state==='minimized'||
        (automatic&&(!park||!autoHide||overCat)))return;
      await chrome.windows.update(target,{state:'minimized'});
    })().catch(()=>{notice('暂时无法隐藏，仍保留小猫。',true)}).finally(()=>{hiding=null});
    return hiding;
  }
  function planHide(){
    cancelHide();
    if(!autoHide||!wakeReady||!park||overCat||document.hidden||!active||IO.demo)return;
    hideTimer=setTimeout(()=>hideOnce(true),3000);
  }
  function hideMode(ready,enabled){
    if(wakeReady===ready&&autoHide===enabled)return;
    wakeReady=ready;autoHide=enabled;planHide();
  }
  wakeButton.addEventListener('pointerenter',()=>{overCat=true;cancelHide()});
  wakeButton.addEventListener('pointerleave',()=>{overCat=false;planHide()});
  wakeButton.addEventListener('contextmenu',e=>{
    if(!park||!wakeReady||IO.demo)return;
    e.preventDefault();hideOnce();
  });
  // Keep just over half the outer area visible even at a corner, and leave
  // enough of the header on screen to drag the window back.
  function boundedPosition(x,y,w,h,a=screenArea(),inside=false){
    const lift=inside?0:Math.min(Math.floor(h*.42),bound(outerHeight-innerHeight-6,0,84));
    const top=bound(y,a.y-lift,a.y+a.h-h+(inside?0:Math.max(0,Math.min(h-86,Math.floor(h*.44)))));
    const visibleY=Math.max(1,Math.min(a.y+a.h,top+h)-Math.max(top,a.y));
    const visibleX=inside?w:Math.min(w,Math.max(118,Math.ceil(w*h*.54/visibleY)));
    const left=bound(x,a.x-w+visibleX,a.x+a.w-visibleX);
    return {left,top};
  }
  function beyond(w,a=screenArea()){
    return w.left<a.x-2||w.top<a.y-2||w.left+w.width>a.x+a.w+2||w.top+w.height>a.y+a.h+2;
  }
  const bound=(n,a,b)=>Math.round(Math.max(a,Math.min(n,b)));
  const screenArea=()=>({x:screen.availLeft||0,y:screen.availTop||0,w:screen.availWidth||1280,h:screen.availHeight||800});
  function view(){
    body.classList.toggle('widget',active);
    body.classList.toggle('parked',!!park&&active);
    body.classList.toggle('parkLeft',!!park?.left&&active);
    body.classList.toggle('drawer',drawer&&active&&!park);
    body.classList.toggle('tucked',!!(tucked||park)&&active);
    body.classList.toggle('detail',active&&detail&&!drawer&&!tucked&&!park);
    sw.setAttribute('aria-expanded',String(drawer));
    pin.setAttribute('aria-pressed',String(active));
    pin.title=active?'取消置顶并恢复窗口':'置顶为挂件';
    pin.setAttribute('aria-label',pin.title);
    cat.disabled=!active;
    cat.setAttribute('aria-hidden',String(!active));
    cat.setAttribute('aria-label',tucked?'展开挂件':'收至侧边');
    cat.title=active?(tucked?'单击小猫展开 · 按住拖动':'拖动小猫移到屏幕边缘 · 双击收在侧边'):'';
    fold.title=tucked?'展开任务首页':'收起挂件';fold.setAttribute('aria-label',fold.title);
    fold.replaceChildren(icon(tucked?'unfold':'minus',17));
    if(!park)overCat=false;
    paint();size();planHide();
  }
  function fit(measure=false){
    if(!active||IO.demo||busy||document.hidden)return;
    IO.fit?.(tucked||!!park,measure);
  }
  function settledFit(delay=65,measure=false){
    clearTimeout(settle);
    settle=setTimeout(()=>fit(measure),delay);
  }
  function connect(){
    if(!active||IO.demo||busy)return;
    clearTimeout(reconnect);
    retries=0;
    IO.frame?.(event=>{
      if(!active)return;
      if(event==='ready')settledFit();
      if(event==='measure')settledFit(80,true);
      if(event==='fit'){retries=0;failures=0}
      if(event==='skip'&&retries++<3)settledFit(150*retries,true);
      if(event==='error'){
        clearTimeout(reconnect);
        if(failures<3)reconnect=setTimeout(connect,[400,1250,3500][failures++]);
        else notice('窗口助手暂时没有连接。可取消置顶后再试。',true);
      }
    });
  }
  function remember(w){
    const a=screenArea(),right=w.left+w.width/2>a.x+a.w/2,bottom=w.top+w.height/2>a.y+a.h/2;
    anchor={right,bottom,x:w.left+(right?w.width:0),y:w.top+(bottom?w.height:0)};
  }
  // Keep the chosen corner anchored. Opening the reader/list near an edge may
  // shift the window temporarily, but collapsing returns to the same corner.
  async function position(){
    if(!active||IO.demo||!prior||drag||move||busy)return;
    const version=++seq;
    const w=await chrome.windows.getCurrent();
    if(version!==seq||!active||busy||drag||move||w.state==='minimized'||w.id!==prior.id)return;
    const a=screenArea(),doc=$('#modal').open;
    const border=bound(outerHeight-innerHeight,25,105);
    const width=Math.min(park?128:tucked&&!doc?260:368,a.w-6);
    const panel=Math.ceil($('.panel').getBoundingClientRect().height);
    const content=park?46:doc?490:tucked?48:drawer?456:bound(panel,96,616);
    const height=Math.min(a.h-5,content+border);
    let left,top;
    if(park){
      // A browser can enforce a larger minimum width. Reposition at most once.
      const actual=park.width||width,shown=Math.max(68,Math.ceil(actual*.55));
      left=park.left?a.x-actual+shown:a.x+a.w-shown;
      if(park.flush)left=park.left?a.x:a.x+a.w-actual;
      top=bound(park.y,a.y,a.y+a.h-height);
    }else{
      if(!anchor||(!returning&&last&&(Math.abs(last.left-w.left)>4||Math.abs(last.top-w.top)>4)))remember(w);
      const inside=returning||doc;
      ({left,top}=boundedPosition(anchor.x-(anchor.right?width:0),anchor.y-(anchor.bottom?height:0),width,height,a,inside||!partial));
    }
    const goalWidth=park?.width||width;
    if(Math.abs(w.height-height)>1||w.width!==goalWidth||Math.abs(w.top-top)>1||Math.abs(w.left-left)>1){
      let out;
      try{out=await chrome.windows.update(w.id,{height,width:goalWidth,top,left})}
      catch{
        if(!active||version!==seq)return;
        // If this Edge build rejects partially visible popups, dock flush.
        left=bound(left,a.x,a.x+a.w-goalWidth);top=bound(top,a.y,a.y+a.h-height);
        if(park)park.flush=true;
        out=await chrome.windows.update(w.id,{height,width:goalWidth,top,left});
      }
      if(version!==seq||!active)return;
      last=out||{height,width:goalWidth,top,left};
      if(park&&out&&out.width>goalWidth&&!park.width){park.width=out.width;size()}

    }else last=w;
    if(version!==seq||!active)return;
    if(returning&&!park){remember(last);partial=false;returning=false}
    settledFit();
  }
  function size(){
    if(!active)return;
    clearTimeout(timer);timer=setTimeout(()=>position().catch(()=>{}),32);
  }
  // F8 toggles the edge tab. A partially hidden or minimized window always
  // comes back on the first press. Keep the draft and reader exactly in place.
  async function edge(){
    cancelHide();
    if(hiding)await hiding;
    if(!active||busy||parking||drag||move||$('#modal').open||body.classList.contains('inFlight'))return;
    parking=true;
    try{
      const w=IO.demo?{left:500,top:10,width:355,height:300,state:'normal'}:await chrome.windows.getCurrent();
      if(!active||!IO.demo&&(w.id!==prior?.id||w.type!=='popup'))return;
      if(park||tucked||partial||(!IO.demo&&beyond(w))||w.state==='minimized'){
        const saved=park;
        if(w.state==='minimized')await IO.focusWidget?.();
        if(saved)anchor=saved.anchor;
        park=null;tucked=false;partial=false;returning=true;last=null;
        view();
        if(!IO.demo){clearTimeout(timer);await position();await IO.focusWidget?.()}
        if(saved?.focus?.isConnected&&saved.focus.getClientRects().length)saved.focus.focus({preventScroll:true});
        else $(drawer?'#list':detail?'#reader':'#watchRows').focus({preventScroll:true});
      }else{
        remember(w);const a=screenArea();
        park={left:w.left+w.width/2<a.x+a.w/2,y:w.top,anchor:{...anchor},focus:document.activeElement};
        view();
        if(!IO.demo){clearTimeout(timer);await position()}
      }
    }catch{park=null;returning=true;view();notice('暂时无法贴边，已尝试把挂件移回屏幕内。',true)}
    finally{parking=false}
  }
  $('#wake').onclick=edge;
  // Count a double-click only when it started on the expanded widget.
  // A second click after unfolding must not immediately park it again.
  let canDoubleClick=false;
  cat.addEventListener('click',e=>{
    if(!active||park||skipClick)return;
    const expand=tucked||partial;
    const toggle=expand||e.detail===0||(e.detail===2&&canDoubleClick);
    canDoubleClick=e.detail===1&&!expand;
    if(toggle)edge();
  });
  function closeList(){
    if(!active||!drawer)return;
    drawer=false;view();
    $(detail?'#reader':'#watchRows').focus({preventScroll:true});
  }
  function showList(f){
    cancel();if(drawer&&$('[data-f='+f+']').getAttribute('aria-pressed')==='true')return closeList();
    if(partial)returning=true;
    park=null;tucked=false;drawer=true;filters('all');if(f!=='all')filters(f);
    view();$('#list').scrollTop=0;
  }
  function clearFrame(){
    cancelHide();overCat=false;wakeReady=false;
    clearTimeout(timer);clearTimeout(settle);clearTimeout(reconnect);
    failures=0;IO.release?.();
    seq++;anchor=last=park=null;partial=returning=false;
  }
  async function toggle(login=false){
    if(busy)return;
    cancel();busy=true;pin.disabled=true;pin.classList.add('working');
    const on=!active;
    try{
      if(on&&!IO.demo){
        const w=await chrome.windows.getCurrent();
        if(w.type!=='popup')return notice('请用工具栏的蓝猫打开独立小窗，再点图钉。',true);
        prior={id:w.id,left:w.left,top:w.top,height:w.height,width:w.width,state:w.state};
      }
      if(!on)clearFrame();
      const r=IO.demo?'ok':await IO.pin(on,login);
      if(r!=='ok'){
        if(!on&&tucked){tucked=false;view()}
        return notice(r==='denied'?'置顶需要允许本机通信。':r==='missing'?'置顶需要本机组件。请运行 Codex 文件夹里的 Connect.cmd。':'未能确认窗口置顶状态。请重试或关闭小窗。',true,true);
      }
      if(on&&login){
        const a=screenArea();
        const y=a.y+Math.round(a.h*.22);
        // Keep an unclipped, useful restore size if the pin is later removed.
        prior.width=Math.min(428,a.w);prior.height=Math.min(730,a.h);
        prior.left=a.x+Math.max(0,a.w-prior.width-14);
        prior.top=bound(y,a.y,a.y+a.h-prior.height);
        anchor={right:true,bottom:false,x:a.x+a.w-14,y};
        park={left:false,y,anchor:{...anchor},focus:null};
      }
      closeRead();active=on;detail=false;drawer=false;tucked=false;seq++;notice('');view();
      if(IO.demo)return;
      if(on){
        if(prior.state==='maximized')await chrome.windows.update(prior.id,{state:'normal'});
        sessionStorage.setItem('blinkWidget',JSON.stringify(prior));
      }else{
        sessionStorage.removeItem('blinkWidget');
        if(prior){
          const {id,top,left,width,height,state}=prior;
          await chrome.windows.update(id,{top,left,width,height});
          if(state==='maximized')await chrome.windows.update(id,{state});
        }
        prior=null;
      }
    }catch{notice('窗口大小或置顶状态未能确认，请重试。',true,true)}
    finally{busy=false;pin.disabled=false;pin.classList.remove('working');if(active){connect();size()}}
  }
  function home(){
    if(!active)return;
    cancel();closeRead();park=null;drawer=tucked=detail=false;returning=true;view();
    $('#watchRows').focus({preventScroll:true});
  }
  function inspect(){
    if(!active)return;
    if(partial)returning=true;
    park=null;drawer=tucked=false;detail=true;view();
  }
  $('#detailClose').onclick=home;
  // Only drag the current extension popup. Do not synthesize mouse/keyboard
  // input, activate another window, or trap regular clicks on the controls.
  function queueMove(d){
    if(move||!d.w||!d.dirty||!active||busy)return;
    const w=d.w,a=screenArea();
    const {left,top}=boundedPosition(w.left+d.dx,w.top+d.dy,w.width,w.height,a);
    partial=beyond({...w,top,left},a);
    returning=false;
    d.dirty=false;last={...w,top,left};remember(last);
    move=chrome.windows.update(w.id,{top,left}).then(out=>{
      if(out&&active){last=out;partial=beyond(out);remember(out)}
    }).catch(()=>{last=null;anchor=null;partial=false}).finally(()=>{
      move=null;
      if(d.dirty&&(!drag||drag===d))queueMove(d);
      else if(!drag)size()
    });
  }
  head.addEventListener('pointerdown',e=>{
    skipClick=false;
    if(!active||busy||park||drag||e.button!==0||!e.isPrimary||IO.demo||!prior||e.target.closest('button:not(#switcher):not(#cat)'))return;
    clearTimeout(timer);
    const d=drag={id:e.pointerId,x:e.screenX,y:e.screenY,dx:0,dy:0,dirty:false,moved:false};
    ++seq;
    const holder=e.target.closest('#switcher,#cat')||head;
    holder.setPointerCapture(e.pointerId);
    chrome.windows.getCurrent().then(w=>{
      if(w.id!==prior?.id||w.type!=='popup'||(drag&&drag!==d))return;
      d.w=w;queueMove(d);
    }).catch(()=>{});
  });
  head.addEventListener('pointermove',e=>{
    const d=drag;if(!d||e.pointerId!==d.id)return;
    d.dx=e.screenX-d.x;d.dy=e.screenY-d.y;
    if(!d.moved&&Math.hypot(d.dx,d.dy)<4)return;
    d.moved=true;d.dirty=true;skipClick=true;canDoubleClick=false;
    head.classList.add('dragging');queueMove(d);
  });
  function up(e){
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;drag=null;head.classList.remove('dragging');
    if(d.moved)queueMove(d);else size();
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])head.addEventListener(event,up);
  head.addEventListener('click',e=>{
    if(skipClick&&e.detail>0){e.preventDefault();e.stopImmediatePropagation()}
    skipClick=false;
  },true);
  sw.onclick=()=>drawer?closeList():showList(Number($('#runNumber').textContent)?'run':'all');count.onclick=()=>showList(count.classList.contains('fresh')?'unread':'all');
  fold.onclick=()=>{cancel();drawer=false;tucked=!tucked;view()};
  pin.onclick=()=>toggle();
  $('#quit').onclick=()=>{
    if(!active||busy)return;
    if(IO.demo)return toggle();
    if(body.classList.contains('inFlight'))return notice('请等这条消息核对完成再关闭。',true);
    window.close();
  };
  $('dialog').addEventListener('close',size);
  new MutationObserver(size).observe($('dialog'),{attributes:true,attributeFilter:['open']});
  new ResizeObserver(size).observe($('.panel'));
  // Coalesce browser resize bursts. Never write a frame on focus or blur.
  window.addEventListener('resize',size);
  document.addEventListener('visibilitychange',()=>{
    if(!active||IO.demo)return;
    paint();
    if(document.hidden){cancelHide();overCat=false;clearTimeout(settle);IO.frameHidden?.()}
    else{size();settledFit(130);planHide()}
  });
  window.addEventListener('pagehide',clearFrame);
  if(!IO.demo){
    // Only the local Windows login page may request a passive start. Never
    // request a permission, focus the composer or cancel a pending send.
    let touched=false;
    for(const name of ['pointerdown','keydown','input'])window.addEventListener(name,()=>{touched=true},{capture:true,once:true});
    async function begin(id){
      const w=await chrome.windows.getCurrent();
      if(w.type!=='popup'||w.incognito||id!=null&&(id!==w.id||w.focused||w.alwaysOnTop)||
         active||busy||touched||$('#modal').open||$('#quit').disabled||
         body.classList.contains('inFlight')||$('#photos').childElementCount)return;
      await toggle(true);
    }
    chrome.runtime.onMessage.addListener((m,s,answer)=>{
      if(m?.op!=='login19'||s.id!==chrome.runtime.id||s.url!==chrome.runtime.getURL('login.html')||
         !Number.isInteger(m.windowId)||m.windowId<1)return;
      begin(m.windowId).then(()=>answer(active),()=>answer(false));return true;
    });
    try{
      const old=JSON.parse(sessionStorage.getItem('blinkWidget')||'null');
      if(location.search==='?login=1'){
        history.replaceState(null,'',location.pathname);
        begin(null).catch(()=>{});
      }else if(old)chrome.windows.getCurrent().then(w=>{
        if(w.id===old.id&&w.alwaysOnTop&&w.type==='popup'){active=true;prior=old;view();connect()}
        else sessionStorage.removeItem('blinkWidget');
      }).catch(()=>{});
    }catch{}
  }
  return {edge,hideMode,hideOnce,get parked(){return !!park},closeList,list:showList,reset:home,home,inspect,size,get detail(){return active&&detail&&!drawer&&!tucked&&!park},get active(){return active},get tucked(){return !!(tucked||park)},get drawer(){return drawer&&!park}};
};
