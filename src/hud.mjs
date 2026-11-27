// Layout-specific, conservative OCR readings. No game facts come from model prose.
export const SCENES={map:'地圖',menu:'選單／紀錄',battle:'戰鬥',exploration:'探索',preparation:'準備',dialogue:'對話',puzzle:'解謎／棋盤',driving:'駕駛／競速',building:'建造／經營',cutscene:'過場',gameplay:'遊戲操作',loading:'載入',result:'結果介面（結果尚未核對）',unknown:'無法確認'};
export const SCENE_SCHEMA={type:'object',additionalProperties:false,required:['scene'],properties:{scene:{type:'string',enum:Object.keys(SCENES)}}};
function bounds(l){
 if(!Array.isArray(l.box)||l.box.length!==4||l.box.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>1)))return null;
 const x=Math.min(...l.box.map(p=>p[0])),y=Math.min(...l.box.map(p=>p[1]));
 return {...l,x,y,h:Math.max(...l.box.map(p=>p[1]))-y};
}
export function hudFacts(ocr,profile){
 const readings=(ocr?.lines||[]).filter(l=>typeof l.text==='string'&&l.confidence>=.75).map(bounds).filter(Boolean),lines=readings.filter(l=>l.confidence>=.9),facts=[];
 const normalize=t=>t.replace(/\s+/g,'').replaceAll('讨','討').replaceAll('猎','獵').replaceAll('获','獲').replaceAll('龙','龍');
 function consensus(region,{leadingOmission=false}={}){
  const candidates=readings.filter(l=>l.region===region&&l.confidence>=.8);
  return candidates.flatMap(l=>{
   const text=normalize(l.text),support=candidates.find(p=>p!==l&&(p.variant||'original')!==(l.variant||'original')&&Math.abs(p.x-l.x)<.025&&Math.abs(p.y-l.y)<.015&&(normalize(p.text)===text||(leadingOmission&&text.length>=5&&normalize(p.text)===text.slice(1))));
   return support?[{...l,text,contextLineIds:[l.id,support.id],verification:'Two preprocessing views corroborate the same text; original confidence scores retained',sourceConfidences:[l.confidence,support.confidence]}]:[];
  });
 }
 function add(key,label,candidates,read){
  const values=candidates.map(l=>({line:l,value:read(l.text)})).filter(v=>v.value!==null&&v.value!==undefined);
  if(!values.length||new Set(values.map(v=>String(v.value))).size!==1)return;
  facts.push({key,label,value:values[0].value,frameId:values[0].line.frameId,lineIds:[...new Set(values.flatMap(v=>v.line.contextLineIds||[v.line.id]))],verification:values[0].line.verification||'High-confidence OCR with position and format checks',sourceConfidences:values[0].line.sourceConfidences||values.map(v=>v.line.confidence)});
 }
 if(profile==='general'){
  const chosen=(ocr?.selectedLines||[]).filter(l=>lines.some(p=>p.id===l.id&&p.text===l.text)&&l.confidence>=.94);
  for(const l of chosen.slice(0,2))add('screenText:'+l.text,'畫面文字',[l],t=>t);
 }else if(profile==='tft'){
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
  const recordTitle=lines.filter(l=>['heading','interface'].includes(l.region)&&/^[紀记][錄录]$/.test(l.text)&&l.x<.2&&l.y<.08);
  const recordFields=lines.some(l=>l.region==='opponent'&&/現在地點|现在地点/.test(l.text));
  const escape=lines.filter(l=>l.region==='dialogue'&&/真的要逃走(?:[嗎吗][?？]?|[?？])/.test(l.text));
  add('interface','畫面選單',[...(recordFields?recordTitle:[]),...escape],t=>/真的要逃走/.test(t)?'逃走確認（尚未確認執行）':'紀錄選單');
  if(lines.some(l=>l.region==='opponent'&&/任務列表|任务列表/.test(l.text)))
   add('mapLabel','地圖標籤',consensus('map-title').filter(l=>l.x<.2&&l.y>.04&&l.y<.12),t=>/^[\p{Script=Han}]{2,10}$/u.test(t)?t:null);
 }else if(profile==='monster'){
  add('timer','左上計時讀值',lines.filter(l=>l.region==='timer'),t=>/^\d{1,2}:[0-5]\d$/.test(t)?t:null);
  add('objective','任務目標欄',[...lines.filter(l=>l.region==='objective'),...consensus('objective',{leadingOmission:true})],t=>/^(?:討伐|讨伐|狩獵|狩猎|捕獲|捕获)[\p{Script=Han}]{2,12}$/u.test(t)?normalize(t):null);
  const anchors=readings.filter(l=>l.region==='remaining'&&l.confidence>=.8&&/^(?:剩餘時間|剩余时间|剩余時間)$/.test(l.text));
  const anchored=lines.filter(l=>l.region==='remaining'&&/^\d{1,2}:[0-5]\d$/.test(l.text)).flatMap(l=>{const a=anchors.find(a=>l.x>a.x&&Math.abs(l.y-a.y)<.015);return a?[{...l,text:a.text+' '+l.text,contextLineIds:[a.id,l.id],verification:'Exact remaining-time label plus a high-confidence number on the same HUD row',sourceConfidences:[a.confidence,l.confidence]}]:[];});
  add('remaining','右側剩餘時間',[...lines.filter(l=>l.region==='remaining'),...anchored],t=>t.match(/(?:剩餘時間|剩余时间|剩余時間)[:：]?\s*(\d{1,2}:[0-5]\d)/u)?.[1]);
 }
 return facts;
}
export function visualSnapshot({scene,ocr,profile,frame,previousFacts=[],withdrawnFacts=[],reviewedNote=''}){
 if(!Object.hasOwn(SCENES,scene))throw Error('Invalid local scene classification');
 const facts=hudFacts(ocr,profile),visible=facts.filter(f=>!withdrawnFacts.some(p=>p.key===f.key&&p.value===f.value));
 const detail=visible.filter(f=>f.key!=='interface').map(f=>`${f.label} ${f.value}`).join('；');
 let sceneText=`模型估計畫面類型：${SCENES[scene]}。`;
 if(profile==='tft'&&visible.length)sceneText='戰棋介面（準備／交戰階段未確認）。';
 if(profile==='monster'&&visible.length)sceneText='魔物獵人 HUD 讀值（尚未確認交戰或任務結果）。';
 if(profile==='arceus'&&visible.some(f=>f.key==='ownHealth')&&visible.some(f=>f.key==='opponentLevel'))sceneText='可見我方與對手的對戰 HUD（不推定操作或結果）。';
 if(profile==='arceus'&&visible.some(f=>f.key==='mapLabel'))sceneText='可見地圖介面。';
 if(visible.some(f=>f.key==='interface'&&f.value==='紀錄選單'))sceneText='可見紀錄選單。';
 if(visible.some(f=>f.key==='interface'&&f.value.startsWith('逃走確認')))sceneText='可見逃走確認選單（尚未證實已執行）。';
 const suppressed=visible.length<facts.length?'先前相同讀值已經人工修正或隱藏，暫不重複發布。'+(reviewedNote?'先前人工修正：'+reviewedNote.slice(0,200):''):'';
 const state=sceneText+(detail?detail+'。':visible.some(f=>f.key==='interface')?'':'未取得可確認的 HUD 數值。')+suppressed;
 const changed=visible.filter(f=>!previousFacts.some(p=>p.key===f.key&&p.value===f.value));
 const summary=changed.map(f=>`${f.label} ${f.value}`).join('；');
 return {state,events:summary?[{summary:`畫面讀值：${summary}。`,uncertainty:profile==='general'?'從實際 OCR 原文選取，未確認文字用途、動作或勝敗；OCR 仍可能誤讀，請核對遊戲區域截圖。':'HUD 配置需符合所選範本；OCR 仍可能誤讀。這些讀值不代表已確認截圖間的動作或勝敗。',evidenceFrameIds:[frame.id]}]:[],facts,eventFacts:changed};
}
export function visualBatch({scene,frames,ocrFrames,profile,previousFacts=[],withdrawnFacts=[],reviewedNote=''}){
 if(frames.length!==ocrFrames.length)throw Error('OCR batch result count mismatch');
 let previous=previousFacts,last;const events=[],eventFacts=[];
 for(let i=0;i<frames.length;i++){
  last=visualSnapshot({scene,frame:frames[i],ocr:ocrFrames[i],profile,previousFacts:previous,withdrawnFacts,reviewedNote});
  events.push(...last.events);eventFacts.push(...last.eventFacts);previous=last.facts;
 }
 return {state:last.state,events,facts:last.facts,eventFacts};
}
