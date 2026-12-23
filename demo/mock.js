'use strict';
globalThis.IO=(()=>{
  document.body.classList.add('demo');
  const $=s=>document.querySelector(s);
  $('#tag').textContent='试玩';
  const hint=document.createElement('div');hint.className='demoOnly';hint.id='demoHint';
  hint.innerHTML='离线试玩　·　点整行进原对话，点气泡看进度、写回复<br>点小键盘查看全部快捷键。 <button>完整窗口</button>';
  hint.hidden=false;
  document.querySelector('.wrap').append(hint);
  hint.querySelector('button').onclick=()=>$('#pin').click();
  let paint,select,callback,chosen,timer,remaining=6000;
  const prefs={cache:true};
  const list=[
    {id:'learn',tab:1,kind:'web',title:'摄影入门 · 夜景曝光',when:Date.now(),state:'load',ttfb:138,ready:false,first:null,maxTask:96,clip:'先把相机固定在三脚架上。下一步，试着延长曝光时间，观察车灯拖出的光轨。'},
    {id:'music',tab:2,kind:'web',title:'海边电台 · 片头曲',when:Date.now()-72000,state:'idle',unread:true,ready:true,ttfb:95,first:820,maxTask:72,snippet:'让最后三个音留在高声部，下一句换成低音区的回答。中间留半拍空白，就像有人接住了这句旋律。'},
    {id:'budget',kind:'codex',title:'记账工具 · 单元测试',when:Date.now()-140000,state:'done',unread:true},
    {id:'visits',tab:3,kind:'web',title:'书店客流分析',when:Date.now()-49000,state:'run',ready:true,ttfb:117,first:663,maxTask:142}
  ];
  if(location.hash!=='#full'){
    list.push({id:'harbor',kind:'codex',title:'海港小镇 · 场景渲染',when:Date.now()-213000,state:'run'},
      {id:'talk',tab:4,kind:'web',title:'植物图鉴 · 绣球花',when:Date.now()-18000,state:'run',ready:true},
      {id:'novel',tab:5,kind:'web',title:'科幻短篇 · 雨夜',when:Date.now()-675000,state:'idle',ready:true});
  }
  const contents={},progress=new Map(),snippets=new Map(list.map(t=>[t.id,t.snippet]));
  const redraw=()=>paint({list:list.map(t=>({...t})),prefs:{...prefs},drafts:{}});
  const find=t=>list.find(a=>a.id===t?.id);
  function show(){
    const t=find(chosen)||list[0];
    $('#otherTitle').textContent=t.title;
    const waiting=t.state==='load';
    $('#otherState').textContent=waiting?(timer?'网页加载中 · '+(remaining/1000).toFixed(1)+' 秒':'输入几个字，启动 6 秒等待'):
       t.kind==='codex'?'Codex · 手动粘贴':t.state==='run'?'正在生成…':contents[t.id]?'草稿已填入，等你确认':'输入框已就绪';
    const input=$('#other');input.disabled=waiting||t.state==='run';
    if(input.value!==(contents[t.id]||''))input.value=contents[t.id]||'';
    $('#bar').style.width=waiting?Math.max(2,100-remaining/60)+'%':'100%';
  }
  function begin(){
    if(!chosen||chosen.id!==list[0].id||list[0].state!=='load'||timer)return;
    const deadline=Date.now()+remaining;
    timer=setInterval(()=>{
      remaining=Math.max(0,deadline-Date.now());
      if(remaining===0){
        clearInterval(timer);timer=null;
        Object.assign(list[0],{state:'idle',ready:true,first:6000,when:Date.now()});redraw();
      }
      show();
    },100);
  }
  function replay(){
    clearInterval(timer);timer=null;remaining=6000;contents.learn='';
    Object.assign(list[0],{state:'load',ready:false,first:null,when:Date.now()});redraw();select(1);show();begin();
  }
  function setOther(t,v){contents[t.id]=v;show()}
  let history=[],cursor=-1;
  return {demo:true,initial:location.hash==='#full'?1:2,enable:c=>callback=c,
    async start(render,pick){
      select=pick;paint=render;redraw();show();if(location.hash!=='#full'){
        $('#pin').click();
        setTimeout(()=>{
          const w=list.find(t=>t.id==='harbor');
          Object.assign(w,{state:'done',unread:true,when:Date.now()});
          snippets.set('harbor','场景渲染结束。已经生成了灯塔和码头两个视角的预览。');redraw();show();
        },16500);
      }
      $('#other').oninput=e=>setOther(chosen,e.target.value);
      $('#resetOther').onclick=()=>setOther(chosen,'');
    },selected:t=>{chosen=t;show()},save:async()=>true,begin,replay,
    async newTab(){
      const tab=list.length+2;
      const t={id:'new'+tab,tab,kind:'web',title:'新对话 '+(tab-5),state:'idle',when:Date.now(),ready:true,first:814,ttfb:105};
      list.push(t);redraw();return t;
    },
    async step(by){
      const i=cursor+by;
      if(!history[i])return 'end';
      cursor=i;return IO.visit(find({id:history[i]}),true);
    },
    async visit(t,restore=false){
      if(!restore&&history[cursor]!==t.id){
        history=history.slice(0,++cursor);history.push(t.id);
      }
      find(t).unread=false;redraw();if(!document.body.classList.contains('widget'))select(t.tab);if(t.kind==='codex'||innerWidth<860||document.body.classList.contains('widget'))callback.mockPage(t);else show();return 'ok'},
    async read(t){find(t).unread=false;redraw()},
    async fill(t,text){
      if(find(t).state!=='idle')return 'wait';
      if(contents[t.id])return 'busy';
      setOther(t,text);return 'ok';
    },other:t=>contents[t.id]||'',setOther,filled:show,
    async clearClip(t){find(t).clip='';redraw()},
    async set(k,v){prefs[k]=v;for(const t of list)t.snippet=v?snippets.get(t.id):'';redraw();return true},
    supported:t=>t?.kind==='web',
    async send(t,text,valid,files=[],fillOnly=false){
      const a=find(t);if(a.state!=='idle')return {status:'wait'};
      if(contents[a.id])return {status:'busy'};
      await new Promise(r=>setTimeout(r,180));
      if(!valid())return {status:'changed'};
      if(fillOnly){
        setOther(t,text+'　[模拟附图 '+files.length+' 张]');return {status:'filled'};
      }
      a.state='run';a.when=Date.now();progress.set(a.id,0);a.unread=false;redraw();show();
      setTimeout(()=>{
        a.state='idle';a.when=Date.now();a.unread=true;
        a.snippet='模拟回复 · '+(files.length?'已收到 '+files.length+' 张图片。':'')+(text?'你刚写了「'+text.slice(0,50)+'」。':'')+'现在可以直接接着聊。';
        snippets.set(a.id,a.snippet);redraw();show();
      },2400);
      return {status:'echo'};
    },
    async last(t){
      const a=find(t);if(!a)return {status:'changed'};
      if(a.state==='run'){
        const parts=a.id==='harbor'?['灯塔外墙已经渲染完成。','正在检查沙地和海水的接缝。']:a.id==='talk'?['先从叶片和花序的形状开始。','把伞形花序和球形花序分成两组。']:a.id==='visits'?['先把不同日期按星期分组。','先看每一组的数量，再对比出现时刻。','如果排序不变，就可以把最常出现的三组放在第一屏。']:['我已经看到你的消息了。','先来看其中最有意思的一点。'];
        const n=Math.min((progress.get(a.id)||0)+1,parts.length);progress.set(a.id,n);
        return {status:'ok',partial:true,progress:n,text:parts.slice(0,n).join('\n\n')};
      }
      return {status:'ok',text:snippets.get(t.id)||a.clip||'这是模拟页面的最近一条回复。'}
    },
    async sent(){},async measure(){}
  };
})();
