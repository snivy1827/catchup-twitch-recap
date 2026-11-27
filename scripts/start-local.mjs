import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {localEnvironment} from '../src/local-env.mjs';
import {localSpeechSettings} from '../src/local.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),runtime=path.join(root,'local-runtime');
function find(dir,name){if(!fs.existsSync(dir))return null;for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.name===name)return p;if(f.isDirectory()){const found=find(p,name);if(found)return found;}}return null;}
const backend=process.env.LOCAL_BACKEND||(fs.existsSync(path.join(runtime,'llama-cuda'))?'cuda':'vulkan');
const llama=process.env.LLAMA_SERVER_PATH||find(path.join(runtime,backend==='cuda'?'llama-cuda':'llama'),process.platform==='win32'?'llama-server.exe':'llama-server');
const fileSettings=fs.existsSync(path.join(root,'.env'))?fs.readFileSync(path.join(root,'.env'),'utf8'):'';
const appEnv=localEnvironment(process.env,fileSettings),speech=localSpeechSettings(runtime,appEnv,backend);
const model=process.env.LOCAL_MODEL_PATH||path.join(runtime,'Qwen3VL-4B-Instruct-Q4_K_M.gguf'),mmproj=process.env.LOCAL_MMPROJ_PATH||path.join(runtime,'mmproj-Qwen3VL-4B-Instruct-Q8_0.gguf');
if(!llama||!fs.existsSync(model)||!fs.existsSync(mmproj))throw Error('Install the local models first: node scripts/setup-local.mjs');
fs.mkdirSync(runtime,{recursive:true});const log=fs.openSync(path.join(runtime,'inference.log'),'a');
const localToken=randomBytes(32).toString('hex'),tokenFile=path.join(runtime,'.inference-token');fs.writeFileSync(tokenFile,localToken,{mode:0o600});
const cudaDll=find(path.join(runtime,'cuda-runtime'),'cublas64_12.dll');
const inferenceEnv={...localEnvironment(process.env),PATH:[path.dirname(llama),cudaDll?path.dirname(cudaDll):'',process.env.PATH].filter(Boolean).join(path.delimiter)};
const children=[];let stopping=false,failures=0,restartTimer;
function stop(){if(stopping)return;stopping=true;clearTimeout(restartTimer);for(const p of children)p.kill();}
function launchModel(){
 const p=spawn(llama,['-m',model,'--mmproj',mmproj,'--host','127.0.0.1','--port','8090','--api-key-file',tokenFile,'--no-webui','--cors-origins','http://127.0.0.1:3030','-c','8192','-ngl',process.env.LOCAL_GPU_LAYERS||(speech.gpu?'16':'99'),'--parallel','1','--image-min-tokens','1024','--image-max-tokens','1536',...(process.env.LOCAL_GPU_LAYERS==='0'?['--no-mmproj-offload']:[])],{cwd:root,env:inferenceEnv,windowsHide:true,stdio:['ignore',log,log]});children.push(p);
 p.on('error',e=>console.error('Local model launch failed: '+e.message));
 p.on('exit',code=>{if(stopping)return;console.error(`Local inference stopped (${code}); existing recaps remain available. See local-runtime/inference.log`);if(++failures<=2){console.error('Reloading the local model in 5 seconds. No cloud fallback.');restartTimer=setTimeout(launchModel,5000);}else console.error('Automatic reload limit reached; restart the local launcher after checking the log.');});
 return p;
}
const inference=launchModel();
process.on('SIGINT',()=>{stop();process.exit(0);});process.on('SIGTERM',()=>{stop();process.exit(0);});process.on('exit',stop);
console.log(`Loading the free local model (${backend})…`);
let ready=false;for(let i=0;i<120;i++){if(failures>2)break;try{const r=await fetch('http://127.0.0.1:8090/health',{headers:{Authorization:'Bearer '+localToken},signal:AbortSignal.timeout(1000)});if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,1000));}
if(!ready){stop();throw Error('Local model did not become ready. Check the inference log or try LOCAL_GPU_LAYERS=0 for CPU mode.');}
console.log(`Speech: ${speech.name} (${speech.gpu?'GPU':'CPU'}), language ${speech.language}; ${speech.vadModel?'local speech detection enabled':'speech detection model not installed'}.`);
const app=spawn(process.execPath,['src/server.mjs'],{cwd:root,windowsHide:true,stdio:'inherit',env:{...appEnv,CATCHUP_LOCAL_TOKEN:localToken,PORT:process.env.PORT||'3030',MODE:'offline',CATCHUP_DATA_DIR:process.env.CATCHUP_DATA_DIR||path.join(root,'data','local'),WHISPER_BIN:speech.bin,WHISPER_MODEL:speech.model,LOCAL_SPEECH_GPU:speech.gpu?'1':'0',WHISPER_VAD_MODEL:speech.vadModel,LOCAL_SPEECH_LANGUAGE:speech.language}});children.push(app);
app.on('exit',code=>{stop();process.exitCode=code||0;});app.on('error',e=>{console.error(e.message);stop();process.exitCode=1;});
console.log(`Open http://localhost:${process.env.PORT||'3030'}/local — local inference only; no OpenAI API calls.`);
