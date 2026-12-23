'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const pass=x=>console.log('PASS',x);
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.BLINK_CHROMIUM||undefined,
   args:process.env.BLINK_SHELL?['--no-zygote','--disable-gpu']:[]});
 try{
  const ctx=await b.newContext({viewport:{width:820,height:540},offline:true});
  await ctx.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<meta charset="utf-8"><main></main>'}));
  const p=await ctx.newPage();
  await p.goto('https://chatgpt.com/c/test');await p.bringToFront();
  await p.addScriptTag({path:path.join(__dirname,'../Edge/seen.js')});
  const classic='<article data-turn="user">问题</article><article data-turn="assistant" style="padding:6px">这里是最新回复</article>';
  const start=async html=>p.evaluate(html=>{
    document.body.innerHTML='<main>'+html+'</main>';scrollTo(0,0);
    window.result='waiting';const started=performance.now();
    window.check=BlinkVisibleReply('/c/test').then(v=>{window.result=v;return {v,ms:performance.now()-started}});
  },html);
  const end=async expected=>{
    const {v,ms}=await p.evaluate(()=>Promise.race([window.check,new Promise(ok=>setTimeout(()=>ok({v:'timeout'}),3100))]));
    assert.equal(v,expected);
    if(expected)assert(ms>=990);
  };
  const wait=async ms=>{await p.waitForTimeout(ms);assert.equal(await p.evaluate(()=>window.result),'waiting')};
  const abort=()=>p.evaluate(()=>dispatchEvent(new Event('blur')));
  assert.equal(await p.evaluate(()=>BlinkVisibleReply('/c/other')),false);
  await start(classic);await wait(420);await abort();await end(false);
  pass('a quick glance or a different path never clears unread');
  await start(classic);await end(true);
  pass('focused latest classic reply needs a full second');
  await start('<div style="height:1300px">旧消息</div>'+classic);
  await wait(1250);await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await wait(580);
  await p.evaluate(()=>scrollTo(0,0));await wait(500);await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));
  await wait(750);await end(true);
  pass('scrolling in older messages holds unread and resets partial dwell time');
  await start(classic+'<div style="position:fixed;inset:0;background:white"></div>');
  await wait(1350);await p.evaluate(()=>document.querySelector('main div').remove());await end(true);
  pass('a covered answer stays unread until the overlay is gone');
  const work='<div data-turn-transcript><div data-user-message-bubble>新问题</div><div data-turn-commentary><div data-response-body>进展</div></div><div data-turn-response><div data-response-body style="min-height:50px"><button>操作</button></div></div></div>';
  await start(classic+work);await wait(1300);
  await p.evaluate(()=>{document.querySelector('[data-turn-response] [data-response-body]').textContent='最终正文';document.querySelector('main').insertAdjacentHTML('afterend','<button aria-label="停止生成">Stop</button>')});
  await wait(1300);await p.evaluate(()=>document.querySelector('[aria-label]').remove());await end(true);
  pass('old answers, Work progress, empty placeholders and streaming do not count, completed visible answer does');
  await start(classic+'<article data-turn="user">更新的提问</article>');await wait(1200);
  await p.evaluate(()=>history.replaceState(null,'','/c/another'));await end(false);
  pass('an older reply preceding the latest question never counts, route changes cancel recognition');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
