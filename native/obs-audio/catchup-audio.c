/* SPDX-License-Identifier: GPL-2.0-or-later
 * Optional OBS audio filter. Returns the original audio unchanged.
 * Explicitly selected pre-mute audio goes only to authenticated loopback UDP.
 * No monitoring, microphone creation, files, remote addresses or model calls.
 */
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <windows.h>
#include <obs-module.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

OBS_DECLARE_MODULE()
#define MAX_FRAMES 8192
struct tap {
 SOCKET socket;
 SRWLOCK lock;
 struct sockaddr_in destination;
 unsigned char token[32];
 uint32_t rate,channels,sequence;
 bool configured;
 unsigned char packet[60+MAX_FRAMES*4];
};
static int hex(char c){if(c>='0'&&c<='9')return c-'0';if(c>='a'&&c<='f')return c-'a'+10;return -1;}
static void configure(void *data,obs_data_t *settings){
 struct tap *t=data;
 const char *token=obs_data_get_string(settings,"token");
 long long port=obs_data_get_int(settings,"port");
 unsigned char decoded[32];bool valid=strlen(token)==64&&port>1024&&port<=65535;
 if(valid)for(int i=0;i<32;i++){int a=hex(token[i*2]),b=hex(token[i*2+1]);if(a<0||b<0){valid=false;break;}decoded[i]=(unsigned char)(a*16+b);}
 struct obs_audio_info info={0};valid=valid&&obs_get_audio_info(&info);
 AcquireSRWLockExclusive(&t->lock);
 t->configured=valid;
 if(valid){
  memcpy(t->token,decoded,32);t->destination.sin_family=AF_INET;
  t->destination.sin_addr.s_addr=htonl(INADDR_LOOPBACK);t->destination.sin_port=htons((u_short)port);
  t->rate=info.samples_per_sec;t->channels=(uint32_t)get_audio_channels(info.speakers);t->sequence=0;
 }
 ReleaseSRWLockExclusive(&t->lock);
}
static const char *name(void *unused){UNUSED_PARAMETER(unused);return "CatchUp Local speech (pre-mute)";}
static void *create(obs_data_t *settings,obs_source_t *source){
 UNUSED_PARAMETER(source);
 struct tap *t=calloc(1,sizeof(*t));if(!t)return NULL;
 InitializeSRWLock(&t->lock);t->socket=socket(AF_INET,SOCK_DGRAM,IPPROTO_UDP);
 if(t->socket==INVALID_SOCKET){free(t);return NULL;}
 u_long nonblocking=1;if(ioctlsocket(t->socket,FIONBIO,&nonblocking)){closesocket(t->socket);free(t);return NULL;}
 configure(t,settings);return t;
}
static void destroy(void *data){struct tap *t=data;closesocket(t->socket);SecureZeroMemory(t,sizeof(*t));free(t);}
static struct obs_audio_data *audio(void *data,struct obs_audio_data *a){
 struct tap *t=data;
 if(!a||a->frames>MAX_FRAMES||!TryAcquireSRWLockExclusive(&t->lock))return a;
 if(t->configured&&t->channels>0&&t->channels<=MAX_AV_PLANES){
  memcpy(t->packet,"CUA1",4);memcpy(t->packet+4,t->token,32);
  memcpy(t->packet+36,&t->rate,4);memcpy(t->packet+40,&a->frames,4);
  uint32_t mono=1;memcpy(t->packet+44,&mono,4);memcpy(t->packet+48,&t->sequence,4);t->sequence++;
  memcpy(t->packet+52,&a->timestamp,8);
  for(uint32_t i=0;i<a->frames;i++){
   float sample=0;for(uint32_t c=0;c<t->channels;c++)if(a->data[c])sample+=((float *)a->data[c])[i]/t->channels;
   if(!isfinite(sample))sample=0;sample=fminf(1,fmaxf(-1,sample));memcpy(t->packet+60+i*4,&sample,4);
  }
  sendto(t->socket,(const char *)t->packet,(int)(60+a->frames*4),0,(struct sockaddr *)&t->destination,sizeof(t->destination));
 }
 ReleaseSRWLockExclusive(&t->lock);return a;
}
static struct obs_source_info filter={.id="catchup_audio_tap_v1",.type=OBS_SOURCE_TYPE_FILTER,.output_flags=OBS_SOURCE_AUDIO,.get_name=name,.create=create,.destroy=destroy,.update=configure,.filter_audio=audio};
MODULE_EXPORT bool obs_module_load(void){WSADATA w;if(WSAStartup(MAKEWORD(2,2),&w))return false;obs_register_source(&filter);return true;}
MODULE_EXPORT void obs_module_unload(void){WSACleanup();}
MODULE_EXPORT const char *obs_module_name(void){return "CatchUp Local Audio";}
MODULE_EXPORT const char *obs_module_description(void){return "User-selected local pre-mute speech capture. No audio playback or cloud service.";}
MODULE_EXPORT const char *obs_module_author(void){return "CatchUp contributors";}
