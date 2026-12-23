'use strict';
importScripts('common.js');
importScripts('seen.js');
const B=Blink, S=chrome.storage.session, L=chrome.storage.local;
const read=async k=>(await S.get(k))[k];
const prefs=async ()=>({...B.prefs,...(await L.get('prefs')).prefs});
const tag=n=>'tab:'+n;
const board=chrome.runtime.getURL('index.html');
const liveTab=async id=>chrome.tabs.get(id).catch(()=>null);
const rows=async ()=>Object.entries(await S.get(null)).filter(([k])=>k.startsWith('tab:')).map(([,t])=>t);
let tail=Promise.resolve();
const serial=fn=>{const job=tail.then(fn); tail=job.catch(()=>{});return job};
const quiet=p=>p.catch(()=>{});
async function markRead(t){
  const k=tag(t.tab),fresh=await read(k);
  if(fresh?.id!==t.id||fresh.when!==t.when||!fresh.unread||fresh.state==='run')return 'changed';
  await S.set({[k]:{...fresh,unread:false,seenAt:Date.now()}});await badges();
  if(chrome.notifications?.clear)quiet(chrome.notifications.clear('notice:'+t.tab));
  return 'ok';
}
const receipts=BlinkReceipts(B,id=>read(tag(id)),t=>serial(()=>markRead(t)));
chrome.windows.onFocusChanged?.addListener(w=>{if(w>0)receipts.scan()});
async function badges(){
  const n=(await rows()).filter(B.attention).length;
  await chrome.action.setBadgeBackgroundColor({color:'#3658f3'});
  await chrome.action.setBadgeText({text:n?String(n):''});
}
async function upsert(tab,refresh=false){
  const k=tag(tab.id), path=B.route(tab.url), old=await read(k);
  if(!path||tab.incognito){
    if(old){await S.remove(k);if(old.unread)await badges()}
    return null;
  }
  let t;
  if(old && old.path===path){
    t={...old,title:B.title(tab.title||old.title)};
    if(refresh||tab.discarded){
      t.state=tab.discarded?'sleep':'load';t.ready=false;t.first=t.ttfb=null;t.maxTask=0;
    }
  }else t=B.head(tab,path);
  t.activity=Math.max(t.activity||0,Number(tab.lastAccessed)||0);
  if(JSON.stringify(t)!==JSON.stringify(old))await S.set({[k]:t});
  if(old?.unread && !t.unread)await badges();
  return t;
}
async function ping(tab,config,rescue=false){
  if(!tab||!B.route(tab.url)||tab.incognito||tab.discarded)return;
  const query=()=>chrome.tabs.sendMessage(tab.id,{op:'ping',prefs:config},{frameId:0});
  try{await query()}catch{
    // Sideloaded extensions miss the tabs that were open at install time.
    if(!rescue || tab.status!=='complete')return;
    try {
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:['observe.js']});
      await query();
    }catch{}
  }
}
async function sync(){
  const tabs=(await chrome.tabs.query({url:B.base+'*'})).filter(t=>!t.incognito);
  for(const t of await rows())if(!tabs.some(a=>a.id===t.tab))await S.remove(tag(t.tab));
  const p=await prefs();
  for(const tab of tabs){
    await upsert(tab);quiet(ping(tab,p,true));
  }
  await badges();
}
async function state(m,sender){
  const tab=await liveTab(sender.tab.id);
  if(!tab || sender.frameId!==0 || !B.route(sender.url) || B.route(tab.url)!==m.path || tab.incognito)return {retry:true};
  const k=tag(tab.id), old=await read(k);
  const t=old?.path===m.path?old:B.head(tab,m.path);
  const config=await prefs();
  const alert=!!(m.update && !t.unread);
  if(t.state!==m.state||m.update)t.when=Date.now();
  t.title=B.title(tab.title||t.title);
  t.state=m.state;t.ready=!!m.ready;
  t.ttfb=m.ttfb;t.first=m.first;t.maxTask=m.maxTask;
  t.snippet=config.cache?String(m.snippet||'').slice(-2601):'';
  t.unread=m.state==='run'?false:t.unread||!!m.update;
  if(m.runStart)t.when=m.runStart;
  if(m.update||m.runStart)t.activity=Math.max(t.activity||0,m.update?Date.now():m.runStart);
  await S.set({[k]:t});
  if(alert||m.state==='run'||old?.path!==m.path)await badges();
  if(t.unread&&tab.active)receipts.run(tab.id);
  if(alert && config.alerts && await chrome.permissions.contains({permissions:['notifications']})){
    listenForClicks();
    if(chrome.notifications)quiet(chrome.notifications.create('notice:'+t.tab,{
      type:'basic',iconUrl:'art/128.png',title:'Blink · 网页有更新',
      message:'一条对话结束了生成，点此查看。',silent:true
    }));
  }
  return true;
}
async function focusTab(t){
  const tab=await liveTab(t.tab);
  if(!tab || B.route(tab.url)!==t.path)return 'changed';
  if(tab.incognito||tab.pendingUrl&&B.route(tab.pendingUrl)!==t.path)return 'changed';
  await chrome.tabs.update(t.tab,{active:true});
  await chrome.windows.update(tab.windowId,{focused:true});
  receipts.run(tab.id);
  return 'ok';
}
async function popup(tab){
  const locks=globalThis.navigator?.locks;
  return locks?locks.request('blink-open-panel',()=>openPanel(tab)):openPanel(tab);
}
async function openPanel(tab){
  const pick=B.route(tab?.url)&&!tab.incognito?tab.id:null;
  if(pick)await upsert(tab);
  let wid=await read('win');
  // Checking our own extension pages doesn't require permission to see unrelated sites.
  const contexts=chrome.runtime.getContexts?await chrome.runtime.getContexts({contextTypes:['TAB']}).catch(()=>[]):[];
  const open=contexts.find(c=>c.documentUrl?.split('?')[0]===board&&c.windowId>0);
  if(open)wid=open.windowId;
  const win=wid?await chrome.windows.get(wid,{populate:true}).catch(()=>null):null;
  if(win && (open||win.tabs?.some(a=>[a.url,a.pendingUrl].some(u=>u?.split(/[?#]/,1)[0]===board)))){
    await chrome.windows.update(wid,{focused:true,state:'normal'});
    quiet(chrome.runtime.sendMessage({op:'select',tab:pick}));return;
  }
  const url=board+(pick?'?tab='+pick:'');
  const w=await chrome.windows.create({url,type:'popup',width:428,height:730,focused:true});
  await S.set({win:w.id});
}
async function jump(){
  const list=(await rows()).filter(B.attention).sort((a,b)=>a.when-b.when);
  for(const t of list)if(await focusTab(t)==='ok')return;
  await popup((await chrome.tabs.query({currentWindow:true,active:true}))[0]);
}
async function setup(){
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({id:'clip',title:'收进 Blink 速览',contexts:['selection'],documentUrlPatterns:[B.base+'*']});
  await sync();
}
chrome.runtime.onInstalled.addListener(()=>quiet(serial(setup)));
chrome.runtime.onStartup.addListener(()=>quiet(serial(sync)));
chrome.action.onClicked.addListener(t=>quiet(serial(()=>popup(t))));
chrome.commands.onCommand.addListener(s=>{if(s==='jump')quiet(serial(jump))});
chrome.windows.onRemoved.addListener(wid=>quiet(serial(async()=>{if(await read('win')===wid)await S.remove('win')})));
chrome.tabs.onActivated?.addListener(({tabId})=>quiet(serial(async()=>{
  const tab=await liveTab(tabId);
  if(tab&&B.route(tab.url)&&!tab.incognito){
    const t=await upsert(tab);if(t)await S.set({[tag(tabId)]:{...t,activity:Date.now()}});
    if(t?.unread)receipts.run(tabId);
  }
})));
chrome.tabs.onUpdated.addListener((id,change,tab)=>{
  if(!('url' in change||'status' in change||'discarded' in change||'title' in change))return;
  if(!B.route(tab.url) && !('url' in change || change.status==='complete'))return;
  quiet(serial(async()=>{
    const current=await liveTab(id);if(!current)return;
    if(!B.route(current.url) && current.status==='loading' && !change.url)return;
    const row=await upsert(current,change.status==='loading'&&!change.url&&current.status==='loading');
    if(row&&(change.url||change.status==='complete')){
      quiet(ping(current,await prefs()));
      if(row.unread&&current.active)receipts.run(id);
    }
  }));
});
chrome.tabs.onRemoved.addListener(id=>quiet(serial(async()=>{
  const k=tag(id),old=await read(k);
  if(old){await S.remove(k);if(old.unread)await badges()}
})));
chrome.contextMenus.onClicked.addListener((info,tab)=>quiet(serial(async()=>{
  if(info.menuItemId!=='clip'||!info.selectionText||B.route(info.pageUrl)!==B.route(tab.url))return;
  const t=await upsert(tab);
  if(!t)return;
  await S.set({[tag(tab.id)]:{...t,clip:String(info.selectionText).slice(0,4000),clipWhen:Date.now()}});
  await popup(tab);
})));
let listening=false;
function listenForClicks(){
  if(listening||!chrome.notifications)return;
  listening=true;
  chrome.notifications.onClicked.addListener(n=>quiet(serial(async()=>{
    const t=await read(tag(Number(n.split(':')[1])));if(t?.unread)await focusTab(t);
  })));
}
listenForClicks();
async function handle(m){
  if(m.op==='visibility17')return 'ok17';
  if(m.op==='sync'){await sync();receipts.scan();return 'ok'}
  if(m.op==='new'){
    const wins=await chrome.windows.getAll({windowTypes:['normal']});
    const w=wins.find(w=>!w.incognito);
    let tab;
    if(w)tab=await chrome.tabs.create({windowId:w.id,url:B.base,active:false});
    else tab=(await chrome.windows.create({url:B.base,focused:false})).tabs[0];
    const current=await liveTab(tab.id);
    return await upsert({...current,id:tab.id,url:current?.url&&current.url!=='about:blank'?current.url:B.base});
  }
  if(m.op==='prefsSet'){
    const p={...await prefs()};
    for(const k of Object.keys(B.prefs))if(typeof m.delta?.[k]==='boolean')p[k]=m.delta[k];
    await L.set({prefs:p});
    if(!p.cache)for(const t of await rows())if(t.snippet)await S.set({[tag(t.tab)]:{...t,snippet:''}});
    await sync();return 'ok';
  }
  if(m.op==='show'){await popup();return 'ok'}
  const k=tag(m.tab),t=await read(k);
  if(!t||t.id!==m.id)return 'changed';
  if(m.op==='visit')return focusTab(t);
  if(m.op==='read')return m.when!==undefined&&m.when!==t.when?'changed':markRead(t);
  if(m.op==='clearClip'){await S.set({[k]:{...t,clip:'',clipWhen:0}});return 'ok'}
  if(m.op==='measure'){quiet(ping(await liveTab(t.tab),await prefs(),true));return 'ok'}
  return 'bad';
}
chrome.runtime.onMessage.addListener((m,s,respond)=>{
  if(s.id!==chrome.runtime.id)return;
  if(m.op==='prefs'){prefs().then(respond);return true}
  if(m.op==='state' && s.tab && B.route(s.url)){
    serial(()=>state(m,s)).then(respond,()=>respond(false));return true;
  }
  if(!s.url?.startsWith(board))return;
  serial(()=>handle(m)).then(respond,()=>respond('error'));return true;
});
