'use strict';
// Run explicitly as the current Windows user, not on browser startup.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const host='world.this_is_my.blink';
const regKey='HKCU\\Software\\Microsoft\\Edge\\NativeMessagingHosts\\'+host;
const id=fs.readFileSync(path.join(__dirname,'id.txt'),'ascii').trim();
const file=path.join(__dirname,'host.json');
const launcher=path.join(__dirname,'launch.cmd');
const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../Edge/manifest.json'),'utf8'));
const expected=crypto.createHash('sha256').update(Buffer.from(manifest.key,'base64')).digest('hex').slice(0,32)
  .replace(/[a-f0-9]/g,d=>String.fromCharCode(97+parseInt(d,16)));
if(expected!==id || !/^[a-p]{32}$/.test(id))throw Error('Extension ID mismatch');
function plan(){
  if(/[%"\r\n]/.test(process.execPath))throw Error('Please put Node.js in a standard path');
  const json={name:host,description:'Blink: recent local Codex status',path:launcher,type:'stdio',allowed_origins:['chrome-extension://'+id+'/']};
  const cmd='@echo off\r\n@setlocal DisableDelayedExpansion\r\n@chcp 65001 >nul\r\n@"'+process.execPath+'" "%~dp0native.cjs"\r\n';
  return {cmd,json};
}
function run(){
  const mode=process.argv[2];
  if(mode==='check'){console.log(plan().json);return}
  if(process.platform!=='win32'||!['add','remove'].includes(mode))throw Error('Use Connect.cmd or Disconnect.cmd on Windows');
  if(Number(process.versions.node.split('.')[0])<18)throw Error('Node.js 18 or newer is needed');
  if(/^\\\\/.test(__dirname))throw Error('Please extract to a local folder');
  const reg=path.join(process.env.SystemRoot,'System32','reg.exe');
  const regCmd=(...args)=>cp.execFileSync(reg,args,{windowsHide:true,stdio:'inherit'});
  // Use JSON via PowerShell with an explicit Unicode output encoding to compare paths safely.
  const ps=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
  const script="[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); $p='Registry::HKEY_CURRENT_USER\\Software\\Microsoft\\Edge\\NativeMessagingHosts\\"+host+"'; if(Test-Path -LiteralPath $p){(Get-Item -LiteralPath $p).GetValue('')}";
  const current=cp.execFileSync(ps,['-NoProfile','-NonInteractive','-Command',script],{encoding:'utf8',windowsHide:true}).trim();
  if(current&&current.toLowerCase()!==file.toLowerCase())throw Error('Another copy is already registered. Disconnect it from its folder first.');
  if(mode==='remove'){
    if(current)regCmd('delete',regKey,'/ve','/f');
    for(const f of [file,launcher])if(fs.existsSync(f))fs.unlinkSync(f);
    console.log('Blink host disconnected.');return;
  }
  const {cmd,json}=plan();
  fs.writeFileSync(launcher,cmd);fs.writeFileSync(file,JSON.stringify(json,null,2));
  regCmd('add',regKey,'/ve','/t','REG_SZ','/d',file,'/f');
  console.log('Registered for the current user. Enable Codex inside Blink settings.');
}
try{run()}catch(e){console.error(e.message);process.exitCode=1}
