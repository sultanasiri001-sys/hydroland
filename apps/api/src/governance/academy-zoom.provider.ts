import {Injectable} from '@nestjs/common';
import {request as httpsRequest} from 'node:https';
import {request as httpRequest} from 'node:http';
import {AcademyZoomError,zoomHash,zoomJoinUrl,zoomMeetingId,zoomMeetingUuid} from './academy-zoom.domain';

type Env=Record<string,string|undefined>;
export type ZoomTransport=(url:URL,method:string,headers:Record<string,string>,body?:string)=>Promise<{status:number;body:unknown}>;
export type ZoomMeeting={meetingId:string;meetingUuid:string;joinUrl:string;agenda:string};
export type ZoomSchedule={topic:string;startsAt:Date;endsAt:Date;timezone:string;agenda:string};
export class AcademyZoomProviderError extends AcademyZoomError {constructor(message:string,readonly status:number){super(message);}}
const boundedSecret=(value:string|undefined,min=1)=>typeof value==='string'&&value.length>=min&&value.length<=4096&&!/[\r\n\u0000]/.test(value);
function testOrigin(env:Env){
  if(!env.ACADEMY_ZOOM_TEST_ORIGIN)return null;
  let url:URL;try{url=new URL(env.ACADEMY_ZOOM_TEST_ORIGIN);}catch{throw new AcademyZoomError('Invalid isolated Zoom transport.');}
  if(env.NODE_ENV!=='test'||env.ACADEMY_ZOOM_TEST_CONFIRM!=='DISPOSABLE_LOOPBACK_ONLY'||url.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!url.port)throw new AcademyZoomError('Isolated Zoom transport is not authorized.');
  return url.origin;
}
export function academyZoomConfiguration(env:Env=process.env){
  const syntheticOrigin=testOrigin(env);
  const configured=['ZOOM_ACCOUNT_ID','ZOOM_CLIENT_ID','ZOOM_CLIENT_SECRET','ZOOM_HOST_USER_ID'].every(key=>boundedSecret(env[key]));
  const operationallyAuthorized=env.HYDROLAND_ZOOM_ENABLED==='true'&&boundedSecret(env.HYDROLAND_ZOOM_APPROVAL_REFERENCE,10);
  return{provider:'ZOOM' as const,configured,operationallyAuthorized,syntheticTransport:Boolean(syntheticOrigin),connectionState:configured&&operationallyAuthorized?'CONFIGURED_NOT_VERIFIED':'NOT_CONNECTED',officialConnectionVerified:false,webhookConfigured:boundedSecret(env.ZOOM_WEBHOOK_SECRET,16),configurationHash:zoomHash(JSON.stringify({account:env.ZOOM_ACCOUNT_ID,client:env.ZOOM_CLIENT_ID,host:env.ZOOM_HOST_USER_ID,secret:env.ZOOM_CLIENT_SECRET,approval:env.HYDROLAND_ZOOM_APPROVAL_REFERENCE,enabled:env.HYDROLAND_ZOOM_ENABLED,syntheticOrigin}))};
}
export const academyZoomHttp:ZoomTransport=(url,method,headers,body)=>new Promise((resolve,reject)=>{
  // The caller constructs only official provider URLs or an explicitly guarded
  // disposable loopback origin. Redirects and oversized responses never follow.
  let isolated:string|null=null;try{isolated=testOrigin(process.env);}catch(error){reject(error);return;}
  if(process.env.NODE_ENV==='test'&&(!isolated||url.origin!==isolated)){reject(new AcademyZoomError('Test Zoom transport requires the guarded disposable loopback origin.'));return;}
  const official=url.protocol==='https:'&&!url.username&&!url.password&&(!url.port||url.port==='443')&&!url.hash&&((url.hostname==='api.zoom.us'&&url.pathname.startsWith('/v2/'))||(url.hostname==='zoom.us'&&url.pathname==='/oauth/token'));
  if(!official&&(!isolated||url.origin!==isolated)){reject(new AcademyZoomError('Zoom transport origin is not permitted.'));return;}
  let settled=false;const finish=(error:Error|null,result?:{status:number;body:unknown})=>{if(settled)return;settled=true;clearTimeout(timer);if(error)reject(error);else resolve(result!);};
  const req=(url.protocol==='https:'?httpsRequest:httpRequest)(url,{method,headers},res=>{
    const chunks:Buffer[]=[];let size=0;
    res.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>262144){req.destroy();finish(new AcademyZoomError('Zoom response exceeded its transport budget.'));}else chunks.push(chunk);});
    res.on('end',()=>{if(settled)return;const status=res.statusCode??0;if(status>=300&&status<400){finish(new AcademyZoomError('Zoom redirects are not permitted.'));return;}try{const bytes=Buffer.concat(chunks);finish(null,{status,body:bytes.length?JSON.parse(bytes.toString('utf8')):null});}catch{finish(new AcademyZoomError('Invalid Zoom response.'));}});
    res.on('error',()=>finish(new AcademyZoomError('Zoom transport failed.')));
  });
  const timer=setTimeout(()=>{req.destroy();finish(new AcademyZoomError('Zoom transport deadline exceeded.'));},8000);
  req.on('error',()=>finish(new AcademyZoomError('Zoom transport failed.')));
  if(body)req.write(body);req.end();
});
export function createAcademyZoomClient(env:Env=process.env,transport:ZoomTransport=academyZoomHttp){
  const configuration=academyZoomConfiguration(env),origin=testOrigin(env);
  function ready(){if(!configuration.configured||!configuration.operationallyAuthorized)throw new AcademyZoomError('Zoom is NOT_CONNECTED: official configuration and operational authorization are required.');if(env.NODE_ENV==='test'&&!origin)throw new AcademyZoomError('Test Zoom operations require the guarded disposable loopback transport.');}
  const api=(path:string)=>new URL((origin??'https://api.zoom.us')+'/v2'+path);
  let token:string|null=null;
  async function call(method:string,path:string,body?:unknown){
    ready();
    if(!token){const url=new URL((origin??'https://zoom.us')+'/oauth/token');url.searchParams.set('grant_type','account_credentials');url.searchParams.set('account_id',env.ZOOM_ACCOUNT_ID!);
      const auth=Buffer.from(env.ZOOM_CLIENT_ID+':'+env.ZOOM_CLIENT_SECRET).toString('base64');
      const response=await transport(url,'POST',{authorization:'Basic '+auth,'content-type':'application/x-www-form-urlencoded'});
      const data=response.body as Record<string,unknown>|null;
      if(response.status!==200||!data||typeof data.access_token!=='string'||data.access_token.length<10||data.access_token.length>4096||!/^[A-Za-z0-9._~+/-]+=*$/.test(data.access_token))throw new AcademyZoomError('Zoom authorization failed.');token=data.access_token;
    }
    const encoded=body===undefined?undefined:JSON.stringify(body);
    const response=await transport(api(path),method,{authorization:'Bearer '+token,...(encoded?{'content-type':'application/json','content-length':String(Buffer.byteLength(encoded))}:{})},encoded);
    if(response.status<200||response.status>=300)throw new AcademyZoomProviderError('Zoom rejected the provider operation.',response.status);return response.body;
  }
  const parse=(value:unknown,agenda:string|string[]):ZoomMeeting=>{
    if(!value||typeof value!=='object'||Array.isArray(value))throw new AcademyZoomError('Incomplete Zoom meeting response.');
    const row=value as Record<string,unknown>,meetingId=zoomMeetingId(row.id),meetingUuid=zoomMeetingUuid(row.uuid);
    if(typeof row.agenda!=='string'||!(Array.isArray(agenda)?agenda:[agenda]).includes(row.agenda))throw new AcademyZoomError('Zoom meeting source does not match this academy class.');
    return{meetingId,meetingUuid,joinUrl:zoomJoinUrl(row.join_url,meetingId),agenda:row.agenda};
  };
  const payload=(schedule:ZoomSchedule)=>({topic:schedule.topic,type:2,start_time:schedule.startsAt.toISOString(),duration:Math.ceil((schedule.endsAt.getTime()-schedule.startsAt.getTime())/60000),timezone:schedule.timezone,agenda:schedule.agenda,settings:{join_before_host:false,waiting_room:true,meeting_authentication:true,host_video:false,participant_video:false,mute_upon_entry:true,auto_recording:'none',use_pmi:false}});
  async function readBound(meetingId:string,agenda:string|string[]){const expected=zoomMeetingId(meetingId),meeting=parse(await call('GET','/meetings/'+expected),agenda);if(meeting.meetingId!==expected)throw new AcademyZoomError('Zoom meeting identity changed.');return meeting;}
  return{
    configuration,
    async create(schedule:ZoomSchedule){const row=await call('POST','/users/'+encodeURIComponent(env.ZOOM_HOST_USER_ID!)+'/meetings',payload(schedule));return parse(row,schedule.agenda);},
    async read(meetingId:string,agenda:string){return readBound(meetingId,agenda);},
    async reconcileRead(meetingId:string,agendas:string[]){try{return await readBound(meetingId,agendas);}catch(error){if(error instanceof AcademyZoomProviderError&&error.status===404)return null;throw error;}},
    async sync(meetingId:string,meetingUuid:string,previousAgenda:string,schedule:ZoomSchedule){const previous=await readBound(meetingId,previousAgenda);if(previous.meetingUuid!==meetingUuid)throw new AcademyZoomError('Zoom meeting identity changed.');await call('PATCH','/meetings/'+meetingId,payload(schedule));const updated=await readBound(meetingId,schedule.agenda);if(updated.meetingUuid!==meetingUuid)throw new AcademyZoomError('Zoom meeting identity changed.');return updated;},
    async cancel(meetingId:string,meetingUuid:string,agenda:string){const previous=await readBound(meetingId,agenda);if(previous.meetingUuid!==meetingUuid)throw new AcademyZoomError('Zoom meeting identity changed.');await call('DELETE','/meetings/'+meetingId);return{cancelled:true as const};}
  };
}
@Injectable()
export class AcademyZoomProvider {
  configuration(){try{return academyZoomConfiguration();}catch{return{provider:'ZOOM' as const,configured:false,operationallyAuthorized:false,syntheticTransport:false,connectionState:'NOT_CONNECTED',officialConnectionVerified:false,webhookConfigured:false,configurationHash:zoomHash('INVALID_CONFIGURATION')};}}
  client(){return createAcademyZoomClient();}
}
