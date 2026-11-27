// Game-independent OCR evidence selection, never free-form game-event narration.
export function generalCandidates(frames,ocrFrames){
 const candidates=[];
 const control=/^(?:caps|tab|shift|ctrl|alt|esc|space|enter|mouse|f\d{1,2}|lb|rb|lt|rt|打開|打开|關閉|关闭|取消|確定|确定|返回|選擇|选择)$/iu;
 for(let i=0;i<frames.length;i++){
  // Board cells can be fused into a confident digit string. Without a label,
  // do not present numbers/timers/fractions as useful game progress.
  const lines=(ocrFrames[i]?.lines||[]).filter(l=>typeof l.text==='string'&&(l.text.trim().length>=3||/^[\p{Script=Han}]{2}$/u.test(l.text))&&l.text.length<=90&&/[\p{L}]/u.test(l.text)&&!control.test(l.text.trim())&&l.confidence>=.97&&Array.isArray(l.box)&&l.box.length===4&&l.box.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=1)));
  const unique=[];for(const l of lines.sort((a,b)=>b.confidence-a.confidence))if(!unique.some(p=>p.text===l.text))unique.push(l);
  for(const line of unique.slice(0,8))candidates.push({id:'g'+(candidates.length+1),alias:'f'+(i+1),frameId:frames[i].id,line});
 }
 return candidates;
}
export function selectedGeneralOCR(frames,ocrFrames,candidates,selected){
 if(!Array.isArray(selected)||selected.length>6||selected.some(id=>!candidates.some(c=>c.id===id)))throw Error('General visual text must cite existing OCR evidence');
 const ids=new Set(selected);
 return frames.map((f,i)=>({...ocrFrames[i],selectedLines:candidates.filter(c=>c.frameId===f.id&&ids.has(c.id)).slice(0,2).map(c=>c.line)}));
}
