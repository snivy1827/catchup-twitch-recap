import {parseEnv} from 'node:util';

// Only integration settings are read from .env by the free launcher.
// A historical cloud key or provider selection must not reach either child process.
const allowed=new Set(['OBS_URL','OBS_PASSWORD','OBS_SOURCE','TWITCH_CLIENT_ID','TWITCH_CLIENT_SECRET','TWITCH_REDIRECT_URI','PUBLIC_RECAP_URL','PUBLISH_DELAY_SECONDS','FFMPEG_PATH','FFPROBE_PATH','LOCAL_SPEECH_LANGUAGE','LOCAL_SPEECH_MODEL','LOCAL_SPEECH_GPU']);
export function localEnvironment(parent={},fileText=''){
 const settings=Object.fromEntries(Object.entries(parseEnv(fileText)).filter(([name])=>allowed.has(name)));
 const result={...settings,...parent,AI_PROVIDER:'local'};
 for(const name of Object.keys(result))if(/^OPENAI_/i.test(name))delete result[name];
 return result;
}
