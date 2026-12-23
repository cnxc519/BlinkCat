'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
const login=fs.readFileSync(path.join(__dirname,'../Edge/login.js'),'utf8');
const base='chrome-extension://my-id/', board=base+'index.html';
function env(existing=[],contexts=[]){
  const state={},created=[],requests=[],note={},lockNames=[];
  let tail=Promise.resolve(),closed=0;
  const chrome={
    runtime:{getURL:n=>base+n,getContexts:async()=>contexts,
      sendMessage:async m=>{requests.push({...m});return true}},
    storage:{session:{get:async()=>({...state}),set:async data=>Object.assign(state,data)}},
    windows:{
      getAll:async()=>existing,
      create:async opts=>{
        created.push({...opts});
        const w={id:31,type:'popup',tabs:[{pendingUrl:opts.url}]};
        existing.push(w);return w;
      }
    }
  };
  const locks={request(name,f){lockNames.push(name);const p=tail.then(f);tail=p.catch(()=>{});return p}};
  const start=()=>vm.runInNewContext(login,{chrome,screen:{availLeft:-1920,availTop:-20,availWidth:1920,availHeight:1010},
    navigator:{locks},window:{close:()=>closed++},document:{getElementById:()=>note}});
  return {start,created,requests,state,chrome,note,closed:()=>closed,lockNames};
}
test('login creates one unfocused Blink popup, no other tabs, even for concurrent launches',async()=>{
 const e=env();await Promise.all([e.start(),e.start(),e.start()]);
 assert.equal(e.created.length,1);const w=e.created[0];
 assert.equal(w.url,board+'?login=1');assert.equal(w.focused,false);assert.equal(w.type,'popup');
 assert(w.left>=-1920&&w.left+w.width<=0);assert(w.top>=-20&&w.top+w.height<=990);
 assert.equal(e.state.win,31);assert.equal(e.closed(),3);assert.deepEqual(e.requests,[]);
 assert(e.lockNames.every(n=>n==='blink-open-panel'));
});
test('login reuses a restored minimized popup and asks it to reconnect just once',async()=>{
 const e=env([{id:8,type:'popup',state:'minimized',tabs:[{url:board+'?tab=123'}]}]);
 e.state.win=8;await e.start();await e.start();
 assert.equal(e.created.length,0);assert.deepEqual(e.requests,[{op:'login19',windowId:8}]);
 assert.equal(e.state.win,8);assert.equal(e.closed(),2);
});
test('existing visible, topmost or user-chosen panel stays undisturbed',async()=>{
 for(const props of [{focused:true},{alwaysOnTop:true},{same:true}]){
   const e=env([{id:7,type:'popup',...props}],[{windowId:7,frameId:0,documentUrl:board}]);
   if(props.same)e.state.win=7;
   await e.start();assert.equal(e.state.win,7);assert.equal(e.created.length,0);assert.equal(e.requests.length,0);
 }
});
test('stale id, lookalike paths, incognito and normal windows never receive startup actions',async()=>{
 const e=env([{id:9,type:'popup',tabs:[{url:board+'.bak'}]},{id:10,type:'normal',tabs:[{url:board}]},
   {id:11,type:'popup',incognito:true,tabs:[{url:board}]},{id:12,type:'popup',tabs:[{url:'https://example.invalid/index.html'}]}]);
 e.state.win=9;await e.start();
 assert.equal(e.created.length,1);assert.equal(e.state.win,31);assert.equal(e.requests.length,0);
});
test('if Edge cannot open a popup, leave a useful manual recovery hint',async()=>{
 const e=env();e.chrome.windows.create=async()=>{throw Error('no window')};
 await e.start();assert.match(e.note.textContent,/Alt \+ K/);assert(!e.state.login19);assert.equal(e.closed(),0);
});
