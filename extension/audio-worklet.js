class TabPCM extends AudioWorkletProcessor{
 constructor(){super();this.data=[];this.length=0;}
 process(inputs){const channels=inputs[0];if(channels?.length){const block=new Float32Array(channels[0].length);for(const c of channels)for(let i=0;i<c.length;i++)block[i]+=c[i]/channels.length;this.data.push(block);this.length+=block.length;if(this.length>=sampleRate/5){const pcm=new Float32Array(this.length);let at=0;for(const b of this.data){pcm.set(b,at);at+=b.length;}this.port.postMessage(pcm,[pcm.buffer]);this.data=[];this.length=0;}}return true;}
}
registerProcessor('tab-pcm',TabPCM);
