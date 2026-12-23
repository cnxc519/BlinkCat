'use strict';
// Local, optional native messaging. Only the watch command reads Codex logs.
// Pin requests can invoke a single fixed, packaged Windows helper. No shell,
// caller-selected filenames, free-form arguments, window IDs or network.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const UUID='[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}';
const filePattern=new RegExp('^rollout-.*?('+UUID+')\\.jsonl$','i');
const idPattern=new RegExp('^'+UUID+'$','i');
const recent=86400000;
function tail(file,limit){
  const fd=fs.openSync(file,'r');
  try{
    const size=fs.fstatSync(fd).size;
    const len=Math.min(size,limit), buf=Buffer.alloc(len);
    const n=fs.readSync(fd,buf,0,len,size-len);
    const lines=buf.toString('utf8',0,n).split(/\r?\n/);
    if(size>len)lines.shift();return lines;
  }finally{fs.closeSync(fd)}
}
// Only the timestamp of an actual user_message can move a thread in
// shortcut order. Starts, completions and metadata writes do not count.
function lastUser(lines){
  for(let i=lines.length-1;i>=0;i--){
    if(!lines[i].includes('"user_message"'))continue;
    let m;try{m=JSON.parse(lines[i])}catch{continue}
    if(m?.type==='event_msg'&&m.payload?.type==='user_message'){
      const at=Date.parse(m.timestamp);if(at>0)return at;
    }
  }
  return 0;
}
function interpret(lines,mtime,now=Date.now()){
  let state='unknown',when=mtime;
  for(let i=lines.length-1;i>=0;i--){
    const s=lines[i];
    if(!s.includes('"event_msg"')&&!s.includes('"turn.'))continue;
    let v;try{v=JSON.parse(s)}catch{continue}
    const type=v?.type==='event_msg'?v.payload?.type:v?.type?.startsWith?.('turn.')?v.type:'';
    if(['task_complete','turn_complete','turn.completed'].includes(type))state='done';
    else if(['turn_aborted','task_aborted','turn.failed','error'].includes(type))state='check';
    else if(['task_started','turn_started','turn.started','user_message'].includes(type))state=now-mtime<600000?'run':'unknown';
    else continue;
    when=Date.parse(v.timestamp)||mtime;break;
  }
  return {state,when};
}
const pad=n=>String(n).padStart(2,'0');
function dateDir(t,utc=false){
  const d=new Date(t),get=name=>d['get'+(utc?'UTC':'')+name]();
  return [String(get('FullYear')),pad(get('Month')+1),pad(get('Date'))];
}
function regular(f){
  try{return fs.lstatSync(f).isFile()}catch{return false}
}
// Classify from the first session_meta record, before applying the 8-row limit.
// Never treat message text mentioning "guardian" or "subagent" as a label.
function isChild(meta){
  if(!meta||typeof meta!=='object')return false;
  if(meta.parent_thread_id||meta.parent_session_id||meta.subagent_history_start_ordinal!=null)return true;
  const internal=v=>{
    if(typeof v==='string'){
      if(/^(?:sub[_-]?agent|guardian(?:[_ -]review)?|thread_spawn|review)$/i.test(v))return true;
      if(v.startsWith('{'))try{return internal(JSON.parse(v))}catch{}
      return false;
    }
    if(!v||typeof v!=='object')return false;
    return Object.keys(v).some(k=>/^(?:sub[_-]?agent|thread_spawn|guardian(?:_review)?)$/i.test(k))||
      internal(v.other)||internal(v.type)||internal(v.kind);
  };
  return internal(meta.source)||internal(meta.thread_source)||internal(meta.agent_role);
}
function metadata(file){
  const fd=fs.openSync(file,'r');
  try{
    const buf=Buffer.alloc(8192),chunks=[];
    for(let i=0;i<32;i++){
      const n=fs.readSync(fd,buf,0,buf.length,i*buf.length);
      if(!n&&!chunks.length)return null;
      const b=buf.subarray(0,n),end=b.indexOf(10);
      chunks.push(Buffer.from(end<0?b:b.subarray(0,end)));
      if(end>=0||n<buf.length){
        try{
          const v=JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/,''));
          return v.type==='session_meta'?v.payload:{};
        }catch{return null}
      }
    }
    return null;
  }finally{fs.closeSync(fd)}
}
// Only a click on a listed main thread can request user-facing Codex messages.
// Ignore reasoning, model context, command output and all unrecognized events.
function publicAnswer(lines){
  const parts=[];let done=false,complete='',seen=false;
  for(let i=lines.length-1;i>=0;i--){
    if(!lines[i].includes('"event_msg"'))continue;
    let v;try{v=JSON.parse(lines[i])}catch{continue}
    if(v.type!=='event_msg')continue;
    const p=v.payload||{};
    if(['task_started','turn_started','user_message'].includes(p.type)){seen=true;break}
    if(['task_complete','turn_complete','turn_aborted','task_aborted'].includes(p.type)){
      if(seen)break;
      seen=done=true;
      if(typeof p.last_agent_message==='string')complete=p.last_agent_message;
    }else if(p.type==='agent_message'&&typeof p.message==='string'&&
      (p.phase==null||p.phase==='commentary'||p.phase==='final_answer')){
      seen=true;parts.unshift(p.message);
    }
  }
  const text=(complete||parts.join('\n\n')).trim();
  return text?{status:'ok',partial:!done,truncated:text.length>16000,text:text.length>16000?'…'+text.slice(-16000):text}:{status:done?'empty':'running'};
}

