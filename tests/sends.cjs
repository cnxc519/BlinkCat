'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const pass=x=>console.log('PASS',x),edge=path.resolve(__dirname,'../Edge');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.BLINK_CHROMIUM||undefined,args:process.env.BLINK_SHELL?['--no-zygote','--disable-gpu']:[]});
 try{
  const ctx=await b.newContext({offline:true});
  await ctx.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<meta charset="utf-8"><main><div data-message-author-role="user" data-message-id="old">Q</div><div data-message-author-role="assistant">A</div><form><textarea id="prompt-textarea"></textarea><button type="button" data-testid="send-button">发送</button></form></main>'}));
  const p=await ctx.newPage();const error=[];p.on('pageerror',e=>error.push(e.message));
  async function load(pathname){
    await p.goto('https://chatgpt.com'+pathname);await p.bringToFront();
    await p.evaluate(()=>{
      window.memo={};window.calls=0;window.chrome=window.chrome||{};
      chrome.storage={local:{get:async k=>({...memo}),set:async v=>{calls++;Object.assign(memo,v)}}};
      const form=document.querySelector('form');
      window.echo=(work=false)=>{
        const holder=document.createElement('section');
        holder.innerHTML=work?'<div data-turn-transcript><article data-accepted-prompt-id="work"><p data-user-message-bubble>新一轮</p></article></div>':'<div data-message-author-role="user" data-message-id="msg-2">新问题</div>';
        form.before(holder);
      };
    });
    await p.addScriptTag({path:path.join(edge,'turns.js')});await p.addScriptTag({path:path.join(edge,'turns.js')});
  }
  await load('/c/test');
  await p.fill('textarea','只打字');await p.keyboard.press('Shift+Enter');await p.click('button');
  await p.evaluate(()=>document.querySelector('main').insertAdjacentHTML('afterbegin','<section data-message-author-role="assistant">A2</section>'));
  await p.waitForTimeout(250);assert.equal(await p.evaluate(()=>calls),0);
  pass('draft input, a failed send and assistant updates do not move the slot');
  await p.evaluate(()=>echo());await p.waitForFunction(()=>calls===1);
  const v=await p.evaluate(()=>memo);assert.deepEqual(Object.keys(v),['sent18:w@/c/test']);assert.equal(typeof Object.values(v)[0],'number');
  pass('a confirmed user bubble saves one numeric timestamp without any message text');
  await load('/g/g-study/c/lesson');
  await p.evaluate(()=>document.querySelector('textarea').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();echo(true)}}));
  await p.focus('textarea');await p.keyboard.press('Enter');await p.waitForFunction(()=>calls===1);
  assert.deepEqual(await p.evaluate(()=>Object.keys(memo)),['sent18:w@/g/g-study/c/lesson']);
  pass('trusted Enter in a Work composer accepts a new user turn');
  await load('/c/test?temporary-chat=true');await p.click('button');await p.evaluate(()=>echo(true));
  await p.waitForTimeout(160);assert.equal(await p.evaluate(()=>calls),0);
  await load('/c/old');await p.click('button');await p.evaluate(()=>{history.pushState({},'','/c/other');echo()});
  await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>calls),0);
  pass('temporary chats and unrelated route changes do not save send times');
  await load('/');await p.click('button');await p.evaluate(()=>{history.pushState({},'','/c/new');echo()});await p.waitForFunction(()=>calls===1);
  assert.deepEqual(await p.evaluate(()=>Object.keys(memo)),['sent18:w@/c/new']);
  pass('new chats acquire their permanent slot only after a stable route');
  await p.addScriptTag({path:path.join(edge,'common.js')});await p.addScriptTag({path:path.join(edge,'dispatch.js')});
  await p.evaluate(()=>{
   chrome.tabs={get:async()=>({id:9,url:location.href,status:'complete'})};
   chrome.scripting={executeScript:async({func,args})=>[{frameId:0,documentId:'one',result:await func(...args)}]};
   window.inspect=async()=>BlinkRelay.inspect({id:'w9@/c/new',tab:9,path:'/c/new',kind:'web'});
   document.querySelector('button').disabled=true;
  });
  assert.equal(await p.evaluate(async()=>(await inspect()).restSafe),false);
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true});document.hasFocus=()=>false});
  assert.equal(await p.evaluate(async()=>(await inspect()).restSafe),true);
  for(const html of ['<div data-composer-attachment>file</div>','<button data-testid="stop-button"></button>','<div role="dialog">review</div>','<div data-is-streaming="true">running</div>','<div contenteditable="true">draft</div>']){
   const result=await p.evaluate(async h=>{const form=document.querySelector('form');form.insertAdjacentHTML('beforeend',h);const v=await inspect();form.lastElementChild.remove();return v},html);
   assert(!result.restSafe,html);
  }
  await p.evaluate(()=>document.querySelector('textarea').value='不要丢');
  assert.equal(await p.evaluate(async()=>(await inspect()).restSafe),false);
  assert.equal(await p.inputValue('textarea'),'不要丢');assert.deepEqual(error,[]);
  pass('DOM safety checks reject actual drafts, active windows, secondary editors, dialogs, uploads and streaming');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
