if(location.pathname==='/obs-dock')document.body.classList.add('obs-dock');
const $=id=>document.getElementById(id);
async function api(route,data){const r=await fetch(route,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});const d=await r.json();if(!r.ok)throw Error(d.error||'操作失敗');return d;}
let health;
$('dock-url').textContent=location.origin+'/obs-dock';
function button(id,fn){$(id).onclick=async()=>{const b=$(id);b.disabled=true;try{await fn();}catch(e){$('notice').textContent=e.message;}finally{b.disabled=false;}};}
button('copy',async()=>{const d=await api('/api/local/access');if(d.provider!=='local')throw Error('請改用免費本機模式啟動；外掛不會切換到付費 API');await navigator.clipboard.writeText(d.token);$('notice').textContent='已複製連線碼，請貼入外掛的配對欄位。';});
button('obs',async()=>{const d=await api('/api/obs',{});$('sources').replaceChildren();for(const name of d.sources){const o=document.createElement('option');o.value=name;o.textContent=name;$('sources').append(o);}$('notice').textContent='已連接 OBS，請選擇遊戲來源。';});
button('start',async()=>{if(!health?.ready||health.provider!=='local')throw Error('請先啟動本機模型，外掛與 OBS 免費入口不使用付費 API');if(!$('sources').value)throw Error('請先讀取並選擇 OBS 來源');const status=await api('/api/status');if(status.status==='running')throw Error('已有分析場次，請先暫停');await api('/api/source',{source:$('sources').value});await api('/api/action',{action:'new',mode:'live'});await api('/api/action',{action:'start'});$('notice').textContent='OBS 畫面分析已啟用；每分鐘抽取三張圖，第一份結果還需要模型處理時間。';});
button('pause',async()=>{await api('/api/action',{action:'pause'});$('notice').textContent='已暫停；已送出的本機分析仍可能運算至結束，停止後的結果不會加入回顧。';});
async function refresh(){try{const [h,s,r]=await Promise.all([api('/api/local/health'),api('/api/status'),api('/api/recap')]);health=h;$('model-status').textContent=h.provider!=='local'?'目前不是免費本機模式':h.ready?'本機模型已就緒':'本機模型尚未啟動';$('speech-status').textContent=h.speechReady?'本機語音模型已就緒':'語音模型尚未設定；畫面模式可獨立使用';$('session-status').textContent=`${s.status==='running'?'記錄中':'已暫停'} · ${s.calls} 次本機／模型請求`;$('current').textContent=r.state;$('details').textContent=`已整理至 ${Math.floor(r.analyzedUntil/60)} 分 ${Math.floor(r.analyzedUntil%60)} 秒 · ${r.events.length} 筆觀察 · ${r.gaps.length} 個缺口${s.busy?' · 模型處理中':''}`;}catch(e){$('model-status').textContent='本機程式無法連線';$('notice').textContent=e.message;}}
refresh();setInterval(refresh,5000);
