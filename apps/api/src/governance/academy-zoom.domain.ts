import {createHash,createHmac,timingSafeEqual} from 'node:crypto';

export class AcademyZoomError extends Error {}
export const zoomHash=(value:string|Uint8Array)=>createHash('sha256').update(value).digest('hex');
export function zoomObject(value:unknown,allowed:string[]):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!allowed.includes(key)))throw new AcademyZoomError('Invalid live class fields.');
  return value as Record<string,unknown>;
}
export function zoomText(value:unknown,name:string,max=200){
  if(typeof value!=='string'||!value.trim()||value.trim().length>max||/[\u0000-\u001f\u007f]/.test(value))throw new AcademyZoomError('Invalid '+name+'.');
  return value.trim();
}
export function zoomUuid(value:unknown){
  if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))throw new AcademyZoomError('A UUID request identifier is required.');
  return value;
}
export function zoomRevision(value:unknown){if(!Number.isSafeInteger(value)||Number(value)<1)throw new AcademyZoomError('Refresh the current live class revision.');return Number(value);}
export function zoomDate(value:unknown){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value)throw new AcademyZoomError('A canonical current session revision is required.');
  return value;
}
export function zoomTimezone(value:unknown){const zone=zoomText(value,'timezone',100);try{new Intl.DateTimeFormat('en',{timeZone:zone}).format();}catch{throw new AcademyZoomError('Invalid IANA timezone.');}return zone;}
export function zoomMeetingId(value:unknown){const id=String(value??'');if(!/^\d{8,15}$/.test(id))throw new AcademyZoomError('Invalid provider meeting identifier.');return id;}
export function zoomMeetingUuid(value:unknown){if(typeof value!=='string'||value.length<4||value.length>200||! /^[A-Za-z0-9+/=_-]+$/.test(value))throw new AcademyZoomError('Invalid provider meeting source.');return value;}
export function zoomJoinUrl(value:unknown,meetingId:string){
  if(typeof value!=='string'||value.length>4096)throw new AcademyZoomError('Invalid provider join URL.');
  let url:URL;try{url=new URL(value);}catch{throw new AcademyZoomError('Invalid provider join URL.');}
  const host=url.hostname.toLowerCase();
  if(url.protocol!=='https:'||url.username||url.password||(url.port&&url.port!=='443')||url.hash||!(host==='zoom.us'||host.endsWith('.zoom.us'))||![`/j/${meetingId}`,`/wc/join/${meetingId}`].includes(url.pathname))throw new AcademyZoomError('Unsafe provider join URL.');
  return url.toString();
}
export function zoomWebhookSignature(secret:string,timestamp:string|undefined,signature:string|undefined,raw:Buffer,now=Date.now()){
  if(!secret||secret.length<16||!timestamp||!/^\d{10}$/.test(timestamp)||Math.abs(now-Number(timestamp)*1000)>300000||!signature||!/^v0=[a-f0-9]{64}$/.test(signature)||raw.length>262144)throw new AcademyZoomError('Invalid or expired Zoom webhook signature.');
  const expected='v0='+createHmac('sha256',secret).update('v0:'+timestamp+':').update(raw).digest('hex');
  if(!timingSafeEqual(Buffer.from(expected),Buffer.from(signature)))throw new AcademyZoomError('Invalid or expired Zoom webhook signature.');
}
export function zoomChallenge(secret:string,plainToken:unknown){const plain=zoomText(plainToken,'webhook challenge',500);return{plainToken:plain,encryptedToken:createHmac('sha256',secret).update(plain).digest('hex')};}
