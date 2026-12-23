'use strict';
/* Real Chromium DOM, isolated fake chats, no connection to real sites.
   The runtime bridge is stubbed here. worker.test.cjs exercises worker.js separately.
   BLINK_CHROMIUM / BLINK_SHELL allow an existing browser or headless-shell executable. */
const path=require('node:path'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),edge=path.join(root,'Edge');
const demo=process.env.BLINK_DEMO||path.join(root,'Blink-试玩.html');
let passed=0;const status=name=>console.log('PASS',++passed,name);
const errors=[];
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.BLINK_CHROMIUM||undefined,
   args:process.env.BLINK_SHELL?['--no-zygote','--single-process','--disable-gpu']:[]});
 try{
  const ctx=await b.newContext({viewport:{width:390,height:812}});
  ctx.setDefaultTimeout(4100);
  const pages=[];
  async function page(){
    const p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    pages.push(p);return p;
  }
  const html='<!doctype html><html><head><meta charset="utf-8"><title>隔离测试页面</title></head><body><main><form></form></main></body></html>';
  await ctx.route('https://**/*',r=>r.fulfill({status:200,contentType:'text/html',body:html}));
  const tab=await page(),panel=await page();
  const pageURL=pathToFileURL(path.join(edge,'index.html')).href+'?tab=10';
  const fixture='https://chatgpt.com/c/test-01';
  await tab.goto(fixture);
  await tab.evaluate(()=>{
    window.signals=[];window.handlers=[];window.submits=0;
    document.querySelector('form').onsubmit=e=>{e.preventDefault();window.submits++};
    window.chrome=window.chrome||{};
    window.chrome.runtime={id:'unit',onMessage:{addListener:f=>handlers.push(f)},sendMessage:async m=>{
      if(m.op==='prefs')return {cache:false,light:false};
      if(m.op==='state'){signals.push(m);await window.report(m)}
      return true;
    }};
    window.ask=m=>new Promise(resolve=>handlers[0](m,{id:'unit'},resolve));
  });
  let panelLoaded=false;
  const cached={};
  await tab.exposeFunction('report',async m=>{
    const t={...m,id:'w10@'+m.path,kind:'web',title:'流水线',tab:10,when:Date.now(),unread:!!m.update};
    cached['tab:10']=t;
    if(panelLoaded)await panel.evaluate(t=>window.setTab(t),t);
  });
  await tab.addScriptTag({path:path.join(edge,'observe.js')});
  await tab.waitForFunction(()=>signals.some(x=>x.state==='load'));
  await panel.exposeFunction('bridgeFill',async m=>tab.evaluate(m=>ask(m),m));
  await panel.exposeFunction('store',async entries=>Object.assign(cached,entries));
  await panel.exposeFunction('retrieve',async()=>cached);
  await panel.addInitScript(()=>{
    let listeners=[];
    const send=async m=>{
      if(m.op==='visit')window.visited=m.id;
      return 'ok';
    };
    window.chrome=window.chrome||{};
    window.chrome.runtime={id:'unit',onMessage:{addListener(){}},sendMessage:send};
    window.setTab=async t=>listeners.forEach(fn=>fn({['tab:'+t.tab]:t},'session'));
    window.chrome.storage={session:{get:async()=>window.retrieve(),set:async d=>window.store(d),remove:async()=>{}},
      local:{get:async()=>({})},onChanged:{addListener:f=>listeners.push(f)}};
    window.chrome.tabs={get:async()=>({url:'https://chatgpt.com/c/test-01'}),sendMessage:async(_,msg)=>window.bridgeFill(msg)};
    window.chrome.commands={getAll:async()=>[]};
  });
  await panel.goto(pageURL);panelLoaded=true;
  await panel.waitForFunction(()=>document.querySelector('#to').textContent==='流水线');
  const draft=panel.locator('#draft'),fill=panel.locator('#fill');
  const text='为什么是四倍？\n试一下中文、<b> 原样、🍃。';
  await draft.fill(text);await fill.click();assert.match(await fill.innerText(),/取消等待/);
  await draft.fill(text+'a');assert.match(await fill.innerText(),/就绪后填入/);
  await draft.fill(text);await fill.click();
  await tab.evaluate(()=>{document.querySelector('form').innerHTML='<textarea id="prompt-textarea"></textarea>'});
  await panel.waitForFunction(()=>window.visited==='w10@/c/test-01');
  assert.equal(await tab.locator('textarea').inputValue(),text);
  assert.equal(await tab.evaluate(()=>submits),0);status('delayed composer, cancel on edit, multiline, no submit');
  await draft.fill('保留原文字');await fill.click();await panel.waitForFunction(()=>document.querySelector('#note').textContent.includes('没覆盖'));
  assert.equal(await tab.locator('textarea').inputValue(),text);status('nonempty textarea is not overwritten');
  panelLoaded=false;await panel.reload();panelLoaded=true;
  await panel.waitForFunction(()=>document.getElementById('draft').value==='保留原文字');
  status('session draft restored after panel reload');
  const ask=(m)=>tab.evaluate(m=>ask(m),m);
  const send={op:'fill',text:'一句话',path:'/c/test-01'};
  await tab.evaluate(()=>{
    document.querySelector('form').innerHTML='<textarea id="prompt-textarea" hidden></textarea><div id="prompt-textarea" contenteditable="true"><p><br></p></div>';
  });
  assert.equal(await ask({...send,expires:Date.now()-1500}),'wait');
  assert.equal(await ask(send),'ok');
  assert.equal(await tab.locator('[contenteditable]').innerText(),send.text);assert.equal(await ask(send),'busy');
  await tab.evaluate(()=>document.querySelector('[contenteditable]').innerHTML='<p><br></p>');
  const multi=await ask({...send,text});assert.equal(multi,'ok');
  assert.equal((await tab.locator('[contenteditable] p').allTextContents()).join('\n'),text);assert.equal(await tab.evaluate(()=>submits),0);
  status('contenteditable single/multiline, hidden fallback ignored');
  await tab.evaluate(()=>{
    document.querySelector('[contenteditable]').innerText='';
    const el=document.createElement('button');el.dataset.testid='stop-button';el.textContent='停止';document.body.append(el);
  });
  await tab.waitForFunction(()=>signals.at(-1)?.state==='run');
  assert.equal(await ask(send),'wait');
  await tab.evaluate(()=>document.querySelector('button').remove());
  await tab.waitForFunction(()=>signals.some(s=>s.update));
  await panel.waitForFunction(()=>document.getElementById('count').textContent==='1');
  status('stop-button lifecycle and updates, no fill while running');
  await tab.evaluate(()=>{
    document.querySelector('main').insertAdjacentHTML('afterbegin','<div data-message-author-role="assistant">这段可见<span hidden>这段不可见</span></div>');
  });
  await ask({op:'ping',prefs:{cache:false,light:false}});assert.equal(await tab.evaluate(()=>signals.at(-1).snippet),'');
  await ask({op:'ping',prefs:{cache:true,light:true}});assert.equal(await tab.evaluate(()=>signals.at(-1).snippet),'这段可见');
  assert.equal(await tab.locator('style').count(),1);
  await ask({op:'ping',prefs:{cache:false,light:false}});assert.equal(await tab.locator('style').count(),0);
  status('opt-in rendered snippet and reversible light mode');
  await tab.evaluate(()=>{
    document.querySelector('form').innerHTML='<div class="ProseMirror" contenteditable="true"></div><section class="group/home-composer-layout"><div class="ProseMirror" contenteditable="true"><p><br></p></div></section>';
  });
  assert.equal(await ask(send),'ok');assert.equal(await tab.locator('section .ProseMirror').innerText(),send.text);
  assert.equal(await tab.locator('form > .ProseMirror').innerText(),'');
  await tab.evaluate(()=>{document.querySelector('section').setAttribute('role','dialog')});
  assert.equal(await ask(send),'wait');
  await tab.evaluate(()=>{document.querySelector('section').removeAttribute('role');document.querySelector('section').insertAdjacentHTML('beforeend','<div class="ProseMirror" contenteditable="true"></div>')});
  assert.equal(await ask(send),'wait');
  status('new ChatGPT composer, no writing to an unrelated editor or ambiguous fields');
  await tab.evaluate(()=>{
    document.querySelector('form').innerHTML='<div class="relative after:h-(--thread-composer-bottom-inset)"><div class="ProseMirror" contenteditable="true"></div><button aria-label="停止" class="size-token-button-composer">□</button></div>';
  });
  await ask({op:'ping'});assert.equal(await tab.evaluate(()=>signals.at(-1).state),'run');
  assert.equal(await tab.evaluate(()=>signals.at(-1).ready),true);
  assert.equal(await ask(send),'wait');
  await tab.evaluate(()=>document.querySelector('button').remove());
  await tab.waitForFunction(()=>signals.at(-1).state==='idle');
  assert.equal(await ask(send),'ok');
  status('live chat layout with thread footer and short Chinese stop button');
  await tab.evaluate(()=>history.pushState({},'', '/c/other'));
  assert.equal(await ask(send),'changed');await ask({op:'ping'});
  await panel.waitForFunction(()=>document.querySelector('#to').textContent.includes('已离开'));
  assert.equal(await draft.inputValue(),'保留原文字');
  await panel.locator('.quickReply').first().click();
  assert.equal(await draft.inputValue(),'');await panel.locator('#drafts').click();assert((await panel.locator('dialog').innerText()).includes('保留原文字'));await panel.locator('#close').click();
  status('SPA change fails closed, keeps prior draft in folder');
  if(fs.existsSync(demo)){
    const p=await page();await p.goto(pathToFileURL(demo).href+'#full');
    for(const width of [320,390,980,1240]){
      await p.setViewportSize({width,height:770});assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
    }
    status('offline preview covers phone, tablet and laptop widths');
    await p.locator('#draft').fill('我在手机上写');await p.locator('#fill').click();
    await p.waitForFunction(()=>document.querySelector('#other').value==='我在手机上写',null,{timeout:8500});
    assert((await p.locator('#note').textContent()).includes('尚未发送'));
    status('six-second waiting simulation, text lands in mock page');
    await p.setViewportSize({width:390,height:790});
    await p.locator('.row').filter({hasText:'海边电台'}).locator('.quickReply').click();assert.equal(await p.locator('#draft').inputValue(),'');
    await p.locator('#draft').fill('再一段');await p.locator('#fill').click();
    await p.locator('.mobileOther').waitFor();assert.equal(await p.locator('.mobileOther').inputValue(),'再一段');
    await p.locator('#close').click();await p.locator('.row').filter({hasText:'摄影入门'}).locator('.quickReply').click();
    assert.equal(await p.locator('#draft').inputValue(),'我在手机上写');
    await p.locator('button[data-f=unread]').click();assert.equal(await p.locator('.row').count(),2);
    await p.locator('#next').click();await p.locator('#close').click();
    assert.equal(await p.locator('#count').textContent(),'1');
    await p.locator('#settings').click();await p.locator('#opt-cache').click();await p.locator('#close').click();
    await p.locator('#plus').click();assert((await p.locator('#to').innerText()).includes('新对话'));
    status('phone handoff, separate drafts, next, preferences, new chat');
    for(let j=0;j<10;j++)await p.locator('#plus').click();
    await p.locator('#search').click();await p.locator('#query').fill('书店客流');assert.equal(await p.locator('.row').count(),1);
    assert(await p.evaluate(()=>document.querySelector('#draft').getBoundingClientRect().top>=0));
    await p.locator('#dismiss').click();assert.equal(await p.locator('.row').count(),15);
    status('15 tabs, pinned editor, filtered search and reset');
  }
  assert.deepEqual(errors,[]);status('no uncaught exceptions');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
