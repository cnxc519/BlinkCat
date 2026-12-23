'use strict';
// Files stay in the popup's memory. No clipboard read permission, base64 in
// storage, link fetches, automatic uploads, or transfer to the native host.
globalThis.BlinkPictures=({$,key,current,change,notice,show,busy,icon,onDraft})=>{
  const piles=new Map(),input=$('#chooseFiles'),list=$('#photos'),draft=$('#draft');
  const mb=1024*1024;
  const get=(id=key())=>piles.get(id)||[];
  const stamp=(id=key())=>get(id).map(x=>x.token).join('.');
  const total=()=>[...piles.values()].flat().reduce((a,b)=>a+b.file.size,0);
  const allowed=f=>['image/png','image/webp','image/jpeg'].includes(f.type)&&f.size>0&&f.size<=8*mb;
  let loaded='',requested=null,waiting=false;
  const clear=(id=key())=>{
    for(const x of get(id))URL.revokeObjectURL(x.url);
    piles.delete(id);
  };
  function erase(id,token){
    const old=get(id).find(x=>x.token===token);
    if(!old||busy())return;
    const rest=get(id).filter(x=>x!==old);
    URL.revokeObjectURL(old.url);
    if(rest.length)piles.set(id,rest);else piles.delete(id);
    change();draft.focus({preventScroll:true});
  }
  function view(item,i){
    show('图片 '+(i+1));
    const box=$('#dialogBody'),big=document.createElement('img');
    big.src=item.url;big.alt='图片预览';big.className='largeImage';
    const note=document.createElement('p');
    note.textContent=item.w+' × '+item.h+'　·　'+Math.max(1,Math.round(item.file.size/1024))+' KB　·　仅在本窗口暂存';
    box.append(big,note);
    if(navigator.clipboard?.write&&globalThis.ClipboardItem){
      const btn=document.createElement('button');btn.className='primary';btn.textContent='复制图片';
      btn.onclick=async()=>{
        try{
          const png=item.file.type==='image/png'?item.file:new Promise((resolve,reject)=>{
            const c=document.createElement('canvas');c.width=item.w;c.height=item.h;
            c.getContext('2d').drawImage(big,0,0);
            c.toBlob(b=>b?resolve(b):reject(Error('encode')),'image/png');
          });
          await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);btn.textContent='已复制图片';
        }catch{btn.textContent='请右键复制图片'}
      };
      box.append(btn);
    }
  }
  function paint(){
    const id=key(),rows=get(id),token=stamp(id);
    const web=current()?.kind==='web';
    $('#photo').disabled=busy()||waiting||rows.length>=4;
    document.body.classList.toggle('picturesPending',waiting||piles.size>0);
    if(token===loaded)return;
    loaded=token;list.replaceChildren();list.hidden=!rows.length;
    rows.forEach((item,i)=>{
      const card=document.createElement('div'),img=document.createElement('img');
      const open=document.createElement('button'),del=document.createElement('button');
      img.src=item.url;img.alt='图片 '+(i+1);img.draggable=false;
      open.append(img);open.className='photoZoom';open.title='查看图片 '+(i+1);open.onclick=()=>view(item,i);
      del.className='photoDelete';del.title='移除图片 '+(i+1);del.setAttribute('aria-label',del.title);
      del.append(icon('x',13));del.onclick=()=>erase(id,item.token);
      card.append(open,del);list.append(card);
    });
    const hint=document.createElement('span');
    hint.textContent=web?'关窗后清空':'点图复制';
    if(rows.length)list.append(hint);
  }
  async function add(files,id=key()){
    if(!files.length||busy()||waiting)return;
    if(id!==key())return notice('对话已切换，请重新选图。',true);
    if(!current())return notice('请先选择一条对话再加图片。',true);
    const rows=get(id),bytes=files.reduce((v,f)=>v+f.size,0);
    if(files.length+rows.length>4)return notice('一条消息最多放 4 张图片。',true);
    if(!files.every(allowed))return notice('支持 PNG、JPG、WebP，每张最多 8 MB。',true);
    if(bytes+rows.reduce((s,x)=>s+x.file.size,0)>12*mb||bytes+total()>24*mb)
      return notice('每条最多 12 MB，所有图片草稿合计最多 24 MB。',true);
    const fresh=[];
    waiting=true;onDraft();
    try{
      for(const file of files){
        const url=URL.createObjectURL(file),img=new Image();
        const item={file,url,token:crypto.randomUUID()};fresh.push(item);
        img.src=url;await img.decode();
        if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>32000000)throw Error('dimensions');
        item.w=img.naturalWidth;item.h=img.naturalHeight;
      }
      if(key()!==id||busy()||!current()||rows.length&&rows!==get(id))throw Error('changed');
      piles.set(id,[...rows,...fresh]);fresh.length=0;
      change();draft.focus({preventScroll:true});
      if(current()?.kind==='codex')notice('Codex 需手动粘贴。点缩略图可单独复制图片。');
    }catch(e){
      notice(e.message==='changed'?'目标变了，请重新粘贴。':'图片无法预览或超过 3200 万像素，这批没有添加。',true);
    }finally{
      for(const item of fresh)URL.revokeObjectURL(item.url);
      waiting=false;onDraft();
    }
  }
  $('#photo').onclick=()=>{requested=key();input.value='';input.click()};
  input.onchange=()=>{const files=[...input.files];input.value='';add(files,requested)};
  document.addEventListener('paste',e=>{
    if(e.defaultPrevented||$('dialog').open||$('#card').getClientRects().length===0||e.target===$('#query'))return;
    const fs=[...(e.clipboardData?.files||[])];
    if(!fs.length)return;
    e.preventDefault();add(fs);
  });
  for(const event of ['dragover','drop','dragleave'])document.addEventListener(event,e=>{
    if(!e.dataTransfer?.types.includes('Files'))return;
    e.preventDefault();
    const inCard=$('#card').getClientRects().length>0&&!$('dialog').open;
    if(event==='dragleave'&&e.relatedTarget)return;
    $('#card').classList.toggle('dragOver',event==='dragover'&&inCard);
    if(event==='drop'&&inCard)add([...e.dataTransfer.files]);
  });
  window.addEventListener('beforeunload',e=>{
    if(!IO.demo&&(piles.size||waiting)){e.preventDefault();e.returnValue=true}
  });
  return {paint,clear,stamp,get,view,files:()=>get().map(x=>x.file),get waiting(){return waiting},get pending(){return piles.size>0}};
};
