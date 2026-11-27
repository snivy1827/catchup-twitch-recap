// Optional private/release artifact: binary plus complete corresponding source.
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=process.cwd(),version=JSON.parse(fs.readFileSync('package.json')).version;
const dir=path.resolve('local-runtime','obs-audio-package',version,'catchup-audio');
fs.mkdirSync(path.join(dir,'data'),{recursive:true});fs.mkdirSync(path.join(dir,'source'),{recursive:true});
fs.copyFileSync('local-runtime/obs-audio/catchup-audio.dll',path.join(dir,'catchup-audio.dll'));
for(const file of ['catchup-audio.c','LICENSE','README.md'])fs.copyFileSync('native/obs-audio/'+file,path.join(dir,'source',file));
fs.copyFileSync('native/obs-audio/LICENSE',path.join(dir,'LICENSE'));
fs.cpSync('native/obs-audio/notices',path.join(dir,'notices'),{recursive:true});
fs.copyFileSync('scripts/build-obs-audio.mjs',path.join(dir,'source','build-obs-audio.mjs'));
fs.writeFileSync(path.join(dir,'INSTALL.txt'),'Windows x64 / OBS 33 only.\r\nClose OBS while not streaming or recording. Copy this catchup-audio folder into C:\\ProgramData\\obs-studio\\plugins\\. Restart OBS.\r\nIn CatchUp, list OBS sources, enable speech and explicitly choose the audio source. Muting a source DOES NOT stop pre-mute capture; pause CatchUp to stop it.\r\nThe corresponding filter source, GPL license and pinned reproducible build script are in source/. The full CatchUp source archive provides the repository layout referenced by the build script.\r\n');
fs.mkdirSync('dist',{recursive:true});const archive=path.resolve('dist',`catchup-obs-audio-v${version}-windows-x64.zip`);
// PowerShell arguments are passed as literal process arguments; no shell text interpolation.
await new Promise((resolve,reject)=>execFile('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(root,'scripts','compress-folder.ps1'),'-InputDirectory',dir,'-OutputZip',archive],{windowsHide:true,timeout:60000},e=>e?reject(e):resolve()));
console.log(JSON.stringify({archive,sha256:createHash('sha256').update(fs.readFileSync(archive)).digest('hex')}));
