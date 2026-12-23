'use strict';
// Rebuild the self-contained preview without real browser or native bindings.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const files=['common','trail','pictures','widget','board','keys','rest','ui'];
const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'";
let out=read('Edge/index.html')
  .replace('<meta charset="UTF-8">',m=>m+'<meta http-equiv="Content-Security-Policy" content="'+csp+'">')
  .replace('<title>Blink · 一瞬</title>','<title>Blink · 一瞬　离线试玩</title>')
  .replace('<link rel="stylesheet" href="ui.css">',()=>'<style>'+read('Edge/ui.css')+'</style>')
  .replace(/<script src="([a-z]+)\.js"><\/script>/g,(_,name)=>{
    if(name==='dispatch'||name==='seen')return '';
    if(name!=='bridge'&&!files.includes(name))throw Error('Unexpected script '+name);
    return '<script>\n'+read(name==='bridge'?'demo/mock.js':'Edge/'+name+'.js')+'\n</script>';
  });
for(const [file,type] of [['art/48.png','png'],['art/blink.svg','svg+xml']]){
  const data=fs.readFileSync(path.join(root,'Edge',file)).toString('base64');
  out=out.replaceAll(file,'data:image/'+type+';base64,'+data);
}
if(out.includes('<script src')||!out.includes("connect-src 'none'")||out.includes('chrome.runtime.connectNative'))
  throw Error('Unexpected preview dependency');
const target=path.join(root,'Blink-试玩.html');
if(process.argv.includes('--check')){
  if(fs.readFileSync(target,'utf8').replace(/\r\n/g,'\n')!==out)throw Error('Run node demo/build.cjs');
}else fs.writeFileSync(target,out);
