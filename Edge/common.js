/* Shared by the service worker and the private extension window. */
'use strict';
globalThis.Blink = (() => {
  const base = 'https://chatgpt.com/';
  function route(url) {
    try {
      const u = new URL(url);
      if (u.origin !== 'https://chatgpt.com') return '';
      return u.pathname + (u.searchParams.get('temporary-chat')==='true'?'?temporary-chat=true':'');
    } catch { return ''; }
  }
  const title = t => (t || '').replace(/^(?:ChatGPT\s*[-–—|·]\s*)|(?:\s*[-–—|·]\s*ChatGPT)$/gi,'').trim().slice(0,125)||'ChatGPT';
  const prefs = {cache:false,light:false,alerts:false,native:false};
  const key = (tab,path) => 'w'+tab+'@'+path;
  const attention = t => !!t.unread;
  const head = (tab,path) => ({id:key(tab.id,path),tab:tab.id,path,title:title(tab.title),
    kind:'web',state:tab.discarded?'sleep':tab.status==='loading'?'load':'unknown',
    when:Date.now(),activity:Number(tab.lastAccessed)||0,unread:false,seenAt:0,snippet:'',clip:''});
  // Only stable chat links and Codex UUIDs can outlive a tab. No query
  // strings, temporary chats, page titles or ordinary browsing history.
  function stable(id){
    if(typeof id!=='string'||id.length>400)return '';
    if(/^c[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))return id;
    const m=id.match(/^w\d*@(\/(?:g\/[\w%.-]+\/)?c\/[a-zA-Z0-9_-]+)\/?$/);
    return m&&!m[1].includes('..')&&!m[1].includes('%')?'w@'+m[1]:'';
  }
  return {base,route,title,prefs,key,attention,head,stable};
})();
