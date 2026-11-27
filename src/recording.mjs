import path from 'node:path';
import {videoFrame,audioClip,validateLayout} from './media.mjs';
import {runTranscription} from './speech.mjs';
import {runAnalysis} from './analysis.mjs';

export function recordingOptions(b,media) {
  const start=Number(b.start??0),end=Number(b.end??media.duration);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>media.duration+.001||end-start<1||end-start>1800)throw Error('Choose a 1 second to 30 minute interval within the video');
  const audio=!!b.audio,track=Number(b.track);
  if(audio&&!media.audioTracks.some(t=>t.index===track))throw Error('Select an available audio track, or turn speech analysis off');
  return {start,end,audio,track,layout:validateLayout(b.layout)};
}
// A completed local recording is processed in bounded chunks. No Twitch URL downloader,
// microphone, loopback capture, stream publishing or speaker recognition is involved.
export async function processRecording(s,media,options,config,{save=()=>{},onStatus=()=>{},onProgress=()=>{},frameReader=videoFrame,audioReader=audioClip,transcriber,analyzer}={}) {
  let processed=options.start;
  for(let start=options.start;start<options.end;start+=60){
    if(s.status!=='running')break;
    const end=Math.min(options.end,start+60),duration=end-start;
    onProgress({status:'extracting',startSec:start,endSec:end});
    const times=[start,start+duration/2,Math.max(start,end-.2)];
    const frames=[];for(const sec of times)frames.push(await frameReader(media.file,sec,options.layout,config.provider==='local'?{width:1920,height:1080}:{}));
    let evidence=[];
    if(options.audio){
      try{
        const clip=await audioReader(media.file,start,end,options.track,path.join(config.dataDir||'.','speech-chunk.wav'));
        if(s.status!=='running')break;
        onProgress({status:'transcribing',startSec:start,endSec:end});
        const speech=await runTranscription(s,clip,config,{transcriber,save});
        evidence=speech.evidence||[];
        if(!speech.ok)throw Error(speech.error);
      }catch(e){s.gaps.push({startSec:start,endSec:end,reason:'Speech unavailable; no speech claims generated'});onStatus(e.message);if(s.status!=='running')break;}
    }
    if(s.status!=='running')break;
    onProgress({status:'summarizing',startSec:start,endSec:end});
    s.elapsed=end;save();
    const result=await runAnalysis(s,frames,{...config,audioEvidence:evidence},{analyzer,save,onStatus});
    if(!result.ok)break;
    processed=end;
    onProgress({status:'processed',startSec:options.start,endSec:processed});
  }
  if(s.status==='running')s.status='paused';save();
  return {processedThrough:processed,completed:processed>=options.end};
}
