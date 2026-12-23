'use strict';
// Windows opens this packaged page only on login. Never navigate an existing
// tab. Coordinate with the toolbar opener, including simultaneous launches.
(async()=>{
  const board=chrome.runtime.getURL('index.html');
  const isBoard=url=>typeof url==='string' && url.split(/[?#]/,1)[0]===board;
  const S=chrome.storage.session;
  async function open(){
    const {win,login19}=await S.get(['win','login19']);
    const current=await chrome.runtime.getContexts({contextTypes:['TAB']});
    const ids=new Set(current.filter(c=>c.frameId===0&&isBoard(c.documentUrl)).map(c=>c.windowId));
    const popups=await chrome.windows.getAll({windowTypes:['popup'],populate:true});
    const live=popups.filter(w=>!w.incognito&&w.type==='popup'&&(ids.has(w.id)||
      w.tabs?.some(tab=>isBoard(tab.url)||isBoard(tab.pendingUrl))));
    let panel=live.find(w=>w.alwaysOnTop)||live.find(w=>w.id===win)||live[0];
    if(!panel){
      const width=Math.min(368,screen.availWidth),height=Math.min(290,screen.availHeight);
      panel=await chrome.windows.create({
        type:'popup',url:board+'?login=1',focused:false,width,height,
        left:(screen.availLeft||0)+Math.max(0,screen.availWidth-width-14),
        top:(screen.availTop||0)+Math.max(0,Math.min(screen.availHeight-height,Math.round(screen.availHeight*.22)))
      });
    }else if(!login19&&!panel.alwaysOnTop&&!panel.focused&&
            (panel.id!==win||panel.state==='minimized')){
      // A restored popup may have lost its native frame. Only ask that panel
      // once, without interrupting an active composer or a deliberate unpin.
      await chrome.runtime.sendMessage({op:'login19',windowId:panel.id}).catch(()=>{});
    }
    if(panel?.id>0)await S.set({win:panel.id,login19:true});
  }
  try{
    await navigator.locks.request('blink-open-panel',open);
    window.close();
  }catch{
    document.getElementById('progress').textContent='暂时没能打开一瞬。可以在 Edge 按 Alt + K 打开。';
  }
})();