function collect(home,now=Date.now(),cache=new Map()){
  const base=path.join(home,'sessions');
  if(!fs.existsSync(base))return {rows:[],error:'no_sessions'};
  const dirs=new Set(),candidates=[],names=new Map();
  // Avoid recursing into archives or scanning all years.
  for(let i=0;i<3;i++)for(const utc of [true,false]){
    const parts=dateDir(now-i*recent,utc);
    dirs.add(path.join(base,...parts));
  }
  for(const dir of dirs){
    let files;try{if(!fs.lstatSync(dir).isDirectory())continue;files=fs.readdirSync(dir)}catch{continue}
    for(const f of files){
      const match=f.match(filePattern);if(!match)continue;
      const file=path.join(dir,f);
      try{
        const st=fs.lstatSync(file);
        if(st.isFile()&&now-st.mtimeMs<recent)candidates.push({file,uuid:match[1],time:Math.round(st.mtimeMs),size:st.size});
      }catch{}
    }
  }
  const idx=path.join(home,'session_index.jsonl');
  if(candidates.length && regular(idx)){
    try{
      for(const l of tail(idx,160*1024)){
        if(!l)continue;
        try{
          const item=JSON.parse(l);
          if(idPattern.test(item.id)&&typeof item.thread_name==='string')
            names.set(item.id,item.thread_name.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').slice(0,90));
        }catch{}
      }
    }catch{}
  }
  const rows=[],live=new Set(),scanned=new Set();
  for(const c of candidates.sort((a,b)=>b.time-a.time)){
    if(scanned.has(c.uuid))continue;
    scanned.add(c.uuid);
    try{
      const stamp=c.time+':'+c.size, old=cache.get(c.uuid);
      let child=old?.child;
      if(child==null||old.file!==c.file||old.size>c.size){
        const meta=metadata(c.file);if(!meta)continue;
        if(meta.id&&meta.id.toLowerCase()!==c.uuid.toLowerCase())continue;
        child=isChild(meta);
      }
      live.add(c.uuid);
      if(child){
        cache.set(c.uuid,{child:true,file:c.file,size:c.size});continue;
      }
      const lines=old?.stamp===stamp?null:tail(c.file,256*1024);
      const previous=old?.file===c.file&&c.size>=old.size?old.sentAt||0:0;
      const seen=lines?lastUser(lines):0;
      const sentAt=Math.max(previous,seen<=now+1000?seen:0);
      let parsed=lines?interpret(lines,c.time,now):old.data;
      // Keep an observed start if a continuing, append-only log has pushed it
      // out of the tail. Never bridge a gap larger than the bytes we inspected.
      if(parsed.state==='unknown'&&old?.data?.state==='run'&&old.file===c.file&&
         c.size>old.size&&c.size-old.size<256*1024-4096&&now-c.time<600000&&
         c.time-old.time<600000&&c.time>=old.time)parsed=old.data;
      cache.set(c.uuid,{child:false,file:c.file,size:c.size,time:c.time,stamp,sentAt,data:parsed});
      const state=parsed.state==='run' && now-c.time>600000?'unknown':parsed.state;
      rows.push({uuid:c.uuid,name:names.get(c.uuid)||'',state,when:parsed.when,...(sentAt?{sentAt}:{}),...(state==='unknown'?{activity:c.time}:{})});
    }catch{}
    if(rows.length===8)break;
  }
  for(const k of cache.keys())if(!live.has(k))cache.delete(k);
  return {rows};
}
function frame(value){
  const body=Buffer.from(JSON.stringify(value),'utf8'),head=Buffer.alloc(4);
  head.writeUInt32LE(body.length,0);return Buffer.concat([head,body]);
}
function pinArgs(m){
  if(m?.op!=='pin'||m.version!==1||typeof m.on!=='boolean'||
     typeof m.nonce!=='string'||m.nonce.length!==24||!/^[0-9a-f]+$/.test(m.nonce))return null;
  return [m.nonce,m.on?'on':'off'];
}
const frameApp=()=>['BlinkFrame170.exe','BlinkFrame162.exe','BlinkFrame160.exe','BlinkFrame152.exe','BlinkFrame.exe','BlinkPin.exe'].map(name=>path.join(__dirname,name)).find(file=>regular(file))||path.join(__dirname,'BlinkPin.exe');
function pin(m){
  const args=pinArgs(m),file=frameApp();
  const end=(ok,reason)=>process.stdout.write(frame({pinned:ok?m.on:null,ok,reason}),()=>process.exit(0));
  if(!args||process.platform!=='win32'||!regular(file))return end(false,'missing');
  require('node:child_process').execFile(file,args,{windowsHide:true,timeout:8000,maxBuffer:2048},err=>end(!err,err?'window':''));
}
function fitLine(m){
  if(m?.op!=='fit'||typeof m.folded!=='boolean'||![m.width,m.height].every(n=>Number.isInteger(n)&&n>=24&&n<=8000))return null;
  if(m.repair!==undefined&&typeof m.repair!=='boolean')return null;
  // Legacy requests must not trigger another non-client repaint.
  return m.width+' '+m.height+' '+Number(m.folded)+'\n';
}
function keysLine(m){
  if(m?.op!=='keys'||![0,1,3].includes(m.mod)||!Number.isInteger(m.count)||m.count<0||m.count>7||
    !Number.isInteger(m.epoch)||m.epoch<1||m.epoch>9999999)return null;
  return 'K '+m.mod+' '+m.count+' '+m.epoch+'\n';
}
function hotkeyEvent(s){
  const msg=s.match(/^(key|keys) ([1-9]\d{0,6}) (\d{1,6})$/);
  if(!msg)return null;
  const value=Number(msg[3]);
  if(msg[1]==='key'?(value>18||value===8):(value>0x7ffff||(value&0x100)))return null;
  return {frame:msg[1],epoch:Number(msg[2]),value};
}
function codexSelection(title,rows){
  const clean=s=>String(s||'').normalize('NFC').replace(/\s+/g,' ').trim();
  const name=clean(title).replace(/^Codex\s+[-–—|·]\s+/i,'').replace(/\s+[-–—|·]\s+Codex$/i,'');
  if(name.length<3||name.length>=90||/^(codex|new chat|new thread|新对话|新聊天)$/i.test(name))return null;
  const matches=rows.filter(t=>clean(t.name)===name);
  return matches.length===1?matches[0]:null;
}
function watch(){
  const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex');
  const cache=new Map();
  let buffer=Buffer.alloc(0),timer=null,prev='',child=null,ended=false;
  const reply=msg=>{if(!ended)process.stdout.write(frame(msg))};
  let tracked=[],previousFocus='';
  function poll(){
    let v;
    try{v=collect(home,Date.now(),cache)}catch{v={rows:[],error:'unavailable'}}
    tracked=v.rows;
    if(child?.spawnfile?.endsWith('BlinkFrame170.exe')&&child.stdin.writable)child.stdin.write('C\n');
    const s=JSON.stringify(v);
    if(s!==prev){prev=s;reply(v)}
  }
  function answer(m){
    if(!timer||typeof m.uuid!=='string'||!idPattern.test(m.uuid)||typeof m.request!=='string'||!/^[a-f0-9]{24}$/.test(m.request))return close(1);
    let result={status:'changed'};
    try{
      const item=cache.get(m.uuid);
      if(item?.child===false&&regular(item.file)){
        const meta=metadata(item.file);
        if(meta?.id===m.uuid&&!isChild(meta))result=publicAnswer(tail(item.file,512*1024));
      }
    }catch{result={status:'wait'}}
    reply({request:m.request,result});
  }
  function stop(){
    previousFocus='';
    const old=child;child=null;
    if(old?.stdin.writable)old.stdin.end('end\n');
  }
  function start(m){
    const args=pinArgs({op:'pin',nonce:m.nonce,version:m.version,on:true});
    const file=frameApp();
    if(!args||child||process.platform!=='win32'||!regular(file))return reply({frame:'error'});
    const p=child=require('node:child_process').spawn(file,[args[0],'fit'],{
      windowsHide:true,stdio:['pipe','pipe','ignore']});
    const finish=()=>{if(p===child){child=null;reply({frame:'error'})}};
    p.stdin.on('error',finish);p.on('error',finish);p.on('exit',finish);
    require('node:readline').createInterface({input:p.stdout}).on('line',s=>{
      if(child!==p)return;
      if(['ready','fit','skip','measure'].includes(s))return reply({frame:s,
        keys:s==='ready'&&!file.endsWith('BlinkPin.exe'),hideAware:s==='ready'&&/BlinkFrame(?:170|162|160|152)\.exe$/.test(file),
        quick:s==='ready'&&/BlinkFrame(?:170|162|160)\.exe$/.test(file),
        numpad:s==='ready'&&/BlinkFrame(?:170|162)\.exe$/.test(file),trail:s==='ready'&&file.endsWith('BlinkFrame170.exe')});
      if(s.startsWith('codex ')&&timer&&file.endsWith('BlinkFrame170.exe')){
        const title=Buffer.from(s.slice(6),'base64').toString('utf8');
        const t=codexSelection(title,tracked);
        const stamp=t?t.uuid+'@'+t.when:'';
        if(t)reply({activeThread:t.uuid,when:t.when,confirmed:stamp===previousFocus});
        previousFocus=stamp;
        return;
      }
      const event=hotkeyEvent(s);
      if(event)reply({...event,at:Date.now()});
    });
  }
  function close(code=0){
    if(ended)return;
    ended=true;clearInterval(timer);stop();
    process.stdin.pause();process.exitCode=code;
    setTimeout(()=>process.exit(code),750).unref();
  }
  function handle(m){
    if(m?.op==='watch'&&m.version===1&&!timer){
      poll();timer=setInterval(poll,4000);return;
    }
    if(m?.op==='pin'&&!timer&&!child){
      const req=m;process.stdin.pause();ended=true;pin(req);return;
    }
    if(m?.op==='answer')return answer(m);
    if(m?.op==='frame')return start(m);
    if(m?.op==='release'){stop();return}
    const line=m?.op==='hidden'&&/BlinkFrame(?:170|162|160|152)\.exe$/.test(child?.spawnfile||'')?'H\n':fitLine(m)||keysLine(m);
    if(line&&child?.stdin.writable){child.stdin.write(line);return}
    if(line)return reply({frame:'error'});
    close(1);
  }
  process.stdin.on('data',b=>{
    buffer=Buffer.concat([buffer,b]);
    while(!ended&&buffer.length>=4){
      const len=buffer.readUInt32LE(0);
      if(len>512||len===0)return close(1);
      if(buffer.length<4+len)return;
      const msg=buffer.subarray(4,4+len);
      buffer=buffer.subarray(4+len);
      try{handle(JSON.parse(msg.toString('utf8')))}catch{return close(1)}
    }
  });
  process.stdin.on('end',()=>close());
  process.stdout.on('error',()=>close());
}
module.exports={interpret,collect,frame,dateDir,pinArgs,fitLine,keysLine,hotkeyEvent,codexSelection,isChild,publicAnswer};
if(require.main===module)watch();
