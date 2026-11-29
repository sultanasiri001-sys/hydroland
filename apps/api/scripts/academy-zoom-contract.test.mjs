import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import {createHmac} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Compile the exact production adapter, including its native Node transport.
// Tests never use a real credential or external provider transport.
const require=createRequire(import.meta.url),api=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const output=mkdtempSync(resolve(api,'.tmp-academy-zoom-'));
execFileSync(process.execPath,[require.resolve('typescript/bin/tsc'),'src/governance/academy-zoom.provider.ts','--outDir',output,'--module','commonjs','--target','es2022','--experimentalDecorators','--esModuleInterop','--skipLibCheck'],{cwd:api,stdio:'pipe'});
const domain=require(resolve(output,'academy-zoom.domain.js'));
const {createAcademyZoomClient,academyZoomConfiguration,academyZoomHttp}=require(resolve(output,'academy-zoom.provider.js'));
after(()=>rmSync(output,{recursive:true,force:true}));
const baseline={NODE_ENV:'test',ZOOM_ACCOUNT_ID:'SYNTHETIC_ACCOUNT',ZOOM_CLIENT_ID:'SYNTHETIC_CLIENT',ZOOM_CLIENT_SECRET:'SYNTHETIC_ONLY_NOT_A_CREDENTIAL',ZOOM_HOST_USER_ID:'SYNTHETIC_HOST',HYDROLAND_ZOOM_ENABLED:'true',HYDROLAND_ZOOM_APPROVAL_REFERENCE:'SYNTHETIC_ONLY_NOT_REAL_AUTHORITY',ZOOM_WEBHOOK_SECRET:'SYNTHETIC_WEBHOOK_SECRET_NOT_REAL',ACADEMY_ZOOM_TEST_CONFIRM:'DISPOSABLE_LOOPBACK_ONLY'};
async function fixture(work){
  const calls=[],meeting={id:'98765432101',uuid:'SYNTHETIC_UUID_1',join_url:'https://us02web.zoom.us/j/98765432101?pwd=SYNTHETIC_ONLY',agenda:''};let mode='normal';
  const server=createServer(async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;const input=body?JSON.parse(body):null;calls.push({method:req.method,path:req.url,headers:req.headers,input});
    if(mode==='redirect')return res.writeHead(302,{location:'https://example.invalid/'}).end();
    if(mode==='oversize')return res.writeHead(200).end(' '.repeat(262145));
    if(req.url.startsWith('/oauth/token'))return res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({access_token:'SYNTHETIC_TOKEN_ONLY_12345'}));
    if(req.method==='POST'){Object.assign(meeting,input);return res.writeHead(201).end(JSON.stringify(meeting));}
    if(req.method==='PATCH'){Object.assign(meeting,input);return res.writeHead(204).end();}
    if(req.method==='DELETE')return res.writeHead(204).end();
    if(mode==='missing')return res.writeHead(404).end('{}');
    res.writeHead(200).end(JSON.stringify(meeting));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const env={...baseline,ACADEMY_ZOOM_TEST_ORIGIN:'http://127.0.0.1:'+server.address().port};
  const saved=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));Object.assign(process.env,env);
  try{return await work({env,calls,meeting,mode:value=>{mode=value;}});}finally{await new Promise(resolve=>server.close(resolve));for(const[key,value]of Object.entries(saved))if(value===undefined)delete process.env[key];else process.env[key]=value;}
}
const schedule={topic:'SYNTHETIC virtual class',startsAt:new Date('2030-01-01T12:00:00.000Z'),endsAt:new Date('2030-01-01T13:00:00.000Z'),timezone:'Asia/Riyadh',agenda:'HYDROLAND:class:source'};

