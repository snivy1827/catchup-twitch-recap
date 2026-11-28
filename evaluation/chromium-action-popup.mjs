// Test harness only: operate the genuine action popup in a disposable Chromium.
// Playwright does not expose this browser-owned popup in context.pages().
export async function actionPopup(cdp,extensionId,tabTargetId){
 const previous=new Set((await cdp.send('Target.getTargets')).targetInfos.filter(t=>t.url===`chrome-extension://${extensionId}/popup.html`).map(t=>t.targetId));
 await cdp.send('Extensions.triggerAction',{id:extensionId,targetId:tabTargetId});
 await new Promise(r=>setTimeout(r,300));
 let target;
 for(let n=0;n<30;n++){const matches=(await cdp.send('Target.getTargets')).targetInfos.filter(t=>t.type==='page'&&t.url===`chrome-extension://${extensionId}/popup.html`);target=matches.find(t=>!previous.has(t.targetId))||matches.at(-1);if(target)break;await new Promise(r=>setTimeout(r,100));}
 if(!target)throw Error('The genuine action popup did not open');
 const {sessionId}=await cdp.send('Target.attachToTarget',{targetId:target.targetId,flatten:false}),pending=new Map();let next=0;
 const receive=e=>{if(e.sessionId!==sessionId)return;const m=JSON.parse(e.message),p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}};
 cdp.on('Target.receivedMessageFromTarget',receive);
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);reject(Error('Action popup command timed out'));},15000);pending.set(id,{resolve,reject,timer});cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id,method,params})}).catch(e=>{clearTimeout(timer);pending.delete(id);reject(e);});});
 const api={send,async evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error('Action popup script failed');return r.result?.value;},async close(){cdp.off('Target.receivedMessageFromTarget',receive);for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('Popup closed'));}pending.clear();try{await cdp.send('Target.detachFromTarget',{sessionId});}catch{}}};
 for(let n=0;n<100;n++){if(await api.evaluate("document.readyState!=='loading' && typeof document.querySelector('#start')?.onclick==='function'"))return api;await new Promise(r=>setTimeout(r,100));}
 await api.close();throw Error('Action popup did not finish loading');
}
