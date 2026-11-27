// Layout-specific, conservative OCR readings. No game facts come from model prose.
export const SCENES={map:'地圖',menu:'選單／紀錄',battle:'戰鬥',exploration:'探索',preparation:'準備',unknown:'無法確認'};
export const SCENE_SCHEMA={type:'object',additionalProperties:false,required:['scene'],properties:{scene:{type:'string',enum:Object.keys(SCENES)}}};
function bounds(l){
 if(!Array.isArray(l.box)||l.box.length!==4||l.box.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>1)))return null;
 const x=Math.min(...l.box.map(p=>p[0])),y=Math.min(...l.box.map(p=>p[1]));
 return {...l,x,y,h:Math.max(...l.box.map(p=>p[1]))-y};
}
export function hudFacts(ocr,profile){
 const lines=(ocr?.lines||[]).filter(l=>typeof l.text==='string'&&l.confidence>=.9).map(bounds).filter(Boolean),facts=[];
 function add(key,label,candidates,read){
  const values=candidates.map(l=>({line:l,value:read(l.text)})).filter(v=>v.value!==null&&v.value!==undefined);
  if(!values.length||new Set(values.map(v=>String(v.value))).size!==1)return;
  facts.push({key,label,value:values[0].value,frameId:values[0].line.frameId,lineIds:values.map(v=>v.line.id)});
 }
 if(profile==='tft'){
  add('round','回合',lines.filter(l=>l.region==='round'&&l.y<.08),t=>t.match(/(?:^|[^0-9])([1-9]-[1-7])(?:$|[^0-9])/)?.[1]);
  add('level','目前檢視玩家等級',lines.filter(l=>l.region==='player'&&l.y>.79&&l.y<.87),t=>t.match(/^Lv[l.]?\.?\s*([1-9]|10)$/i)?.[1]);
  add('gold','目前檢視玩家金幣',lines.filter(l=>l.region==='currency'),t=>/^\d{1,3}$/.test(t)&&+t<=100?String(+t):null);
  const hp=lines.filter(l=>l.region==='scoreboard'&&l.x>.925&&l.x<.95&&l.h>.014&&/^\d{1,3}$/.test(l.text)&&+l.text<=100);
  add('health','高亮玩家血量',hp,t=>String(+t));
 }else if(profile==='arceus'){
  add('ownLevel','我方等級',lines.filter(l=>l.region==='player'&&l.x<.23&&l.y>.82),t=>t.match(/^Lv\.\s*(\d{1,3})$/i)?.[1]);
  add('ownHealth','我方 HP',lines.filter(l=>l.region==='player'&&l.x<.23&&l.y>.88),t=>/^\d{1,4}\/\d{1,4}$/.test(t)&&+t.split('/')[0]<=+t.split('/')[1]?t:null);
  if(facts.some(f=>f.key==='ownLevel')&&facts.some(f=>f.key==='ownHealth'))
   add('opponentLevel','對手等級',lines.filter(l=>(l.region==='opponent'||l.region==='interface')&&l.x>.36&&l.y>.12&&l.y<.7),t=>t.match(/^Lv\.\s*(\d{1,3})$/i)?.[1]);
  // Numeric ranks, dates and species counts are deliberately not treated as battle levels.
 }else if(profile==='monster'){
  add('timer','左上計時讀值',lines.filter(l=>l.region==='timer'),t=>/^\d{1,2}:[0-5]\d$/.test(t)?t:null);
 }
 return facts;
}
export function visualSnapshot({scene,ocr,profile,frame,previousFacts=[],withdrawnFacts=[],reviewedNote=''}){
 if(!Object.hasOwn(SCENES,scene))throw Error('Invalid local scene classification');
 const facts=hudFacts(ocr,profile),visible=facts.filter(f=>!withdrawnFacts.some(p=>p.key===f.key&&p.value===f.value));
 const detail=visible.map(f=>`${f.label} ${f.value}`).join('；');
 let sceneText=`模型估計畫面類型：${SCENES[scene]}。`;
 if(profile==='tft'&&facts.some(f=>f.key==='round'))sceneText='戰棋介面（準備／交戰階段未確認）。';
 if(profile==='arceus'&&facts.some(f=>f.key==='ownHealth')&&facts.some(f=>f.key==='opponentLevel'))sceneText='可見我方與對手的對戰 HUD（不推定操作或結果）。';
 const suppressed=visible.length<facts.length?'先前相同讀值已經人工修正或隱藏，暫不重複發布。'+(reviewedNote?'先前人工修正：'+reviewedNote.slice(0,200):''):'';
 const state=sceneText+(detail?detail+'。':'未取得可確認的 HUD 數值。')+suppressed;
 const changed=visible.filter(f=>!previousFacts.some(p=>p.key===f.key&&p.value===f.value));
 const summary=changed.map(f=>`${f.label} ${f.value}`).join('；');
 return {state,events:summary?[{summary:`畫面讀值：${summary}。`,uncertainty:'HUD 配置需符合所選範本；OCR 仍可能誤讀。這些讀值不代表已確認截圖間的動作或勝敗。',evidenceFrameIds:[frame.id]}]:[],facts,eventFacts:changed};
}
