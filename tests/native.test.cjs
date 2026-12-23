'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {test}=require('node:test'),cp=require('node:child_process');
const {interpret,collect,frame,dateDir}=require('../Codex/native.cjs');
const ts=Date.now(), id='01234567-89ab-cdef-0123-456789abcdef';
const event=(type,text)=>JSON.stringify({timestamp:new Date(ts).toISOString(),type:'event_msg',payload:{type,message:text}});
function fixture(){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'blink-test-'));
  const dir=path.join(home,'sessions',...dateDir(ts));fs.mkdirSync(dir,{recursive:true});
  const file=path.join(dir,'rollout-2026-12-16T09-02-05-'+id+'.jsonl');
  fs.writeFileSync(file,[event('task_started'),event('task_complete','SHOULD_NOT_LEAVE'),'{"partial"'].join('\n'));
  fs.writeFileSync(path.join(home,'session_index.jsonl'),JSON.stringify({id,thread_name:'样例'}));
  return {home,file,clear:()=>fs.rmSync(home,{recursive:true,force:true})};
}
test('parses local event signals without interpreting text as commands',()=>{
  assert.equal(interpret([event('task_started','task_complete')],ts).state,'run');
  assert.equal(interpret([event('turn_aborted')],ts).state,'check');
  assert.equal(interpret([event('user_message')],ts-601000).state,'unknown');
  assert.equal(interpret([event('token_count'),'{'],ts).state,'unknown');
  assert.equal(interpret([event('task_complete'),event('task_started')],ts).state,'run');
});
test('24h cutoff, title, no body, ignores incomplete lines',()=>{
 const f=fixture();try{
   const m=collect(f.home);assert.deepEqual(m.rows,[{uuid:id,name:'样例',state:'done',when:ts}]);
   assert(!JSON.stringify(m).includes('SHOULD_NOT_LEAVE'));assert.equal(collect(f.home,ts+86410000).rows.length,0);
 }finally{f.clear()}
});
test('long active turn keeps its observed clock only across consecutive log tails',()=>{
 const f=fixture();try{
   const cache=new Map();
   fs.writeFileSync(f.file,[event('task_started'),event('token_count','A'.repeat(180000)),''].join('\n'));
   const opened=collect(f.home,ts,cache).rows[0];assert.equal(opened.state,'run');
   fs.appendFileSync(f.file,event('token_count','B'.repeat(108000))+'\n');
   const next=collect(f.home,ts+5000,cache).rows[0];assert.equal(next.state,'run');assert.equal(next.when,opened.when);
   assert.equal(collect(f.home).rows[0].state,'unknown');
   fs.appendFileSync(f.file,event('task_complete')+'\n');
   assert.equal(collect(f.home,ts+10000,cache).rows[0].state,'done');
   fs.appendFileSync(f.file,event('task_started')+'\n');
   assert.equal(collect(f.home,ts+12000,cache).rows[0].state,'run');
   fs.appendFileSync(f.file,event('token_count','C'.repeat(277000))+'\n');
   assert.equal(collect(f.home,ts+15000,cache).rows[0].state,'unknown');
 }finally{f.clear()}
});
test('Edge native messaging frame is UTF-8 and read-only',async()=>{
 const f=fixture();try{
   const child=cp.spawn(process.execPath,[path.join(__dirname,'../Codex/native.cjs')],{env:{...process.env,CODEX_HOME:f.home}});
   const data=await new Promise((res,rej)=>{
     const t=setTimeout(()=>{child.kill();rej(Error('timeout'))},4000);
     child.stdout.once('data',b=>{clearTimeout(t);child.stdin.end();res(b)});
     const b=frame({op:'watch',version:1});child.stdin.write(b.subarray(0,3));child.stdin.write(b.subarray(3));
   });
   assert.equal(data.readUInt32LE(),data.length-4);assert.equal(JSON.parse(data.subarray(4)).rows[0].name,'样例');
   const r=cp.spawnSync(process.execPath,[path.join(__dirname,'../Codex/native.cjs')],{input:frame({op:'unknown',path:f.home})});
   assert.equal(r.status,1);assert.equal(r.stdout.length,0);
 }finally{f.clear()}
});
test('registration preview has a single allowed origin and requires no writes',()=>{
 const origin=fs.readFileSync(path.join(__dirname,'../Codex/id.txt'),'utf8');
 const s=cp.execFileSync(process.execPath,[path.join(__dirname,'../Codex/register.cjs'),'check'],{encoding:'utf8'});
 assert(s.includes('chrome-extension://'+origin+'/'));assert(!s.includes('localhost'));
});
test('topmost helper accepts a short-lived marker and boolean only',()=>{
 const {pinArgs}=require('../Codex/native.cjs'),nonce='0123456789abcdef01234567';
 const req={op:'pin',version:1,on:true,nonce};
 assert.deepEqual(pinArgs(req),[nonce,'on']);assert.deepEqual(pinArgs({...req,on:false}),[nonce,'off']);
 for(const bad of [null,{}, {...req,nonce:nonce+'x'},{...req,nonce:'../file'}, {...req,on:'yes'},{...req,op:'exec'}])assert.equal(pinArgs(bad),null);
});
test('shape messages accept bounded sizes and ignore legacy forced repaints, without a caller-specified target',()=>{
 const {fitLine}=require('../Codex/native.cjs');
 const fit={op:'fit',width:710,height:318,folded:false};
 assert.equal(fitLine(fit),'710 318 0\n');
 assert.equal(fitLine({...fit,repair:true}),'710 318 0\n');
 assert.equal(fitLine({...fit,repair:false}),'710 318 0\n');
 for(const invalid of [{repair:'true'},{repair:1},{width:999999},{width:'500\nend'},{op:'exec'},{folded:1},{height:0},{height:5.2}]){
   assert.equal(fitLine({...fit,...invalid}),null);
 }
});
test('desktop shortcuts accept just two fixed shortcut profiles, a visible count and a bounded revision',()=>{
 const {keysLine}=require('../Codex/native.cjs');
 const a={op:'keys',mod:1,count:5,epoch:19};
 assert.equal(keysLine(a),'K 1 5 19\n');
 assert.equal(keysLine({...a,mod:3,count:7}),'K 3 7 19\n');
 assert.equal(keysLine({...a,mod:0,count:0}),'K 0 0 19\n');
 for(const args of [{mod:8},{mod:5},{mod:4},{mod:'5'},{count:8},{count:-1},{count:'5\nend'},{count:2.5},{epoch:1e7},{epoch:0},{op:'send'}])
   assert.equal(keysLine({...a,...args}),null);
});
test('main row and keypad have separate registration bits and action IDs, including navigation',()=>{
 const {hotkeyEvent}=require('../Codex/native.cjs');
 assert.deepEqual(hotkeyEvent('keys 300 65279'),{frame:'keys',epoch:300,value:0xfeff});
 assert.equal(hotkeyEvent('keys 2 524031').value,0x7feff);
 assert.deepEqual(hotkeyEvent('keys 2 255'),{frame:'keys',epoch:2,value:255});
 for(const n of [0,1,2,3,4,5,6,7,9,10,11,12,13,14,15,16,17,18])
   assert.deepEqual(hotkeyEvent('key 41 '+n),{frame:'key',epoch:41,value:n});
 for(const s of ['key 9 8','key 9 19','key 9 -1','key 0 9','key 1 3\nkey 1 9','keys 1 256','keys 1 524288','keys 1 65535','keys 12345678 1'])
   assert.equal(hotkeyEvent(s),null);
});
test('shape-only link does not read sessions and accepts framed chunks',async()=>{
 const f=fixture();try{
  const request=frame({op:'fit',width:700,height:350,folded:true});
  const r=cp.spawnSync(process.execPath,[path.join(__dirname,'../Codex/native.cjs')],{input:Buffer.concat([request,request]),env:{...process.env,CODEX_HOME:f.home},timeout:3000});
  assert.equal(r.status,0);assert.deepEqual(r.stdout,Buffer.concat([frame({frame:'error'}),frame({frame:'error'})]));
 }finally{f.clear()}
});

