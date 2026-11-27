const base='http://127.0.0.1:3030';
chrome.runtime.onMessage.addListener((message,_sender,respond)=>{
 if(message.target==='processor')return;
 (async()=>{
  if(message.type==='progress'){await chrome.storage.session.set({progress:message.progress});return {ok:true};}
  if(message.type==='status')return {...await chrome.storage.session.get(['progress','token']),token:undefined};
  if(message.type==='pair'){
   if(!/^[0-9a-f]{64}$/.test(message.token))throw Error('請從本機控制頁複製完整連線碼');
   const r=await fetch(base+'/api/extension/status',{headers:{Authorization:'Bearer '+message.token}});
   const d=await r.json();if(!r.ok)throw Error(d.error);
   await chrome.storage.session.set({token:message.token});return {ok:true};
  }
  if(message.type==='start'){
   const {token}=await chrome.storage.session.get('token');if(!token)throw Error('請先配對本機程式');
   const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
   const url=new URL(tab?.url||'about:blank');
   if(url.protocol!=='https:'||url.hostname!=='www.twitch.tv'||!/^\/[a-zA-Z0-9_]{1,25}\/?$/.test(url.pathname))throw Error('請在想觀看的 Twitch 頻道頁開啟外掛');
   if(!await chrome.offscreen.hasDocument())await chrome.offscreen.createDocument({url:'offscreen.html',reasons:['USER_MEDIA'],justification:'使用者啟用後擷取目前 Twitch 分頁，送往本機開源模型，保持播放音訊並整理私人回顧。'});
   const streamId=await chrome.tabCapture.getMediaStreamId({targetTabId:tab.id});
   const result=await chrome.runtime.sendMessage({target:'processor',type:'start',streamId,token,base,channelUrl:url.origin+url.pathname,audio:!!message.audio});
   if(!result?.ok)throw Error(result?.error||'擷取未能啟動');return result;
  }
  if(message.type==='stop'){
   if(await chrome.offscreen.hasDocument()){const result=await chrome.runtime.sendMessage({target:'processor',type:'stop'});await chrome.offscreen.closeDocument();return result;}
   return {ok:true};
  }
  throw Error('Unknown extension action');
 })().then(respond,e=>respond({error:e.message}));return true;
});
