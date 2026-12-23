'use strict';
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const cwd=path.resolve(__dirname,'..');
function run(...args){
  const r=spawnSync(process.execPath,args,{cwd,stdio:'inherit'});
  if(r.error)throw r.error;
  if(r.status!==0)process.exit(r.status||1);
}
run('demo/build.cjs','--check');
run('--test',...fs.readdirSync(path.join(cwd,'tests')).filter(n=>n.endsWith('.test.cjs')).sort().map(n=>'tests/'+n));
if(!process.argv.includes('--unit')){
  for(const name of ['widget','browser','background','visible','sends'])run('tests/'+name+'.cjs');
}
