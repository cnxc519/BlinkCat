'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {test}=require('node:test');
const box=vm.createContext({URL});
for(const n of ['common','rest'])vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../Edge',n+'.js'),'utf8'),box);
const older=Date.now()-13*3600*1000;
function fixture(){
 const t={id:'w41@/c/old',kind:'web',path:'/c/old',tab:41,activity:older,ready:true,when:older,state:'idle'};
 const tab={id:41,index:6,windowId:3,url:'https://chatgpt.com/c/old',lastAccessed:older,status:'complete',active:false,discarded:false};
 const memory={'tab:41':{...t}},local={napAuto18:true},f={pins:[],enabled:true,held:false,t,tab,memory,local,scans:0,ids:[]};
 f.proof={status:'ok',document:'doc1',user:true,answer:true,form:true,blank:true,locked:false,extras:false,running:false,restSafe:true};
 const api={tabs:{query:async()=>{if(f.onquery)f.onquery();return [{...tab},...(f.other||[])]},get:async id=>({...tab}),discard:async id=>{
   f.ids.push(id);if(f.ondiscard)return f.ondiscard();if(f.fail)throw Error('blocked');tab.discarded=!f.ignored;return {...tab};
 }},storage:{session:{get:async()=>structuredClone(memory)},local:{get:async()=>structuredClone(local)}}};
 f.manager=box.BlinkRest({api,rows:()=>[t],pins:()=>f.pins,enabled:()=>f.enabled,protectedNow:()=>f.held,
   inspect:async()=>{f.scans++;if(f.oninspect)f.oninspect(f.scans);return {...f.proof}},
   pause:async()=>{if(f.onpause)f.onpause()}});
 return f;
}
test('only a specific, verified old ChatGPT tab can be discarded, double checked and confirmed',async()=>{
 const f=fixture(),report=await f.manager.run();
 assert.equal(report.done,1);assert.deepEqual(f.ids,[41]);assert.equal(f.scans,2);
 assert.equal((await f.manager.run()).asleep,1);assert.equal(f.scans,2);
});
test('all foreground, pinned, uploaded, busy, unread, frozen and uncertain cases are protected',async()=>{
 const cases=[{active:true},{discarded:true},{audible:true},{pinned:true},{frozen:true},{incognito:true},{status:'loading'},
  {pendingUrl:'https://chatgpt.com/'},{url:'https://chatgpt.com/c/new'},{autoDiscardable:false},{lastAccessed:undefined},{lastAccessed:Date.now()-11.9*3600*1000}];
 for(const props of cases){const f=fixture();Object.assign(f.tab,props);await f.manager.run();assert.equal(f.scans,0,JSON.stringify(props));}
 for(const props of [{state:'run'},{state:'unknown'},{sentAt:Date.now()},{unread:true},{ready:false},{kind:'codex'},{activity:Date.now()}]){
   const f=fixture();Object.assign(f.t,props);await f.manager.run();assert.equal(f.scans,0,JSON.stringify(props));}
 for(const change of [f=>f.held=true,f=>f.pins=['w9@/c/old'],f=>f.memory['draft:'+f.t.id]={text:'保留'},
   f=>f.memory.board14={stars:['w@/c/old']},f=>f.local.blinkPins17={stars:['w@/c/old']},f=>f.enabled=false]){
   const f=fixture();change(f);await f.manager.run();assert.deepEqual(f.ids,[]);assert.equal(f.scans,0);
 }
});
test('an inconclusive, blocked or non-blank composer cannot be discarded',async()=>{
 for(const props of [{status:'wait'},{document:null},{running:true},{locked:true},{answer:false},{user:false},{form:false},{blank:false},{extras:true},{restSafe:undefined}]){
   const f=fixture();Object.assign(f.proof,props);const r=await f.manager.run();assert.equal(r.unsafe,1);assert.deepEqual(f.ids,[]);
 }
});
test('a change at either inspection cancels the request before discard',async()=>{
 for(const op of [f=>f.tab.active=true,f=>f.t.state='run',f=>f.memory['tab:41'].unread=true,f=>f.memory['tab:41'].when++,
   f=>f.local.napAuto18=false,f=>f.pins.push(f.t.id),f=>f.proof.document='doc2',f=>f.held=true,
   f=>f.tab.url+='?temporary-chat=true',f=>f.proof.blank=false,f=>f.memory['draft:'+f.t.id]={text:'保留'}]){
  const f=fixture();f.oninspect=i=>{if(i===2)op(f)};await f.manager.run();assert.deepEqual(f.ids,[]);
 }
});
test('failed or unconfirmed discards are not counted and concurrent scans coalesce',async()=>{
 for(const key of ['ignored','fail']){
  const f=fixture();f[key]=true;
  const [a,b]=await Promise.all([f.manager.run(),f.manager.run()]);assert.equal(a.failed,1);assert.equal(a.done,0);assert.equal(b,undefined);assert.deepEqual(f.ids,[41]);
 }
});

test('late flags and replaced IDs count once, even when the old tab ID no longer exists',async()=>{
 for(const mode of ['late','replaced','unconfirmed','lost']){
   const f=fixture();let reads=0;
   f.ondiscard=()=>{
      if(mode!=='late')f.tab.id=99;
      if(mode==='lost')throw Error('reply dropped');
      return mode==='unconfirmed'?undefined:{id:f.tab.id,discarded:false};
   };
   f.onquery=()=>{if(f.ids.length&&++reads===2)f.tab.discarded=true};
   const report=await f.manager.run();
   assert.equal(report.done,1);assert.equal(report.failed,0);assert.deepEqual(f.ids,[41]);
 }
});
test('a preexisting discarded duplicate or wrong replacement can never confirm another tab',async()=>{
 for(const updates of [{windowId:4},{url:'https://chatgpt.com/c/wrong'},{index:12}]){
   const f=fixture();f.other=[{...f.tab,index:7,discarded:true,id:80}];
   f.ondiscard=()=>{Object.assign(f.tab,{id:99,discarded:true},updates)};
   const r=await f.manager.run();
   assert.equal(r.done,0);assert.equal(r.failed,1);assert.deepEqual(f.ids,[41]);
 }
});

test('a missing or invalid preference cannot discard any tab',async()=>{
  for(const value of [undefined,null,'true',1,false]){
    const f=fixture();f.local.napAuto18=value;await f.manager.run();
    assert.deepEqual(f.ids,[]);assert.equal(f.scans,0);
  }
});