test('subagent, guardian and parent-linked sessions are removed before counting, including before the eight-slot cap',()=>{
 const f=fixture();
 try{
  const {isChild}=require('../Codex/native.cjs');
  for(const m of [{source:{subagent:{other:'guardian'}}},{source:{subagent:{thread_spawn:{depth:1}}}},{parent_thread_id:'id'},{thread_source:'subagent'},{source:{other:'guardian'}}])assert(isChild(m));
  assert(!isChild({source:'vscode',thread_source:'user',title:'Guardian review'}));
  for(let i=0;i<18;i++){
    const uuid='81234567-89ab-cdef-0123-456789abcde'+i.toString(16).slice(-1);
    const name=f.file.replace(id,uuid);
    const src=i%2?{subagent:{other:'guardian'}}:{subagent:{thread_spawn:{depth:1}}};
    fs.writeFileSync(name,JSON.stringify({type:'session_meta',payload:{source:src,id:uuid}})+'\n'+event('task_complete'));
    fs.utimesSync(name,(ts+10000)/1000,(ts+10000)/1000);
  }
  const cache=new Map();
  for(let i=0;i<2;i++){
    const rows=collect(f.home,Date.now(),cache).rows;
    assert.equal(rows.length,1);assert.equal(rows[0].uuid,id);
  }
 }finally{f.clear()}
});
test('main-thread reads only expose latest user-facing updates, never reasoning or historical answers',()=>{
 const {publicAnswer}=require('../Codex/native.cjs');
 const old=[event('agent_message','obsolete'),event('task_complete'),event('task_started'),event('user_message','question'),event('agent_reasoning','private'),event('exec_command_end','command')];
 assert.deepEqual(publicAnswer(old),{status:'running'});
 const now=[...old,event('agent_message','hello'),event('agent_message','world')];
 assert.deepEqual(publicAnswer(now),{status:'ok',text:'hello\n\nworld',partial:true,truncated:false});
 assert.equal(publicAnswer([...now,JSON.stringify({type:'event_msg',payload:{type:'task_complete',last_agent_message:'final'}})]).text,'final');
});
test('native answer requires a watch connection and a listed main session',async()=>{
 const f=fixture();
 try{
  fs.writeFileSync(f.file,[JSON.stringify({type:'session_meta',payload:{id,source:'vscode'}}),event('user_message','question'),event('agent_message','visible'),event('agent_reasoning','private')].join('\n'));
  const answer={op:'answer',uuid:id,request:'123456781234567812345678'};
  const query=frames=>cp.spawnSync(process.execPath,[path.join(__dirname,'../Codex/native.cjs')],{input:Buffer.concat(frames.map(frame)),env:{...process.env,CODEX_HOME:f.home},timeout:3000});
  const r=query([{op:'watch',version:1},answer,{...answer,uuid:id.replace('0123','a234')}]);
  const list=[];for(let b=r.stdout;b.length;){const n=b.readUInt32LE();list.push(JSON.parse(b.subarray(4,n+4)));b=b.subarray(n+4)}
  assert.equal(list.length,3);assert.equal(list[1].result.text,'visible');assert.equal(list[2].result.status,'changed');
  assert(!r.stdout.includes('private'));assert(!r.stdout.includes('question'));assert(!JSON.stringify(list[0]).includes('visible'));
  assert.equal(query([answer]).stdout.length,0);
 }finally{f.clear()}
});

