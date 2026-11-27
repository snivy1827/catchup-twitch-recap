import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const run=(exe,args,options={})=>new Promise((resolve,reject)=>execFile(exe,args,{windowsHide:true,maxBuffer:4_000_000,...options},(e,stdout)=>e?reject(Error('OCR setup failed. Install Python 3.12 x64 with pip, then retry.')):resolve(stdout)));
const candidates=process.env.LOCAL_OCR_PYTHON?[[process.env.LOCAL_OCR_PYTHON,[]]]:process.platform==='win32'?[['py',['-3.12']],['python',[]]]:[['python3.12',[]],['python3',[]]];
let python;
for(const [exe,prefix] of candidates){try{const d=JSON.parse(await run(exe,[...prefix,'-c','import sys,struct,json;print(json.dumps({"version":list(sys.version_info[:2]),"bits":struct.calcsize("P")*8,"python":sys.executable}))']));if(d.version[0]===3&&d.version[1]===12&&d.bits===64){python=d.python;break;}}catch{}}
if(!python)throw Error('Install Python 3.12 x64 with pip, then run npm run setup-ocr. No cloud fallback is used.');
const runtime=path.join(root,'local-runtime');fs.mkdirSync(runtime,{recursive:true});
console.log('Installing local HUD OCR components (no AI API key needed)…');
await run(python,['-m','pip','install','--disable-pip-version-check','--target',path.join(runtime,'ocr-packages'),'--upgrade','-r',path.join(root,'scripts','requirements-ocr.txt')],{timeout:600000});
fs.writeFileSync(path.join(runtime,'ocr-python.json'),JSON.stringify({python}));
console.log('Local HUD OCR is installed. Start CatchUp and select a matching game interface.');
