'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {test}=require('node:test');
const run=(box,name)=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../Edge',name+'.js'),'utf8'),box);
const boxFor=opts=>{
 const box=vm.createContext({console,setTimeout,clearTimeout,URL,URLSearchParams,...opts});
 for(const file of ['common','trail','seen'])run(box,file);
 return box;
};
const tick=()=>new Promise(ok=>setTimeout(ok,5));
const w=n=>'w'+n+'@/c/t'+n;
test('conversation IDs exclude private, temporary and arbitrary paths',()=>{
 const stable=boxFor().Blink.stable;
 assert.equal(stable(w(3)),'w@/c/t3');
 assert.equal(stable('w55@/g/g-course/c/a-555/'),'w@/g/g-course/c/a-555');
 for(const x of ['w5@/','w5@/c/abc?temporary-chat=true','w4@//evil/a','w3@/g/../c/x','w5@/c/a/b','w7@/c/x#k','w7@/c/a?secret=1','wf@/c/z','c100',null])assert.equal(stable(x),'');
});
test('ordered navigation survives a fresh popup, skips duplicates and removes redo when branching',async()=>{
 const b=boxFor(),opened=[];
 let state;
 const make=()=>b.BlinkTrail({dwell:0,load:async()=>structuredClone(state),save:async x=>{state=structuredClone(x)},open:async({id})=>{
   opened.push(id);return id===w(3)?{status:'changed'}:{id,status:'ok'};
 }});
 const a=make();await a.record(w(1));await a.record(w(1));await a.record('w80@/c/t1');
 await a.visit({id:w(2)});await a.record(w(3));await a.visit({id:w(4)});
 assert.equal(state.log.length,4);
 await a.step(-1);assert.equal(opened.at(-1),w(2));assert.equal(state.at,1);
 const c=make();await c.step(1);assert.equal(opened.at(-1),w(4));
 await Promise.all([c.step(-1),c.step(-1)]);assert.equal(state.at,0);
 assert.equal(await c.step(-1),'end');assert.equal(opened.at(-1),'w80@/c/t1');
 await c.record(w(6));assert.equal(await c.step(1),'end');assert.deepEqual(state.log.map(x=>x.id),['w80@/c/t1',w(6)]);
 await c.record('w2@/c/private?temporary-chat=true');assert.equal(state.at,1);
 for(let i=10;i<100;i++)await c.record(w(i));
 assert.equal(state.log.length,80);assert.equal(state.at,79);assert.deepEqual(Object.keys(state.log[0]),['id']);
});
test('receipts never wake or inspect background tabs and never acknowledge a newer answer with an older proof',async()=>{
 let answer={id:w(2),tab:2,path:'/c/t2',when:4,unread:true,state:'idle'},proof,accepted=0,calls=0;
 const tab={id:2,windowId:5,active:false,status:'complete',url:'https://chatgpt.com/c/t2'};
 const win={focused:true,state:'normal'};
 const b=boxFor({chrome:{tabs:{get:async()=>tab},windows:{get:async()=>win},scripting:{executeScript:async()=>{calls++;return new Promise(ok=>{proof=()=>ok([{frameId:0,result:true}])})}}}});
 const lease=b.BlinkReceipts(b.Blink,async()=>({...answer}),()=>{accepted++});
 lease.run(2);await tick();tab.active=true;
 for(const prop of ['discarded','frozen','incognito','pendingUrl']){
   tab[prop]=prop==='pendingUrl'?'https://chatgpt.com/c/different':true;lease.run(2);await tick();delete tab[prop];
 }
 win.focused=false;lease.run(2);await tick();assert.equal(calls,0);
 win.focused=true;lease.run(2);lease.run(2);await tick();assert.equal(calls,1);
 answer.when++;proof();await tick();assert.equal(accepted,0);
 lease.run(2);await tick();win.focused=false;proof();await tick();assert.equal(accepted,0);
 win.focused=true;lease.run(2);await tick();proof();await tick();assert.equal(accepted,1);
});
function event(){
 const list=[];
 return {addListener(fn){list.push(fn)},fire(...args){list.forEach(f=>f(...args))}};
}
async function bridge(init=true){
 let focused=true;
 const d={},l={},opened=[],made=[],clicked=[],port={onMessage:event(),onDisconnect:event(),postMessage(){}};
 const tabs=[1,2,3].map(id=>({id,windowId:77,active:id===1,status:'complete',url:'https://chatgpt.com/c/t'+id}));
 const store=data=>({get:async()=>structuredClone(data),set:async v=>Object.assign(data,structuredClone(v))});
 const chrome={storage:{session:store(d),local:store(l),onChanged:event()},
  tabs:{get:async id=>tabs.find(t=>t.id===id),query:async q=>tabs.filter(t=>!q.active||t.active),onActivated:event(),onUpdated:event(),
   update:async id=>{opened.push(id);activate(id)},
   create:async item=>{made.push(item);const tab={id:100+made.length,url:item.url,windowId:77};tabs.push(tab);activate(tab.id);return tab}},
  windows:{get:async()=>({focused,state:'normal'}),getLastFocused:async()=>({id:77,type:'normal'}),update:async()=>{focused=true},onFocusChanged:event()},
  runtime:{id:'me',onMessage:event(),connectNative:()=>port,sendMessage:async m=>m.op==='visibility17'?'ok17':'ok'}};
 function activate(id){tabs.forEach(t=>t.active=t.id===id);chrome.tabs.onActivated.fire({tabId:id})}
 function focus(visible){focused=visible;chrome.windows.onFocusChanged.fire(visible?77:-1)}
 const b=boxFor({chrome,BlinkRelay:{},document:{body:{append(){}},createElement:()=>({click(){clicked.push(this.href)},remove(){}})},location:{search:''}});
 if(!init)return {d,l,chrome,tabs};
 l.prefs={native:true};
 run(b,'bridge');await b.IO.start(()=>{},()=>{});await tick();
 return {d,l,io:b.IO,tabs,opened,made,activate,focus,chrome,port,clicked};
}
test('manual tab switches, focus and same-tab SPA navigation join shortcut history, background tabs do not',async()=>{
 const {d,io,tabs,opened,made,activate,focus,chrome}=await bridge();
 assert.equal(d.trail18.log[0].id,w(1));
 focus(false);activate(2);await tick();assert.equal(d.trail18.log.length,1);
 focus(true);await new Promise(ok=>setTimeout(ok,1280));assert.equal(d.trail18.log.at(-1).id,w(2));
 tabs[1].url='https://chatgpt.com/c/course';chrome.tabs.onUpdated.fire(2,{url:tabs[1].url},tabs[1]);await tick();
 await io.step(-1);await tick();assert.equal(made[0].url,'https://chatgpt.com/c/t2');
 assert.equal(tabs[1].url,'https://chatgpt.com/c/course');assert.equal(d.trail18.at,1);
 await io.step(1);await tick();assert.equal(opened.at(-1),2);
 await io.step(-1);await tick();activate(3);await tick();assert.equal(await io.step(1),'end');
});
test('a saved star can reopen its exact chat, but a stale automatic slot cannot open a different one',async()=>{
 const {io,opened,made,l}=await bridge();
 await io.saveBoard({limit:3,stars:[w(4),'w7@/c/no?temporary-chat=true']});
 assert.deepEqual(l.blinkPins17,{limit:3,stars:['w@/c/t4']});
 assert.equal(await io.visit({kind:'web',tab:4,id:w(4),path:'/c/t4'}),'changed');
 assert.equal(await io.visit({kind:'web',id:'w@/c/t4',pinned:true,path:'/c/t4'}),'ok');
 assert.equal(made.length,1);assert.equal(made[0].url,'https://chatgpt.com/c/t4');
 assert.equal(await io.visit({kind:'web',id:'w@/c/t4',pinned:true,path:'/c/t4'}),'ok');
 assert.equal(made.length,1);assert.equal(opened.at(-1),101);
});
test('Codex requests preserve unread until a matched foreground thread is confirmed at the same revision',async()=>{
 const {io,d,port,clicked}=await bridge();
 const uuid='00000000-0000-1234-aaaa-123456789eee',id='c'+uuid;
 port.onMessage.fire({rows:[{uuid,name:'实验一',when:400,state:'done'}]});await tick();
 assert.equal(await io.visit({id,uuid,kind:'codex'}),'codex');assert.deepEqual(clicked,['codex://threads/'+uuid]);
 assert.equal(d['seen:'+id],undefined);
 port.onMessage.fire({activeThread:uuid,when:400,confirmed:false});await tick();
 port.onMessage.fire({activeThread:uuid,when:399,confirmed:true});await tick();
 assert.equal(d['seen:'+id],undefined);
 port.onMessage.fire({activeThread:uuid,when:400,confirmed:true});await tick();
 assert.equal(d['seen:'+id],400);assert.equal(d.trail18.log.length,2);
});
test('a live upgrade keeps the existing session and handles an old worker without eager reads',async()=>{
 const {d,l,chrome,tabs}=await bridge(false);
 d['tab:1']={id:w(1),tab:1,path:'/c/t1',kind:'web',when:29,state:'idle',unread:true};
 d.board14={limit:5,stars:[w(1)]};
 l.prefs={native:false};
 const ops=[];let release;
 chrome.runtime.sendMessage=async m=>{ops.push(m);return m.op==='visibility17'?'changed':'ok'};
 chrome.scripting={executeScript:async info=>{assert.equal(info.target.tabId,1);return new Promise(ok=>release=()=>ok([{frameId:0,result:true}]))}};
 const b=boxFor({chrome,BlinkRelay:{},location:{search:''}});
 run(b,'bridge');let view;await b.IO.start(v=>{view=v},()=>{});await tick();
 assert.equal(view.migrating,true);assert.deepEqual(view.board.stars,[w(1)]);
 assert.equal(await b.IO.visit(d['tab:1']),'ok');await tick();
 assert.equal(ops.some(m=>['visit','read'].includes(m.op)),false);
 release();await tick();
 assert.equal(ops.find(m=>m.op==='read').when,29);
 assert.equal(d.board14.stars[0],w(1));assert.equal(tabs[0].active,true);
});
test('rapid stops stay out of the route, with immediate back and forward still usable',async()=>{
 const b=boxFor(),opened=[];let view;
 const a=b.BlinkTrail({dwell:60,load:async()=>null,save:v=>{view=structuredClone(v)},open:async({id})=>{opened.push(id);return {status:'ok',id}}});
 await a.focus(w(1));await a.focus(w(2));await a.focus(w(3));await a.focus(w(4));
 assert.deepEqual(view.log.map(x=>x.id),[w(1)]);assert.equal(a.preview().back,w(1));
 await a.step(-1);assert.equal(opened.at(-1),w(1));
 await a.step(1);assert.equal(opened.at(-1),w(4));assert.equal(view.log.length,2);
 await a.focus(w(3));await a.focus(null);await new Promise(ok=>setTimeout(ok,90));
 assert.equal(view.log.length,2);
 await a.visit({id:w(7)});await a.visit({id:w(8)});await new Promise(ok=>setTimeout(ok,90));
 assert.deepEqual(view.log.map(x=>x.id),[w(1),w(4),w(8)]);
 await a.step(-1);await a.focus(w(2));await a.focus(w(4));await a.step(1);
 assert.equal(opened.at(-1),w(8));
});