test('Codex foreground title must identify exactly one known main thread',()=>{
 const {codexSelection:f}=require('../Codex/native.cjs');
 const a={name:'摄影入门笔记'},b={name:'音乐作业'};
 assert.equal(f('摄影入门笔记 — Codex',[a,b]),a);
 assert.equal(f('Codex - 音乐作业',[a,b]),b);
 assert.equal(f('Codex',[a,b]),null);
 assert.equal(f('摄影',[a,b]),null);
 assert.equal(f('摄影入门笔记',[a,{...a}]),null);
});
test('user_message timestamp survives assistant completion, tool traffic and long tails',()=>{
 const f=fixture(),cache=new Map();try{
   fs.writeFileSync(f.file,[event('user_message','must stay local'),event('task_complete').replace(new Date(ts).toISOString(),new Date(ts+4000).toISOString()),''].join('\n'));
   let a=collect(f.home,ts+5000,cache).rows[0];
   assert.equal(a.sentAt,ts);assert.equal(a.when,ts+4000);
   fs.appendFileSync(f.file,event('token_count','x'.repeat(270000))+'\n'+event('task_started')+'\n');
   a=collect(f.home,ts+7000,cache).rows[0];assert.equal(a.sentAt,ts);assert(!JSON.stringify(a).includes('must stay local'));
 }finally{f.clear()}
});
