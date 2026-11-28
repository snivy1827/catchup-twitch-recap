const $=id=>document.getElementById(id),canvas=$('layout-canvas'),ctx=canvas.getContext('2d');
let previewSource='media';
let layout={crop:{x:0,y:0,w:1,h:1},masks:[]},background=null,dragStart=null,draft=null,media=null,dirty=false;
async function api(url,body){const r=await fetch(url,body!==undefined?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d;}
function note(t){$('recording-notice').textContent=t;}
function button(id,fn){$(id).onclick=async()=>{const b=$(id);b.disabled=true;try{note('');await fn();}catch(e){note(e.message);}finally{b.disabled=false;}};}
function render(){
 ctx.fillStyle='#16242a';ctx.fillRect(0,0,canvas.width,canvas.height);if(background)ctx.drawImage(background,0,0,canvas.width,canvas.height);
 for(const [r,mask] of [[layout.crop,false],...layout.masks.map(r=>[r,true]),...(draft?[[draft,$('draw-mode').value==='mask']]:[])]){
   if(mask){ctx.fillStyle='rgba(0,0,0,.85)';ctx.fillRect(r.x*canvas.width,r.y*canvas.height,r.w*canvas.width,r.h*canvas.height);}
   ctx.strokeStyle=mask?'#ffb36b':'#74e1a5';ctx.lineWidth=3;ctx.strokeRect(r.x*canvas.width,r.y*canvas.height,r.w*canvas.width,r.h*canvas.height);
 }
 $('layout-info').textContent=`遊戲範圍：${Math.round(layout.crop.w*100)}% × ${Math.round(layout.crop.h*100)}%；排除 ${layout.masks.length} 區。${dirty?'尚未儲存。':'已載入設定。'}`;
}
function point(ev){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(ev.clientY-r.top)/r.height))};}
canvas.onpointerdown=ev=>{if(!background)return;dragStart=point(ev);canvas.setPointerCapture(ev.pointerId);};
canvas.onpointermove=ev=>{if(!dragStart)return;const p=point(ev);draft={x:Math.min(dragStart.x,p.x),y:Math.min(dragStart.y,p.y),w:Math.abs(p.x-dragStart.x),h:Math.abs(p.y-dragStart.y)};render();};
canvas.onpointerup=ev=>{if(!dragStart)return;const p=point(ev),r={x:Math.min(dragStart.x,p.x),y:Math.min(dragStart.y,p.y),w:Math.abs(p.x-dragStart.x),h:Math.abs(p.y-dragStart.y)};dragStart=draft=null;
 if(r.w>=.02&&r.h>=.02){if($('draw-mode').value==='crop')layout.crop=r;else if(layout.masks.length<6)layout.masks.push(r);else note('最多六個排除區域');dirty=true;}render();};
canvas.onpointercancel=()=>{dragStart=draft=null;render();};
async function showInput(frame){background=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Preview could not be displayed'));img.src=frame.image;});canvas.width=background.naturalWidth;canvas.height=background.naturalHeight;render();}
async function saveLayout(){await api('/api/layout',layout);dirty=false;render();}
function showMedia(m){media=m;if(!m)return;$('media-info').textContent=`影片 ${m.width} × ${m.height}，${m.duration.toFixed(1)} 秒；${m.audioTracks.length} 個音軌。`;$('end-sec').value=Math.min(m.duration,1800);$('preview-at').max=Math.max(0,m.duration-.2);$('audio-track').replaceChildren();for(const t of m.audioTracks){const o=document.createElement('option');o.value=t.index;o.textContent=`音軌 ${t.index} · ${t.channels} 聲道（內容需自行確認）`;$('audio-track').append(o);}$('speech').disabled=!m.audioTracks.length;if(!m.audioTracks.length)$('speech').checked=false;}
button('upload',async()=>{previewSource='media';const file=$('file').files[0];if(!file)throw Error('請先選取影片');if(file.size>1073741824)throw Error('影片需小於 1 GiB');$('media-info').textContent='正在本機載入與檢查影片…';const r=await fetch('/api/media/upload',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file}),m=await r.json();if(!r.ok)throw Error(m.error);showMedia(m);$('preview-at').value=0;await showInput(await api('/api/media/preview?at=0'));});
button('preview-input',async()=>{previewSource='media';await showInput(await api('/api/media/preview?at='+encodeURIComponent($('preview-at').value)));});
button('preview-obs',async()=>{previewSource='obs';await showInput(await api('/api/obs-preview',{}));});
async function loadBrowserPreview(){previewSource='browser';await showInput(await api('/api/browser-preview'));note('請框選遊戲、加上遮罩並儲存；再回 Twitch 分頁開始記錄。此設定也用於其他來源，切換來源時請重新檢查。');}
button('preview-browser',loadBrowserPreview);
button('undo-mask',async()=>{layout.masks.pop();dirty=true;render();});
button('reset-layout',async()=>{layout={crop:{x:0,y:0,w:1,h:1},masks:[]};dirty=true;render();});
button('save-layout',saveLayout);
button('preview-processed',async()=>{if(dirty)throw Error('請先儲存區域設定');if(previewSource==='media'&&!media)throw Error('請先載入影片');const f=previewSource==='browser'?await api('/api/browser-preview?processed=1'):previewSource==='obs'?await api('/api/obs-preview',{processed:true}):await api('/api/media/preview?processed=1&at='+encodeURIComponent($('preview-at').value));$('processed').src=f.image;$('processed').hidden=false;});
button('analyze-recording',async()=>{if(!media)throw Error('請先載入影片');if(dirty)throw Error('請先儲存並確認遊戲區域');if(!$('consent').checked)throw Error('請先確認素材分析用途');await api('/api/media/start',{mediaId:media.id,start:Number($('start-sec').value),end:Number($('end-sec').value),audio:$('speech').checked,track:Number($('audio-track').value)});await refresh();});
button('pause-recording',async()=>api('/api/action',{action:'pause'}));
button('load-transcripts',async()=>{const r=await api('/api/media/transcripts'),list=$('transcripts');list.replaceChildren();for(const a of r.audioEvidence){const p=document.createElement('p');p.textContent=`${a.startSec.toFixed(1)}–${a.endSec.toFixed(1)}s · 說話者未確認：${a.text}`;list.append(p);}if(!r.audioEvidence.length)list.textContent='本場次沒有被摘要引用的逐字稿。';});
async function refresh(){try{const [m,s]=await Promise.all([api('/api/media/status'),api('/api/status')]);if(!media&&m.media)showMedia(m.media);$('job-status').textContent=`處理狀態：${m.job.status}${m.job.endSec!==undefined?' · 至 '+m.job.endSec.toFixed(1)+' 秒':''}${m.job.error?' · '+m.job.error:''}`;$('recording-cost').textContent=s.provider==='local'?`本機模型 · 無 API 費用；${s.calls} 次模型請求（含 ${s.audioCalls} 次語音轉錄），仍使用電腦資源。`:`本場次估算 US$${s.spent.toFixed(5)} / ${s.budget.toFixed(2)}；${s.calls} 次 API 請求（含 ${s.audioCalls} 次轉錄）。不是帳單對帳。`;}catch(e){note(e.message);}}
api('/api/layout').then(async l=>{layout=l;render();if(new URLSearchParams(location.search).get('source')==='browser'){$('browser-intro').hidden=false;$('recording-upload').hidden=true;$('recording-analysis').hidden=true;await loadBrowserPreview();}}).catch(e=>note(e.message));refresh();setInterval(refresh,2000);
