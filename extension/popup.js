const $=id=>document.getElementById(id);
let state={paired:false,phase:'idle',capturing:false},pending=null;
const clock=seconds=>`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
function render(){
 const active=state.capturing,busy=!!pending||['starting','preview'].includes(state.phase);
 document.body.classList.toggle('recording',active);
 $('capture-state').textContent=pending==='stop'?'正在停止…':active?'● 正在記錄':busy?(pending==='stop'?'正在停止…':pending==='pair'?'正在配對…':'正在啟用…'):state.paired?'已配對 · 尚未記錄':'尚未配對';
 $('capture-state').dataset.phase=active?'recording':busy?'starting':'idle';
 $('capture-time').textContent=active&&state.startedAt?`本次開始 ${new Date(state.startedAt).toLocaleTimeString('zh-TW',{hour12:false})} · 已記錄 ${clock(Math.max(0,(Date.now()-state.startedAt)/1000))}`:'開始後才會建立本次回顧，不會混入舊場次。';
 $('capture-channel').textContent=state.channel?`${state.channel}${active?(state.audio?' · 畫面＋語音':' · 僅畫面'):''}`:'';
 $('start').textContent=active?'● 記錄中':pending==='start'?'正在啟動…':'3. 開始記錄這個頻道';
 $('start').disabled=active||busy||!state.paired;$('start').setAttribute('aria-pressed',String(active));
 $('stop').disabled=!active||!!pending;$('preview').disabled=active||busy||!state.paired;$('pair').disabled=active||busy;$('audio').disabled=active||busy;
}
async function send(type,data={}){if(type==='start'||type==='preview'){const [tab]=await chrome.tabs.query({active:true,currentWindow:true});data={...data,sourceTabId:tab?.id,sourceURL:tab?.url};}const r=await chrome.runtime.sendMessage({type,...data});if(r?.error)throw Error(r.error);if(!r)throw Error('外掛沒有回應，請重新開啟選單。');return r;}
async function refresh(){try{const r=await send('status');if(!('capturing' in r)){const old=await chrome.storage.session.get(['captureTabId','token']);r.paired=!!old.token;r.capturing=old.captureTabId!==undefined;r.phase=r.capturing?'recording':'idle';}state=r;if(!pending&&r.progress)$('status').textContent=r.progress.message;render();}catch(e){$('error').textContent=e.message;$('error').hidden=false;}}
for(const id of ['pair','preview','start','stop'])$(id).onclick=async()=>{
 if(pending)return;pending=id;$('error').hidden=true;render();
 try{await send(id,id==='pair'?{token:$('token').value.trim()}:id==='start'?{audio:$('audio').checked}:{});if(id==='pair')$('token').value='';await refresh();}
 catch(e){$('error').textContent=e.message;$('error').hidden=false;}
 finally{pending=null;await refresh();}
};
$('control').onclick=()=>chrome.tabs.create({url:'http://localhost:3030/local'});
$('recap').onclick=()=>chrome.tabs.create({url:'http://localhost:3030/recap'});
render();refresh();setInterval(refresh,1000);
