// One in-flight request, newest three frames and at most sixty seconds of PCM.
export function queueFrame(c,frame){
 c.frames.push(frame);const excess=Math.max(0,c.frames.length-3);
 if(excess){c.frames.splice(0,excess);c.droppedFrames=(c.droppedFrames||0)+excess;}
}
export function queuePCM(c,data,limit){
 c.pcm.push(data);c.pcmLength+=data.length;let excess=Math.max(0,c.pcmLength-limit);
 c.droppedAudioSamples=(c.droppedAudioSamples||0)+excess;
 while(excess){const first=c.pcm[0],n=Math.min(excess,first.length);if(n===first.length)c.pcm.shift();else c.pcm[0]=first.subarray(n);c.pcmLength-=n;excess-=n;}
}
export function takePending(c){
 if(c.sending||!c.frames.length)return null;
 c.sending=true;const pending={frames:c.frames,pcm:c.pcm};c.frames=[];c.pcm=[];c.pcmLength=0;return pending;
}
