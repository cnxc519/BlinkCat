'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {test}=require('node:test');
const src=path.join(__dirname,'../Edge');
const event=()=>({listeners:[],addListener(f){this.listeners.push(f)},fire(...a){return this.listeners.map(f=>f(...a))}});
function storage(){
 const mem={};
 return {mem,async get(k){return structuredClone(k==null?mem:{[k]:mem[k]})},async set(v){Object.assign(mem,structuredClone(v))},async remove(k){delete mem[k]}};
}
function env(){
 const tab={id:71,windowId:11,url:'https://chatgpt.com/c/one',title:'测试稿 - ChatGPT',status:'complete'};
 const session=storage(),local=storage(),calls=[];
 const chrome={storage:{session,local},runtime:{id:'me',getURL:s=>'chrome-extension://me/'+s,
   onInstalled:event(),onStartup:event(),onMessage:event(),sendMessage:async m=>calls.push(m)},
   tabs:{onUpdated:event(),onRemoved:event(),get:async id=>id===71?tab:null,query:async()=>[tab],
    update:async id=>calls.push(['tab',id]),sendMessage:async(id,m)=>calls.push(['msg',id,m])},
   windows:{onRemoved:event(),update:async id=>calls.push(['win',id]),create:async()=>({id:20}),get:async id=>({id,tabs:[{url:'chrome-extension://me/index.html'}]})},
   contextMenus:{onClicked:event(),create(){},async removeAll(){}},
   action:{onClicked:event(),async setBadgeText(x){calls.push(['badge',x.text])},async setBadgeBackgroundColor(){}},
   commands:{onCommand:event()},permissions:{contains:async()=>false}};
 const box=vm.createContext({chrome,URL,console,importScripts(n){vm.runInContext(fs.readFileSync(path.join(src,n),'utf8'),box)}});
 vm.runInContext(fs.readFileSync(path.join(src,'worker.js'),'utf8'),box);
 const call=(msg,page=false)=>new Promise(resolve=>{
   const sender=page?{id:'me',url:tab.url,frameId:0,tab}:{id:'me',url:'chrome-extension://me/index.html'};
   if(!chrome.runtime.onMessage.fire(msg,sender,resolve)[0])resolve('rejected');
 });
 return {call,tab,session:session.mem,local:local.mem,chrome,box,calls};
}
test('rejects lookalikes and disallows website admin commands',async()=>{
 const e=env();
 assert.equal(e.box.Blink.route('https://chatgpt.com.evil.test/c/k'),'');
 assert.equal(e.box.Blink.route('https://chatgpt.com/c/k?secret=anything'),'/c/k');
 assert.equal(await e.call({op:'prefsSet',delta:{cache:true}},true),'rejected');
});
test('syncs, flags only observed update, keeps hidden text out of default state',async()=>{
 const e=env(),k='tab:71';await e.call({op:'sync'});
 const first=e.session[k];assert.equal(first.title,'测试稿');
 const signal={op:'state',path:'/c/one',state:'run',snippet:'secret'};
 await e.call(signal,true);assert.equal(e.session[k].snippet,'');assert(!e.session[k].unread);
 await e.call({...signal,state:'idle',update:true},true);assert(e.session[k].unread);
 assert(e.calls.find(a=>a[0]==='badge'&&a[1]==='1'));
 await e.call({op:'visit',tab:71,id:first.id});assert(e.session[k].unread);
 const msg={op:'read',tab:71,id:first.id,when:e.session[k].when};
 assert.equal(await e.call({...msg,when:msg.when-1}),'changed');assert(e.session[k].unread);
 assert.equal(await e.call(msg),'ok');assert(!e.session[k].unread);
 assert.equal(await e.call({op:'visibility17'}),'ok17');
 assert(e.calls.find(a=>a[0]==='tab'&&a[1]===71));
 await e.call({op:'prefsSet',delta:{cache:true}});
 await e.call(signal,true);assert.equal(e.session[k].snippet,'secret');
 await e.call({op:'prefsSet',delta:{cache:false}});assert.equal(e.session[k].snippet,'');
});
test('route changes keep drafts separate, stale events fail closed, reused popup selects tab',async()=>{
 const e=env(),k='tab:71';await e.call({op:'sync'});const old=e.session[k].id;
 e.session['draft:'+old]={text:'keep'};e.tab.url='https://chatgpt.com/c/two';
 await e.call({op:'sync'});assert.notEqual(e.session[k].id,old);
 assert.equal((await e.call({op:'state',path:'/c/one',state:'idle',update:true},true)).retry,true);
 assert.equal(await e.call({op:'visit',tab:71,id:old}),'changed');
 e.chrome.action.onClicked.fire(e.tab);await e.call({op:'sync'});e.chrome.action.onClicked.fire(e.tab);await e.call({op:'sync'});
 assert(e.calls.find(a=>a.op==='select'&&a.tab===71));
 e.tab.url='https://example.invalid';e.chrome.tabs.onUpdated.fire(71,{url:e.tab.url},e.tab);
 await e.call({op:'sync'});assert(!e.session[k]);assert.equal(e.session['draft:'+old].text,'keep');
});
test('loading and polling keep the real activity time, a completed reply advances it',async()=>{
 const e=env(),key='tab:71';e.tab.lastAccessed=1234567;await e.call({op:'sync'});
 assert.equal(e.session[key].activity,1234567);
 const msg={op:'state',path:'/c/one',state:'idle',ready:true};
 await e.call(msg,true);await e.call({op:'sync'});assert.equal(e.session[key].activity,1234567);
 await e.call({...msg,update:true},true);const done=e.session[key].activity;
 assert(done>1234567);await e.call({...msg,state:'load'},true);await e.call(msg,true);
 assert.equal(e.session[key].activity,done);
});
