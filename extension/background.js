const base='http://127.0.0.1:3030';
let stopping;
async function stopCapture(message='已停止擷取；現有回顧保留。'){
 if(stopping)return stopping;
 stopping=(async()=>{let result={ok:true};try{if(await chrome.offscreen.hasDocument()){try{result=await chrome.runtime.sendMessage({target:'processor',type:'stop'});}finally{await chrome.offscreen.closeDocument();}}return result;}finally{await chrome.storage.session.remove('captureTabId');await chrome.storage.session.set({progress:{message,at:Date.now()}});}})().finally(()=>{stopping=null;});return stopping;
}
async function tabLeft(tabId){const s=await chrome.storage.session.get('captureTabId');if(s.captureTabId===tabId)await stopCapture('已離開或重新載入來源頁面，擷取已停止；回到 Twitch 後請重新開始。');}
chrome.tabs.onUpdated.addListener((id,change)=>{if(change.status==='loading'||change.url)return tabLeft(id);});
chrome.tabs.onRemoved.addListener(id=>tabLeft(id));
chrome.tabs.onReplaced.addListener((_added,removed)=>tabLeft(removed));
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(message.target==='processor')return;
 (async()=>{
  if(message.type==='progress'){await chrome.storage.session.set({progress:message.progress});return {ok:true};}
  if(message.type==='status')return {...await chrome.storage.session.get(['progress','token']),token:undefined};
  if(message.type==='pair'){
   if(!/^[0-9a-f]{64}$/.test(message.token))throw Error('請從本機控制頁複製完整連線碼');
   const r=await fetch(base+'/api/extension/status',{headers:{Authorization:'Bearer '+message.token}});
   const d=await r.json();if(!r.ok)throw Error(d.error);
   await chrome.storage.session.set({token:message.token,progress:{message:'已配對。可回到 Twitch 頻道開始記錄。',at:Date.now()}});return {ok:true};
  }
  if(message.type==='capture-ended'){await chrome.storage.session.remove('captureTabId');return {ok:true};}
  if(message.type==='start'||message.type==='preview'){
   if(stopping)await stopping;
   if((await chrome.storage.session.get('captureTabId')).captureTabId!==undefined)throw Error('已有擷取中的分頁，請先停止');
   const {token}=await chrome.storage.session.get('token');if(!token)throw Error('請先配對本機程式');
   // Resolve the tab chosen in the popup, even if a settings tab changes focus.
   const tab=Number.isInteger(message.sourceTabId)?await chrome.tabs.get(message.sourceTabId):(await chrome.tabs.query({active:true,lastFocusedWindow:true}))[0];
   const popupSource=sender.url===chrome.runtime.getURL('popup.html')&&sender.id===chrome.runtime.id&&tab?.id===message.sourceTabId?message.sourceURL:undefined;
   const url=new URL(tab?.url||popupSource||'about:blank');
   if(url.protocol!=='https:'||url.hostname!=='www.twitch.tv'||!/^\/[a-zA-Z0-9_]{1,25}\/?$/.test(url.pathname))throw Error('請在想觀看的 Twitch 頻道頁開啟外掛');
   await chrome.storage.session.set({captureTabId:tab.id});
   try{
   if(!await chrome.offscreen.hasDocument())await chrome.offscreen.createDocument({url:'offscreen.html',reasons:['USER_MEDIA'],justification:'使用者啟用後擷取目前 Twitch 分頁，送往本機開源模型，保持播放音訊並整理私人回顧。'});
   const streamId=await chrome.tabCapture.getMediaStreamId({targetTabId:tab.id});
   const result=await chrome.runtime.sendMessage({target:'processor',type:message.type,streamId,token,base,channelUrl:url.origin+url.pathname,audio:message.type==='start'&&!!message.audio});
   if(!result?.ok)throw Error(result?.error||'擷取未能啟動');
   if(message.type==='preview'){
    if((await chrome.storage.session.get('captureTabId')).captureTabId!==tab.id)throw Error('來源頁面已變更，請重新預覽');
    const r=await fetch(base+'/api/extension/preview',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({channelUrl:url.origin+url.pathname,sessionId:'preview',frames:[result.frame],endSec:0})});const d=await r.json();if(!r.ok)throw Error(d.error);
    await stopCapture('已取得一張預覽；請框選遊戲區域並儲存，再回 Twitch 開始。');await chrome.tabs.create({url:base+'/recording?source=browser'});return {ok:true,preview:true};
   }
   return result;
   }catch(e){await stopCapture('啟用失敗，擷取已停止。');throw e;}
  }
  if(message.type==='stop'){
   return stopCapture();
  }
  throw Error('Unknown extension action');
 })().then(respond,e=>respond({error:e.message}));return true;
});
