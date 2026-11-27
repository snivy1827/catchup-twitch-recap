// Reproducible optional Windows x64 native OBS 33 filter build.
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=process.cwd(),dir=path.join(root,'local-runtime','obs-audio-build');fs.mkdirSync(dir,{recursive:true});
const downloads=[['zig.zip','https://ziglang.org/download/0.13.0/zig-windows-x86_64-0.13.0.zip','d859994725ef9402381e557c60bb57497215682e355204d754ee3df75ee3c158'],['obs-sdk.zip','https://codeload.github.com/obsproject/obs-studio/zip/refs/tags/33.0.0','bdab14146289f39be6c12d5165812ba5b37b5231f857cb84aa5e4bafeaaa8686']];
const run=(exe,args)=>new Promise((resolve,reject)=>execFile(exe,args,{cwd:root,windowsHide:true,timeout:300000,maxBuffer:2_000_000,env:{...process.env,ZIG_GLOBAL_CACHE_DIR:path.join(dir,'cache')}},(e,out,err)=>e?reject(Error(err||e.message)):resolve(out)));
for(const [name,url,hash]of downloads){
 const file=path.join(dir,name);
 if(!fs.existsSync(file)){const r=await fetch(url);if(!r.ok)throw Error('Build download HTTP '+r.status);fs.writeFileSync(file,Buffer.from(await r.arrayBuffer()));}
 if(createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==hash)throw Error('Build download checksum mismatch: '+name);
}
const zig=path.join(dir,'zig','zig-windows-x86_64-0.13.0','zig.exe'),sdk=path.join(dir,'sdk','obs-studio-33.0.0');
const python=process.env.PYTHON||(fs.existsSync('local-runtime/ocr-python.json')?JSON.parse(fs.readFileSync('local-runtime/ocr-python.json','utf8')).python:'python');
// Python avoids very slow per-entry PowerShell ZIP extraction on large SDKs.
for(const [name,target,marker]of [['zig.zip','zig',zig],['obs-sdk.zip','sdk',path.join(sdk,'libobs','obs-module.h')]]){
 if(!fs.existsSync(marker))await run(python,['-c','import zipfile,sys;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])',path.join(dir,name),path.join(dir,target)]);
}
fs.writeFileSync(path.join(dir,'obsconfig.h'),'#pragma once\n#define OBS_VERSION "33.0.0"\n#define OBS_INSTALL_PREFIX ""\n#define OBS_DATA_PATH "data"\n');
fs.writeFileSync(path.join(dir,'obs.def'),'LIBRARY obs.dll\nEXPORTS\nobs_register_source_s\nobs_data_get_string\nobs_data_get_int\nobs_get_audio_info\n');
await run(zig,['dlltool','-d',path.join(dir,'obs.def'),'-l',path.join(dir,'obs.lib'),'-m','i386:x86-64']);
const output=path.join(root,'local-runtime','obs-audio','catchup-audio.dll');fs.mkdirSync(path.dirname(output),{recursive:true});
await run(zig,['cc','-shared','-target','x86_64-windows-gnu','-std=c11','-O2','-msse2','-I',path.join(sdk,'libobs'),'-I',dir,'native/obs-audio/catchup-audio.c',path.join(dir,'obs.lib'),'-lws2_32','-Wl,--export-all-symbols','-o',output]);
fs.copyFileSync(path.join(sdk,'COPYING'),path.join(root,'native','obs-audio','LICENSE'));
const notices=path.join(root,'native','obs-audio','notices');fs.mkdirSync(notices,{recursive:true});
fs.copyFileSync(path.join(path.dirname(zig),'LICENSE'),path.join(notices,'ZIG-LICENSE'));
fs.copyFileSync(path.join(path.dirname(zig),'lib','libc','mingw','COPYING'),path.join(notices,'MINGW-COPYING'));
console.log(JSON.stringify({output,obsSDK:'33.0.0',compiler:'Zig 0.13.0',sha256:createHash('sha256').update(fs.readFileSync(output)).digest('hex')}));
