import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.join(root,'local-runtime');fs.mkdirSync(target,{recursive:true});
const lock=JSON.parse(fs.readFileSync(path.join(root,'scripts/local-models.json')));
const useCuda=process.argv.includes('--cuda')||(!process.argv.includes('--vulkan')&&process.platform==='win32'&&spawnSync('nvidia-smi',['--query-gpu=name','--format=csv,noheader'],{windowsHide:true,stdio:'ignore'}).status===0);
const selected=lock.assets.filter(a=>!a.optional||(a.optional==='cuda'&&useCuda));
async function digest(file){const hash=createHash('sha256');for await(const chunk of fs.createReadStream(file))hash.update(chunk);return hash.digest('hex');}
for(const asset of selected){
 const file=path.join(target,asset.name+(asset.archive?'.zip':''));
 if(!fs.existsSync(file)||await digest(file)!==asset.sha256){
  console.log(`Downloading ${asset.name} (${Math.round(asset.size/1e6)} MB)…`);
  const r=await fetch(asset.url,{headers:{'User-Agent':'CatchUp-open-source-local-setup'},signal:AbortSignal.timeout(1_800_000)});
  if(!r.ok)throw Error(`Download HTTP ${r.status}: ${asset.name}`);
  const hash=createHash('sha256');let bytes=0,last=0;
  const meter=new Transform({transform(chunk,encoding,done){bytes+=chunk.length;hash.update(chunk);if(Date.now()-last>15000){last=Date.now();console.log(`${asset.name}: ${Math.round(bytes/1e6)}/${Math.round(asset.size/1e6)} MB`);}done(null,chunk);}});
  await pipeline(Readable.fromWeb(r.body),meter,fs.createWriteStream(file+'.partial'));
  if(bytes!==asset.size||hash.digest('hex')!==asset.sha256)throw Error(`Checksum mismatch: ${asset.name}`);
  fs.renameSync(file+'.partial',file);
 }
 if(asset.archive&&!fs.existsSync(path.join(target,asset.name))){
  if(process.platform!=='win32')throw Error('This installer supplies Windows binaries. On Linux/macOS install llama.cpp and whisper.cpp, then configure their executable paths.');
  await new Promise((resolve,reject)=>{const p=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command','Expand-Archive -LiteralPath $env:CATCHUP_ZIP -DestinationPath $env:CATCHUP_UNZIP -Force'],{windowsHide:true,env:{...process.env,CATCHUP_ZIP:file,CATCHUP_UNZIP:path.join(target,asset.name)},stdio:'inherit'});p.on('error',reject);p.on('exit',c=>c===0?resolve():reject(Error('Archive extraction failed')));});
 }
 console.log(`Verified ${asset.name}`);
}
// License text accompanies the downloaded tools/models, outside the source-only release.
for(const [name,url] of [
 ['llama-LICENSE','https://api.github.com/repos/ggml-org/llama.cpp/contents/LICENSE?ref=b12810'],
 ['whisper-LICENSE','https://api.github.com/repos/ggml-org/whisper.cpp/contents/LICENSE?ref=b5907'],
 ['silero-LICENSE','https://raw.githubusercontent.com/snakers4/silero-vad/master/LICENSE'],
 ['Qwen-LICENSE','https://api.github.com/repos/QwenLM/Qwen3-VL/contents/LICENSE']
]){const r=await fetch(url,{headers:{'User-Agent':'CatchUp-local-setup'}});if(!r.ok)throw Error(`License download failed: ${name}`);const text=url.includes('api.github.com')?Buffer.from((await r.json()).content,'base64').toString('utf8'):await r.text();fs.writeFileSync(path.join(target,name),text);}
fs.writeFileSync(path.join(target,'installed.json'),JSON.stringify({installedAt:new Date().toISOString(),assets:selected},null,2));
console.log('Local models ready. Run: node scripts/start-local.mjs');