test('configuration is explicit, secret-free at the public boundary, and test operations require loopback authorization',async()=>{
  assert.equal(academyZoomConfiguration({}).connectionState,'NOT_CONNECTED');
  assert.equal(academyZoomConfiguration(baseline).officialConnectionVerified,false);
  assert.equal(academyZoomConfiguration({...baseline,HYDROLAND_ZOOM_ENABLED:'false'}).connectionState,'NOT_CONNECTED');
  await assert.rejects(createAcademyZoomClient(baseline).create(schedule),/guarded disposable loopback/);
  for(const origin of ['http://localhost:1234','http://127.0.0.1:1234/path','https://127.0.0.1:1234','http://127.0.0.1:1234/?x=y','http://user@127.0.0.1:1234'])assert.throws(()=>academyZoomConfiguration({...baseline,ACADEMY_ZOOM_TEST_ORIGIN:origin}));
  assert.throws(()=>academyZoomConfiguration({...baseline,NODE_ENV:'production',ACADEMY_ZOOM_TEST_ORIGIN:'http://127.0.0.1:1234'}));
  await assert.rejects(academyZoomHttp(new URL('https://example.invalid/v2/meetings'),'GET',{}),/origin/);
});
test('actual loopback OAuth, create, read, reschedule, reconcile and cancel preserve exact provider/source identity',async()=>fixture(async({env,calls})=>{
  await assert.rejects(academyZoomHttp(new URL('https://api.zoom.us/v2/meetings/98765432101'),'GET',{}),/guarded disposable loopback origin/);
  const client=createAcademyZoomClient(env),created=await client.create(schedule);assert.equal(created.meetingId,'98765432101');assert.equal(client.configuration.syntheticTransport,true);assert.equal(client.configuration.officialConnectionVerified,false);
  assert.equal(calls[0].path,'/oauth/token?grant_type=account_credentials&account_id=SYNTHETIC_ACCOUNT');assert.match(calls[0].headers.authorization,/^Basic /);
  assert.equal(calls[1].path,'/v2/users/SYNTHETIC_HOST/meetings');assert.equal(calls[1].input.settings.waiting_room,true);assert.equal(calls[1].input.settings.meeting_authentication,true);assert.equal(calls[1].input.settings.join_before_host,false);assert.equal(calls[1].input.settings.auto_recording,'none');assert.equal(calls[1].input.duration,60);
  const updated={...schedule,agenda:'HYDROLAND:class:changed',startsAt:new Date('2030-01-01T13:00:00.000Z'),endsAt:new Date('2030-01-01T14:00:00.000Z')};
  assert.equal((await client.sync(created.meetingId,created.meetingUuid,schedule.agenda,updated)).agenda,updated.agenda);
  assert.equal((await client.reconcileRead(created.meetingId,[schedule.agenda,updated.agenda])).agenda,updated.agenda);
  assert.deepEqual(await client.cancel(created.meetingId,created.meetingUuid,updated.agenda),{cancelled:true});assert.equal(calls.filter(call=>call.path.startsWith('/oauth/token')).length,1);
}));
test('foreign agenda, changed UUID, meeting id and unsafe join links stop provider mutations',async()=>fixture(async({env,calls,meeting})=>{
  const client=createAcademyZoomClient(env),created=await client.create(schedule);
  meeting.agenda='FOREIGN';await assert.rejects(client.cancel(created.meetingId,created.meetingUuid,schedule.agenda),/source does not match/);
  meeting.agenda=schedule.agenda;meeting.uuid='CHANGED_UUID';await assert.rejects(client.sync(created.meetingId,created.meetingUuid,schedule.agenda,schedule),/identity changed/);
  meeting.uuid=created.meetingUuid;meeting.id='98765432102';await assert.rejects(client.read(created.meetingId,schedule.agenda),/join URL|identity changed/);
  meeting.id=created.meetingId;meeting.join_url='https://zoom.us.evil.invalid/j/'+meeting.id;await assert.rejects(client.read(created.meetingId,schedule.agenda),/Unsafe provider join URL/);
  assert.equal(calls.filter(call=>['PATCH','DELETE'].includes(call.method)).length,0);
}));
test('transport refuses redirects and oversized responses; reconciliation distinguishes an actual 404',async()=>fixture(async({env,mode})=>{
  mode('redirect');await assert.rejects(createAcademyZoomClient(env).create(schedule),/redirects/);
  mode('oversize');await assert.rejects(createAcademyZoomClient(env).create(schedule),/budget/);
  mode('normal');const client=createAcademyZoomClient(env);await client.create(schedule);mode('missing');assert.equal(await client.reconcileRead('98765432101',[schedule.agenda]),null);
}));
test('join links admit only HTTPS official Zoom meeting paths and exact meeting identity',()=>{
  assert.equal(domain.zoomJoinUrl('https://zoom.us/j/98765432101','98765432101'),'https://zoom.us/j/98765432101');
  for(const value of ['http://zoom.us/j/98765432101','https://zoom.us.evil.invalid/j/98765432101','https://user@zoom.us/j/98765432101','https://zoom.us:444/j/98765432101','https://zoom.us/j/98765432102','https://zoom.us/j/98765432101#token','https://zoom.us/signin'])assert.throws(()=>domain.zoomJoinUrl(value,'98765432101'));
});
test('signed raw webhook bytes, timestamp and size are verified before processing; challenge is official HMAC format',()=>{
  const now=Date.now(),timestamp=String(Math.floor(now/1000)),raw=Buffer.from('{"event":"synthetic"}'),secret=baseline.ZOOM_WEBHOOK_SECRET;
  const sign=bytes=>'v0='+createHmac('sha256',secret).update('v0:'+timestamp+':').update(bytes).digest('hex');
  domain.zoomWebhookSignature(secret,timestamp,sign(raw),raw,now);
  assert.throws(()=>domain.zoomWebhookSignature(secret,timestamp,sign(raw),Buffer.from('{ "event":"synthetic"}'),now));
  assert.throws(()=>domain.zoomWebhookSignature(secret,timestamp,sign(raw),raw,now+301000));
  assert.throws(()=>domain.zoomWebhookSignature(secret,timestamp,sign(raw),Buffer.alloc(262145),now));
  assert.deepEqual(domain.zoomChallenge(secret,'SYNTHETIC_CHALLENGE'),{plainToken:'SYNTHETIC_CHALLENGE',encryptedToken:createHmac('sha256',secret).update('SYNTHETIC_CHALLENGE').digest('hex')});
});
