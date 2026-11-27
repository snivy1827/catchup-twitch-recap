// Installs only this optional open-source filter. Does not change OBS settings.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
if(process.platform!=='win32'||process.arch!=='x64')throw Error('The optional OBS filter currently supports Windows x64 / OBS 33 only');
const root=process.cwd(),dll=path.join(root,'local-runtime','obs-audio','catchup-audio.dll');
if(!fs.existsSync(dll))throw Error('Build the filter first: node scripts/build-obs-audio.mjs');
const base=path.resolve(process.env.ProgramData||'C:/ProgramData','obs-studio','plugins','catchup-audio');
const target=path.join(base,'catchup-audio.dll');
fs.mkdirSync(path.join(base,'data'),{recursive:true});
if(fs.existsSync(target)&&!fs.readFileSync(target).equals(fs.readFileSync(dll)))fs.copyFileSync(target,target+'.previous');
if(!fs.existsSync(target)||!fs.readFileSync(target).equals(fs.readFileSync(dll)))fs.copyFileSync(dll,target);
fs.copyFileSync(path.join(root,'native','obs-audio','LICENSE'),path.join(base,'LICENSE'));
console.log(JSON.stringify({installed:target,sha256:createHash('sha256').update(fs.readFileSync(target)).digest('hex'),restartOBSRequired:true}));
