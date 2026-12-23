'use strict';
// Offline integration tests. URL interception is mandatory. No login or real submissions.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),edge=path.join(root,'Edge');
const errors=[];
const pass=s=>console.log('PASS',s);
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.BLINK_CHROMIUM||undefined,
  args:process.env.BLINK_SHELL?['--no-zygote','--disable-gpu']:[]});
 try{
  const ctx=await b.newContext({viewport:{width:408,height:704},serviceWorkers:'block',offline:true});
  ctx.setDefaultTimeout(6200);
  await ctx.route('https://**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>offline</title><main></main>'}));
  const tab=await ctx.newPage(),p=await ctx.newPage();
  for(const page of [p,tab])page.on('pageerror',e=>errors.push(e.message));
  const uri='https://chatgpt.com/c/offline';
  await tab.goto(uri);
  const id='w10@/c/offline',data={
   'tab:10':{id,kind:'web',title:'原对话',tab:10,ready:true,state:'idle',path:'/c/offline',when:Date.now(),activity:4000},
   'tab:99':{id:'w99@/c/second',kind:'web',title:'最近的对话',tab:99,ready:true,state:'idle',path:'/c/second',when:1,activity:6000},
   'tab:95':{id:'w95@/c/third',kind:'web',title:'更早的对话',tab:95,ready:true,state:'idle',path:'/c/third',when:Date.now(),activity:2000}
  };
  let url=uri,frozen=false,discarded=false,phase=null,doc='a',calls=[];
  async function reset(type='rich',extra=''){
   url=uri;frozen=discarded=false;phase=null;doc='a';calls=[];
   await tab.goto(uri);
   await tab.evaluate(({type,extra})=>{
     window.clicked=0;window.submitted='';window.caseName=type;
     const m=document.querySelector('main');
     m.innerHTML='<div data-message-author-role="user">上一题</div><div data-message-author-role="assistant">最新回复<span hidden>不可见</span></div><form><div class="relative after:h-(--thread-composer-bottom-inset)">'+
       (type==='text'?'<textarea id="prompt-textarea"></textarea>':'<div contenteditable="true" class="ProseMirror"><p><br></p></div>')+extra+
       '<button type="button" disabled aria-label="发送提示" class="size-token-button-composer" id="composer-submit-button">↑</button></div></form>';
     if(type==='work'){
       m.querySelector('[data-message-author-role=user]').remove();m.querySelector('[data-message-author-role=assistant]').remove();
       m.insertAdjacentHTML('afterbegin','<section data-turn-transcript><div data-accepted-prompt-id="fake"><div data-user-message-bubble>上一题</div></div><div data-turn-activity-window><div data-turn-recap>不是最终内容</div><div data-turn-response data-local-conversation-final-assistant><div data-chatgpt-assistant-response data-final-response><div data-response-body>最新回复</div></div></div></div></section>');
       m.querySelector('form>div').setAttribute('data-composer-body','');m.querySelector('.ProseMirror').setAttribute('data-composer-markdown','');
       m.querySelector('button').removeAttribute('id');
       m.querySelector('button').setAttribute('aria-label','发送');
     }
     const f=m.querySelector('form'),e=f.querySelector('textarea,.ProseMirror'),send=f.querySelector('button.size-token-button-composer');
     f.onsubmit=evt=>{evt.preventDefault();throw Error('unexpected submit')};
     e.oninput=()=>setTimeout(()=>{send.disabled=false},50);
     send.onclick=()=>{
       clicked++;const s=e.tagName==='TEXTAREA'?e.value:[...e.childNodes].map(n=>n.innerText??n.textContent).join('\n');
       submitted=s;if(type==='noecho')return;
       if(e.tagName==='TEXTAREA')e.value='';else e.innerHTML='<p><br></p>';
       const n=document.createElement('div');n.dataset.messageAuthorRole='user';n.style.whiteSpace='pre-wrap';n.textContent=s;
       if(type==='work'){
         n.removeAttribute('data-message-author-role');n.setAttribute('data-user-message-bubble','');
         const wrap=document.createElement('section');wrap.setAttribute('data-turn-transcript','');wrap.append(n);m.insertBefore(wrap,f);
       }else m.insertBefore(n,f);
     };
   },{type,extra});
   await p.bringToFront();
  }
  await p.exposeFunction('getTab',n=>({id:n,url:n===10?url:'https://chatgpt.com/c/second',frozen,discarded,status:'complete',lastAccessed:1}));
  await p.exposeFunction('getAll',()=>structuredClone(data));
  await p.exposeFunction('saveAll',x=>Object.assign(data,x));
  await p.exposeFunction('drop',k=>delete data[k]);
  await p.exposeFunction('execute',async(arg)=>{
    const {op,x,fn,target,world}=arg;
    if(target.tabId===99&&op==='read')return [{frameId:0,documentId:'other',result:{status:'empty'}}];
    if(op==='read'&&phase==='slow-reader')await new Promise(r=>setTimeout(r,3950));
    calls.push(op);assert.equal(target.tabId,10);assert.equal(world,'ISOLATED');
    if(target.documentIds&&target.documentIds[0]!==doc)throw Error('stale doc');
    const result=await tab.evaluate(({fn,x,op})=>(0,eval)('('+fn+')')(op,x),{fn,x,op});
    if(op==='stage'&&result.status==='staged'){
      if(phase==='replace-preview')await tab.evaluate(()=>{const n=document.querySelector('form img');n.replaceWith(n.cloneNode(true))});
      if(phase==='switch')url='https://chatgpt.com/c/not-this';
      if(phase==='doc')doc='replaced';
      if(phase==='edit')await tab.evaluate(()=>document.querySelector('.ProseMirror').textContent='different');
      if(phase==='late')await tab.evaluate(()=>history.pushState({},'', '/c/not-this'));
      if(phase==='attached')await tab.evaluate(()=>document.querySelector('form').insertAdjacentHTML('afterbegin','<div data-testid="file-preview">file</div>'));
      if(phase==='draft')await p.fill('#draft','我已经改主意啦');
    }
    return [{frameId:0,documentId:'a',result}];
  });
  await p.addInitScript(()=>{
    let listeners=[],win={type:'popup',id:4,top:4,left:50,width:408,height:704};window.visits=0;window.winUpdates=[];window.pins=[];
    window.chrome=window.chrome||{};
    window.chrome.runtime={id:'unit',onMessage:{addListener(){}},sendMessage:async m=>{if(m.op==='visit')visits++;return 'ok'},
      sendNativeMessage:async(_,m)=>{pins.push(m);return {ok:true,pinned:m.on}}};
    window.chrome.tabs={get:getTab,query:async()=>[],update:()=>{throw Error('tab focus')}};
    window.chrome.scripting={executeScript:arg=>execute({target:arg.target,world:arg.world,fn:arg.func.toString(),op:arg.args[0],x:arg.args[1]})};
    window.chrome.windows={getCurrent:async()=>({...win}),update:async(id,delta)=>{winUpdates.push(delta);Object.assign(win,delta)}};
    window.chrome.storage={session:{get:async()=>getAll(),set:async a=>{await saveAll(a);listeners.forEach(fn=>fn(a,'session'))},remove:k=>drop(k)},
     local:{get:async()=>({})},onChanged:{addListener:f=>listeners.push(f)}};
    window.chrome.permissions={contains:async()=>true};
    window.chrome.commands={getAll:async()=>[]};
  });
  await p.goto(pathToFileURL(path.join(edge,'index.html')).href+'?tab=10');
  await p.waitForFunction(()=>document.getElementById('to').textContent==='原对话');
  const draft=p.locator('#draft'),btn=p.locator('#send');
  const get=(name)=>p.locator(name).innerText();
  const status=s=>p.waitForFunction(s=>!document.getElementById('note').hidden&&document.getElementById('note').textContent.includes(s),s);
  assert.deepEqual(await p.locator('.rowTitle').allInnerTexts(),['最近的对话','原对话','更早的对话']);
  pass('sort by activity, independent of tab ID and last reload; keep current target');
  await reset();await p.click('#last');await p.waitForSelector('.replyText');assert.equal(await get('.replyText'),'最新回复');
  await p.getByText('回一句',{exact:true}).click();assert.equal(await p.evaluate(()=>visits),0);
  pass('read only the visible answer and return to the draft without visit');

  // Verify the actual popup dispatch code with a fake, offline site.
  await reset('work');
  await tab.evaluate(()=>{
    const main=document.querySelector('main'),turn=document.createElement('section');
    turn.setAttribute('data-turn-transcript','');
    turn.innerHTML='<div data-accepted-prompt-id="new"><p data-user-message-bubble>第二题</p></div><div data-turn-recap>不可返回的摘要</div><div data-turn-response><div data-response-body></div></div>';
    main.insertBefore(turn,main.querySelector('form'));
    main.querySelector('form').insertAdjacentHTML('beforeend','<button data-composer-stop>停止</button>');
  });
  await p.click('#last');await p.getByText('刷新',{exact:true}).waitFor();
  assert(!(await p.locator('dialog').innerText()).includes('最新回复'));
  await tab.evaluate(()=>{
    const turn=[...document.querySelectorAll('[data-turn-transcript]')].at(-1);
    const update=s=>'<div data-transcript-key><div data-selected-text-overlay-target data-markdown-text-style><p data-markdown-han-text>'+s+'</p></div></div>';
    turn.querySelector('[data-turn-response]').insertAdjacentHTML('beforebegin',
      '<div data-open data-history-section>'+update('第一段进度')+'</div>'+
      '<div data-open><button>已执行 2 条命令</button>'+
      '<div data-tool-call>'+update('内部工具输出')+'</div><div data-reasoning>'+update('隐藏内容')+'</div>'+
      '<div data-turn-recap>'+update('旧摘要')+'</div><div hidden>'+update('隐藏')+'</div>'+
      '<div style="opacity:0">'+update('透明')+'</div><div aria-hidden="true">'+update('不可见')+'</div>'+
      '<div data-transcript-key="tool-a">'+update('工具结果')+'</div>'+
      update('第二段进度')+update('第二段进度')+'</div>');
  });
  await p.getByText('刷新',{exact:true}).click();
  await p.waitForSelector('.replyText');
  assert.equal(await get('.replyText'),'第一段进度\n\n第二段进度');
  assert.match(await get('.peekOrigin'),/进度更新 · 2 条/);
  await tab.evaluate(()=>{
    [...document.querySelectorAll('[data-turn-response]')].at(-1).insertAdjacentHTML('beforebegin','<div data-transcript-key><div data-selected-text-overlay-target data-markdown-text-style><p>第三段进度</p></div></div>');
  });
  await p.getByText('刷新',{exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('.replyText')?.innerText.includes('第三段进度'));
  assert.equal(await get('.replyText'),'第一段进度\n\n第二段进度\n\n第三段进度');
  assert.match(await get('.peekOrigin'),/进度更新 · 3 条/);
  pass('Work public progress, updates after refresh, deduplication and exclusion of tools, private elements and recaps');
  await tab.evaluate(()=>{
    document.querySelectorAll('[data-response-body]')[1].innerHTML='<p>新回复第一部分</p><div data-reasoning>私有</div><i hidden>不可见</i><div data-tool-output>工具文字</div>';
  });
  await p.getByText('刷新',{exact:true}).click();await p.waitForFunction(()=>document.querySelector('.replyText')?.innerText==='新回复第一部分');
  assert.equal(await get('.replyText'),'新回复第一部分');
  assert.match(await get('.peekOrigin'),/生成中/);
  await tab.evaluate(()=>document.querySelectorAll('[data-response-body]')[1].append(document.createTextNode(('最新进度\n').repeat(150))));
  await p.getByText('刷新',{exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('.replyText')?.innerText.includes('最新进度'));
  assert(await p.locator('.replyText').evaluate(n=>n.scrollTop>20));
  await p.click('#close');
  pass('live partial read, refresh to end, skip earlier answers and private or hidden blocks');
  phase='slow-reader';
  await p.click('#last');
  await p.waitForFunction(()=>document.querySelector('dialog')?.innerText.includes('网页响应稍慢'),null,{timeout:4000});
  await p.waitForFunction(()=>document.querySelector('.replyText')?.innerText.includes('最新进度'),null,{timeout:6000});
  assert.equal(await p.evaluate(()=>visits),0);await p.click('#close');phase=null;
  pass('slow progress arriving after the old cutoff replaces the waiting hint without activation');
  const picture=async(method='paste',n=1)=>{
    const old=await p.locator('#photos img').count();
    await p.evaluate(async({method,n})=>{
      const dt=new DataTransfer(),c=document.createElement('canvas');
      c.width=90;c.height=40;
      for(let i=0;i<n;i++){
        const g=c.getContext('2d');g.fillStyle=i?'#7195fc':'#fe5695';g.fillRect(0,0,c.width,c.height);
        const blob=await new Promise(r=>c.toBlob(r));
        dt.items.add(new File([blob],'private-source.png',{type:'image/png'}));
      }
      const node=document.getElementById('draft');
      if(method==='paste')node.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
      else node.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
    },{method,n});
    await p.waitForFunction(k=>document.querySelectorAll('#photos img').length===k,old+n);
  };
  const site=async(method='paste')=>{
    await reset('text',method==='file'?'<input type="file" accept="image/*" multiple hidden>':'');
    await tab.evaluate(()=>{
      const f=document.querySelector('form'),e=f.querySelector('textarea'),s=f.querySelector('button'),input=f.querySelector('input');
      window.uploads=0;window.files=[];
      function upload(list){
        uploads++;files=Array.from(list);
        s.disabled=true;f.setAttribute('aria-busy','true');
        for(const file of files){
          const img=new Image();img.src=URL.createObjectURL(file);img.alt=file.name;
          const card=document.createElement('div');card.dataset.composerAttachment='';card.append(img);
          f.append(card);
        }
        setTimeout(()=>{s.disabled=false;f.removeAttribute('aria-busy')},160);
      }
      if(input)input.onchange=()=>upload(input.files);
      else e.onpaste=event=>{event.preventDefault();upload(event.clipboardData.files)};
      s.onclick=()=>{
        if(f.hasAttribute('aria-busy'))throw Error('premature upload');
        clicked++;submitted=e.value;
        const n=document.createElement('div');n.dataset.messageAuthorRole='user';
        n.append(...Array.from(f.querySelectorAll('img')));const msg=document.createElement('span');msg.setAttribute('data-message-content','');msg.textContent=submitted;
        n.append(msg);e.value='';f.before(n);
      };
    });
  };
  await site();await p.click('#pin');await p.waitForSelector('body.widget');
  const detail=async()=>{await p.click('.task[data-id="w10@/c/offline"] .taskReply');await p.waitForSelector('body.detail')};
  await detail();
  await picture();await picture('drop');
  assert.equal(await tab.evaluate(()=>uploads),0);
  assert(!JSON.stringify(data).includes('image/png'));assert(!JSON.stringify(data).includes('private-source.png'));
  await p.locator('.photoZoom').first().click();await p.waitForSelector('.largeImage');await p.click('#close');
  await p.locator('.photoDelete').first().click();assert.equal(await p.locator('#photos img').count(),1);
  await p.click('#switcher');await p.locator('.row[data-id="w99@/c/second"] .quickReply').click();
  assert.equal(await p.locator('#photos img').count(),0);
  await p.click('#switcher');await p.locator('.row[data-id="w10@/c/offline"] .quickReply').click();
  assert.equal(await p.locator('#photos img').count(),1);
  pass('paste/drop, zoom, removal, image draft isolation and zero transmission before explicit action');
  await btn.click();await status('网页已显示');
  assert.deepEqual(await tab.evaluate(()=>[uploads,clicked,files.length,submitted]),[1,1,1,'']);
  assert.equal(await p.locator('#photos img').count(),0);
  pass('image-only submission via site paste handler, one click and a matching visible receipt');
  await site('file');await detail();await picture('paste',2);await draft.fill('这两张图什么关系？');
  await btn.click();await status('网页已显示');
  assert.deepEqual(await tab.evaluate(()=>[uploads,clicked,files.length,submitted,files[0].name.includes('private-source')]),[1,1,2,'这两张图什么关系？',false]);
  assert.equal(await p.locator('#photos img').count(),0);assert.equal(await p.evaluate(()=>visits),0);
  pass('multiple pictures with text via composer input, hides source filenames and keeps selected tab');
  await site();await detail();await picture();await draft.fill('应保留');phase='replace-preview';
  await btn.click();await status('未完成');assert.equal(await tab.evaluate(()=>clicked),0);
  assert.equal(await p.locator('#photos img').count(),1);assert.equal(await draft.inputValue(),'应保留');
  pass('an attachment replaced before commit cannot submit');
  await site();await tab.evaluate(()=>document.querySelector('form').insertAdjacentHTML('beforeend','<div data-composer-attachment>预存</div>'));
  await btn.click();await status('附件');assert.equal(await tab.evaluate(()=>uploads),0);
  await site();await p.click('#fill');await status('图片已填入');
  assert.deepEqual(await tab.evaluate(()=>[uploads,clicked,document.querySelector('textarea').value]),[1,0,'应保留']);
  assert.equal(await p.locator('#photos img').count(),1);await p.locator('.photoDelete').first().click();await draft.fill('');
  await p.click('#pin');await p.waitForFunction(()=>!document.body.classList.contains('widget'));
  await p.evaluate(()=>{visits=0;pins.length=0;winUpdates.length=0});
  pass('preexisting attachment blocks transfer, fill-only never submits and keeps the original image');
  const txt='一条中文回复 🍃\n带有 <b> 这样的文字。';
  await reset('work');
  await p.click('#last');await p.waitForSelector('.replyText');assert.equal(await get('.replyText'),'最新回复');
  await p.click('#close');await p.click('#diag');await p.waitForFunction(()=>document.querySelector('#dialogBody').textContent.includes('有提问 · 有回复 · 输入框空闲'));await p.click('#close');
  pass('unified work transcript excludes recap and finds actual final response');
  for(const kind of ['rich','text','work']){
   await reset(kind);await draft.fill(txt);
   await btn.evaluate(e=>e.click());assert.equal(calls.length,0);
   await btn.dblclick({timeout:2500}).catch(()=>{});await status('网页已显示');
   assert.equal(await tab.evaluate(()=>clicked),1);assert.equal(await tab.evaluate(()=>submitted),txt);
   assert.deepEqual(calls,['stage','commit']);assert.equal(await draft.inputValue(),'');assert.equal(await p.evaluate(()=>visits),0);
   assert.equal(await p.locator('.rowTitle').first().innerText(),'原对话');
   pass(kind+' one explicit click, no activation, exact multiline echo, no duplicate');
  }
  const go=async (msg='这条不应提交')=>{await draft.fill(msg);await btn.click()};
  for(const [fixture,expected] of [['<button type="button" data-testid="stop-button">停止</button>','生成'],['<span data-testid="file-thumbnail">a</span>','附件'],['<div class="ProseMirror" contenteditable="true"></div>','没准备'],['<div role="dialog">确认</div>','弹窗']]){
    await reset('rich',fixture);await go();await status(expected);assert.equal(await tab.evaluate(()=>clicked),0);
  }
  await reset('text');await tab.fill('textarea','原本的草稿');await go();await status('未覆盖');assert.equal(await tab.inputValue('textarea'),'原本的草稿');
  pass('nonempty composer, generation, attachment, modal, duplicate editors');
  for(const flag of ['frozen','discarded']){
    await reset();frozen=flag==='frozen';discarded=!frozen;await go();await status('休眠');assert.equal(calls.length,0);
  }
  pass('no activation or injection into sleeping tabs');
  for(const key of ['switch','doc','edit','late','attached','draft']){
    await reset();phase=key;await go('改动验证'+key);await status(key==='late'?'变化':key==='doc'?'尚未确认':'未完成');
    await p.waitForFunction(()=>document.querySelector('#sendText').textContent!=='核对中');
    assert.equal(await tab.evaluate(()=>clicked),0);
    if(key==='draft')assert.equal(await draft.inputValue(),'我已经改主意啦');
  }
  pass('fail closed if address, document, attachments, composer or popup draft changes');
  await reset('noecho');await go('不自动重试');await status('尚未确认');
  assert.equal(await draft.inputValue(),'不自动重试');assert.equal(await btn.isDisabled(),true);
  assert.equal(await tab.evaluate(()=>clicked),1);assert.equal(await p.evaluate(()=>visits),0);
  pass('unknown outcome retains draft, no blind second submission');
  await p.click('#pin');await p.waitForSelector('body.widget');await p.waitForTimeout(250);
  await p.click('#fold');await p.waitForSelector('body.tucked');await p.click('#switcher');await p.waitForSelector('body.drawer');
  await p.locator('.row .quickReply').nth(1).click();assert.equal(await p.locator('#list').isVisible(),false);
  await p.click('#pin');await p.waitForFunction(()=>!document.body.classList.contains('widget'));
  const state=await p.evaluate(()=>({pins:pins.map(p=>p.on),changed:winUpdates,visits}));
  assert.deepEqual(state.pins,[true,false]);assert.equal(state.visits,0);assert.equal(state.changed.at(-1).width,408);
  assert.ok(state.changed.every(w=>!Object.hasOwn(w,'focused')));pass('pin, fold, expand, pick, restore window geometry with no focus command');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
