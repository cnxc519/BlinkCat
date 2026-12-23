'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {test}=require('node:test');
const root=path.resolve(__dirname,'..');
const content=file=>fs.readFileSync(path.join(root,file),'utf8');
test('launch instructions and native connector agree on the extension ID and local paths',()=>{
 const id=content('Codex/id.txt').trim();
 assert.match(id,/^[a-p]{32}$/);
 assert(content('先读我.md').includes('chrome-extension://'+id+'/login.html'));
 for(const file of ['Edge/login.html','Edge/login.js','Edge/art/blink.ico','Codex/Connect.cmd','tools/Startup.ps1'])assert(fs.statSync(path.join(root,file)).isFile());
 const s=content('tools/Startup.ps1');
 assert(s.includes("GetFolderPath('Startup')"));assert(s.includes("$Action='Status'"));
 assert(s.includes("SupportsShouldProcess=$true"));assert(s.includes('if ($exists -and !$matches)'));
});
test('the demo is offline and client privacy defaults are opt-in',()=>{
 const demo=content('Blink-试玩.html');
 assert(demo.includes("connect-src 'none'"));assert(!demo.includes('<script src='));
 assert(!demo.includes('chrome.runtime.connectNative'));
 const m=JSON.parse(content('Edge/manifest.json'));
 assert.deepEqual(m.host_permissions,['https://chatgpt.com/*']);
 assert.deepEqual(m.optional_permissions,['nativeMessaging','notifications']);
 assert.equal(m.incognito,'not_allowed');
});
test('README and AI guide use existing local links',()=>{
 for(const file of ['README.md','AGENTS.md'])for(const m of content(file).matchAll(/(?:\]\(|src=")([^")#]+)(?:#[^")]+)?[")]/g)){
   if(/^[a-z]+:/i.test(m[1]))continue;
   assert(fs.existsSync(path.join(root,m[1])),m[1]);
 }
});
