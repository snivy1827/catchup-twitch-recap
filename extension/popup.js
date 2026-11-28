const $=id=>document.getElementById(id);
async function send(type,data={}){if(type==='start'||type==='preview'){const [tab]=await chrome.tabs.query({active:true,currentWindow:true});data={...data,sourceTabId:tab?.id,sourceURL:tab?.url};}const r=await chrome.runtime.sendMessage({type,...data});if(r.error)throw Error(r.error);return r;}
for(const id of ['pair','preview','start','stop'])$(id).onclick=async()=>{const b=$(id);b.disabled=true;try{const r=await send(id,id==='pair'?{token:$('token').value.trim()}:id==='start'?{audio:$('audio').checked}:{});$('status').textContent=id==='pair'?'已配對。可回到 Twitch 頻道開始記錄。':id==='stop'?'已停止；現有回顧保留。':id==='preview'?'請在設定頁框選遊戲區域，儲存後回到 Twitch 開始。':'正在記錄；第一份摘要約需一分鐘或更久。';if(id==='pair')$('token').value='';}catch(e){$('status').textContent=e.message;}finally{b.disabled=false;}};
$('control').onclick=()=>chrome.tabs.create({url:'http://localhost:3030/local'});
$('recap').onclick=()=>chrome.tabs.create({url:'http://localhost:3030/recap'});
async function status(){try{const {progress}=await send('status');if(progress)$('status').textContent=progress.message;}catch{}}
status();setInterval(status,2000);
