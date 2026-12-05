import { test, expect } from '@playwright/test';

const json=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});

test('messages control is auth-gated and authenticated member can read text/voice and send text',async({page})=>{
  const profile={id:'sender-e2e',email:'sender@hydroland.test',status:'ACTIVE',roleAssignments:[],person:{firstName:'Sender',lastName:'E2E',phone:null,professional:null}};
  const participants=[{conversationId:'conversation-e2e',accountId:'sender-e2e',email:'sender@hydroland.test',firstName:'Sender',lastName:'E2E'},{conversationId:'conversation-e2e',accountId:'recipient-e2e',email:'recipient@hydroland.test',firstName:'Recipient',lastName:'E2E'}];
  const messages=[
    {id:'m-text',conversationId:'conversation-e2e',senderAccountId:'recipient-e2e',senderEmail:'recipient@hydroland.test',senderFirstName:'Recipient',senderLastName:'E2E',kind:'TEXT',body:'جاهزون للرحلة',mediaUrl:null,durationSec:null,createdAt:new Date().toISOString()},
    {id:'m-voice',conversationId:'conversation-e2e',senderAccountId:'recipient-e2e',senderEmail:'recipient@hydroland.test',senderFirstName:'Recipient',senderLastName:'E2E',kind:'VOICE',body:null,mediaUrl:'https://media.hydroland.test/e2e.m4a',durationSec:8,createdAt:new Date().toISOString()}
  ];
  const list=()=>[{id:'conversation-e2e',title:'رحلة جزيرة سمر',createdByAccountId:'sender-e2e',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),participants,latestMessage:messages[messages.length-1]}];
  await page.route(/\/api\/v1\/community\/audio-policy$/,route=>json(route,{active:false,reason:'D16_AUDIO_POLICY_REQUIRED'}));
  const requireAuth=request=>request.headers().authorization==='Bearer messaging-e2e-access';
  await page.route(/\/api\/v1\/me$/,route=>requireAuth(route.request())?json(route,profile):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/credentials$/,route=>requireAuth(route.request())?json(route,[]):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/me\/diver-profile$/,route=>requireAuth(route.request())?json(route,{profile:null,equipment:[]}):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/messages\/conversations$/,async route=>{
    if(!requireAuth(route.request()))return json(route,{message:'Unauthorized'},401);
    if(route.request().method()==='GET')return json(route,list());
    return json(route,{id:'conversation-new',title:'New',participants:[]},201);
  });
  await page.route(/\/api\/v1\/messages\/conversations\/conversation-e2e$/,route=>requireAuth(route.request())?json(route,{...list()[0],messages}):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/messages\/conversations\/conversation-e2e\/read$/,route=>requireAuth(route.request())?json(route,{conversationId:'conversation-e2e',status:'READ'}):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/messages\/conversations\/conversation-e2e\/messages$/,route=>{
    if(!requireAuth(route.request()))return json(route,{message:'Unauthorized'},401);
    const body=route.request().postDataJSON();const created={id:'m-'+(messages.length+1),conversationId:'conversation-e2e',senderAccountId:'sender-e2e',senderEmail:'sender@hydroland.test',senderFirstName:'Sender',senderLastName:'E2E',kind:body.kind,body:body.body??null,mediaUrl:body.mediaUrl??null,durationSec:body.durationSec??null,createdAt:new Date().toISOString()};messages.push(created);return json(route,created,201);
  });

  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.HydrolandMessages&&window.HydrolandAuth&&window.HydrolandProfile));
  const messagesControl=page.locator('#top-messages');
  await expect(messagesControl).toBeHidden();

  await expect(page.locator('.hl-login')).toBeHidden();
  await expect(page.locator('.hl-login')).toHaveClass(/hidden/);
  await expect(messagesControl).toBeHidden();
  await expect(page.locator('#hl-messages-dialog')).not.toBeVisible();

  await page.evaluate(async()=>{sessionStorage.setItem('hl-access-token','messaging-e2e-access');sessionStorage.setItem('hl-refresh-token','messaging-e2e-refresh');window.HydrolandAuth.syncAuthUi();document.dispatchEvent(new CustomEvent('hydroland:auth-changed'));await window.HydrolandProfile.load()});
  await expect(messagesControl).toBeVisible();
  await messagesControl.click();
  const dialog=page.locator('#hl-messages-dialog');await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-conversation-id="conversation-e2e"]')).toContainText('رحلة جزيرة سمر');
  await dialog.locator('[data-conversation-id="conversation-e2e"]').click();
  await expect(dialog).toContainText('جاهزون للرحلة');
  await expect(dialog.locator('audio[src="https://media.hydroland.test/e2e.m4a"]')).toHaveCount(1);
  await dialog.locator('textarea[name="body"]').fill('تم التأكيد من طرفي');
  await dialog.locator('[data-message-form] button[type="submit"]').click();
  await expect(dialog).toContainText('تم التأكيد من طرفي');
  expect(messages.at(-1)?.kind).toBe('TEXT');
  expect(messages.at(-1)?.body).toBe('تم التأكيد من طرفي');
});

function privateWav(){const b=Buffer.alloc(32044);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);return b}
const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done});return{promise,resolve}};
async function historyFixture(page,{audioActive=true,deferIndicatorRefresh=false}={}){
  const control={audioActive,audioPolicyGate:null,indicatorGate:deferIndicatorRefresh?deferred():null,historyRequests:[],conversationRequests:[],reads:[],sends:[],historyError:false,listError:false,historyGate:null,conversationGate:null,sendGate:null};
  const profile={id:'history-owner',email:'owner@example.invalid',status:'ACTIVE',roleAssignments:[],person:{firstName:'History',lastName:'Owner',phone:null,professional:null}};
  const participants=[{accountId:profile.id,firstName:'History',lastName:'Owner'},{accountId:'history-peer',firstName:'History',lastName:'Peer'}];
  const message=(n,id='history-a')=>({id:`${id}-${n}`,conversationId:id,senderAccountId:'history-peer',senderFirstName:'History',senderLastName:'Peer',kind:'TEXT',body:`History message ${n}`,createdAt:'2026-10-01T00:00:00Z'});
  const messages=Array.from({length:401},(_,index)=>message(index+1));control.messages=messages;
  const summary=id=>({id,title:id==='history-a'?'Long conversation':'Other conversation',participants,latestMessage:id==='history-a'?messages.at(-1):message(900,'history-b')});
  const pageFor=(all,end=all.length)=>{const start=Math.max(0,end-200),batch=all.slice(start,end);return{messages:batch,hasMore:start>0,olderCursor:start>0?batch[0].id:null}};
  await page.route(/\/api\/v1\/community\/audio-policy$/,async route=>{const active=control.audioActive;if(control.audioPolicyGate)await control.audioPolicyGate.promise;return json(route,{active,reason:active?undefined:'D16_AUDIO_POLICY_REQUIRED'})});
  await page.route(/\/api\/v1\/me$/,route=>json(route,profile));
  await page.route(/\/api\/v1\/credentials$/,route=>json(route,[]));
  await page.route(/\/api\/v1\/me\/diver-profile$/,route=>json(route,{profile:null,equipment:[]}));
  await page.route(/\/api\/v1\/messages\/conversations(?:\/.*)?$/,async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname;
    if(path.endsWith('/conversations'))return control.listError?json(route,{message:'List unavailable'},typeof control.listError==='number'?control.listError:503):json(route,[summary('history-a'),summary('history-b')]);
    const id=path.split('/conversations/')[1].split('/')[0];
    if(path.endsWith('/read')){control.reads.push(id);return json(route,{status:'READ'})}
    if(path.endsWith('/audio')){
      if(request.method()==='GET')return route.fulfill({status:200,contentType:'audio/wav',body:privateWav()});
      const payload=request.postDataJSON();control.sends.push({id,body:payload});if(control.sendGate)await control.sendGate.promise;
      const created={...message(messages.length+1,id),senderAccountId:profile.id,kind:'VOICE',body:null,mediaUrl:null,privateAudio:true,durationSec:1};messages.push(created);return json(route,created,201);
    }
    if(path.endsWith('/messages')){
      if(request.method()==='POST'){
        const payload=request.postDataJSON();control.sends.push({id,body:payload});if(control.sendGate)await control.sendGate.promise;
        const created={...message(messages.length+1,id),senderAccountId:profile.id,kind:payload.kind,body:payload.body??null,mediaUrl:payload.mediaUrl??null,durationSec:payload.durationSec??null};messages.push(created);return json(route,created,201);
      }
      const through=url.searchParams.get('through'),cursor=through||url.searchParams.get('before');
      control.historyRequests.push({id,cursor,...(through?{through:true}:{})});
      control.onHistoryRequest?.({id,cursor,through:Boolean(through)});
      if(control.historyGate)await control.historyGate.promise;
      if(control.historyError)return json(route,{message:'History temporarily unavailable'},typeof control.historyError==='number'?control.historyError:503);
      const index=messages.findIndex(item=>item.id===cursor);
      if(index<0)return json(route,{message:'Invalid message history cursor.'},400);
      return json(route,pageFor(messages,index+(through?1:0)));
    }
    control.conversationRequests.push(id);
    if(id==='history-a'&&control.conversationGate)await control.conversationGate.promise;
    if(id==='history-a'&&control.indicatorGate&&control.conversationRequests.filter(value=>value===id).length>1)await control.indicatorGate.promise;
    return json(route,{...summary(id),...pageFor(id==='history-a'?messages:[message(900,'history-b')])});
  });
  // Observe the actual deferred profile initialization, including its promise.
  // Preserve its callback, delay and events; a currently idle request counter
  // cannot prove that this scheduled load has finished.
  await page.addInitScript(()=>{
    const schedule=window.setTimeout;
    const startup={scheduled:0,finished:0,failed:0};
    window.__historyProfileStartup=startup;
    window.setTimeout=function(callback,delay,...args){
      const profileStartup=typeof callback==='function'&&callback.name==='load'&&delay===500&&
        /hydroland-profile-data\.js(?:[?:]|\b)/.test(new Error().stack||'');
      if(!profileStartup)return schedule.call(window,callback,delay,...args);
      startup.scheduled++;
      return schedule.call(window,async function(...values){
        try{return await callback.apply(this,values)}
        catch(error){startup.failed++;throw error}
        finally{startup.finished++}
      },delay,...args);
    };
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.HydrolandMessages&&window.HydrolandAuth&&window.HydrolandProfile));
  // Install before auth/profile events. Track the JSON consumers this fixture
  // waits for; unrelated panels may reject a Response without reading its body,
  // and private audio playback consumes a blob instead of JSON.
  await page.evaluate(()=>{
    window.__historyPending=0;
    const original=window.HydrolandAuth.authorizedFetch;
    window.HydrolandAuth.authorizedFetch=async(path,...args)=>{
      const privateAudio=String(args[0]?.method||'GET').toUpperCase()==='GET'&&/\/audio(?:\?|$)/.test(path);
      const tracked=!privateAudio&&(['/me','/credentials','/me/diver-profile','/community/audio-policy'].includes(path)||/^\/messages\/conversations(?:\/|\?|$)/.test(path));
      if(!tracked)return original(path,...args);
      window.__historyPending++;
      let pending=true;
      const settle=()=>{if(pending){pending=false;window.__historyPending--}};
      try{
        const response=await original(path,...args),read=response.json.bind(response);
        response.json=async()=>{try{return await read()}finally{settle()}};
        return response;
      }catch(error){settle();throw error}
    };
  });
  await page.evaluate(async()=>{sessionStorage.setItem('hl-access-token','history-test-access');sessionStorage.setItem('hl-refresh-token','history-test-refresh');window.HydrolandAuth.syncAuthUi();document.dispatchEvent(new CustomEvent('hydroland:auth-changed'));await window.HydrolandProfile.load()});
  await page.waitForFunction(()=>window.__historyProfileStartup?.scheduled===1&&window.__historyProfileStartup.finished===1);
  expect(await page.evaluate(()=>window.__historyProfileStartup.failed)).toBe(0);
  await page.waitForFunction(()=>window.__historyPending===0);
  await page.locator('#top-messages').click();
  const dialog=page.locator('#hl-messages-dialog');
  await expect(dialog.locator('[data-conversation-id="history-a"]')).toBeVisible();
  await page.waitForFunction(()=>window.__historyPending===0);
  const select=async id=>dialog.locator(`[data-conversation-id="${id}"]`).click();
  return{control,dialog,select};
}

for(const viewport of [{name:'desktop',width:1280,height:800},{name:'mobile',width:390,height:844}])test(`latest 200 messages remain visible and older history retries, deduplicates clicks and preserves scroll (${viewport.name})`,async({page})=>{
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  const {control,dialog,select}=await historyFixture(page);await select('history-a');
  await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
  await expect(dialog.locator('[data-message-id="history-a-401"]')).toBeInViewport();
  await expect(dialog.locator('[data-message-form]')).toBeInViewport();
  const stream=dialog.locator('[data-message-stream]');
  expect(await stream.evaluate(element=>element.scrollHeight>element.clientHeight&&element.scrollTop>0)).toBe(true);
  expect(await dialog.evaluate(element=>element.scrollHeight<=element.clientHeight+1)).toBe(true);
  await expect(dialog.locator('[data-message-id="history-a-1"]')).toHaveCount(0);
  const older=dialog.locator('[data-load-older-messages]');
  control.historyError=true;await older.click();
  await expect(dialog.locator('[data-message-status]')).toHaveText('History temporarily unavailable');
  await expect(older).toBeEnabled();await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
  control.historyError=false;control.historyGate=deferred();await older.click();
  await expect.poll(()=>control.historyRequests.length).toBe(2);
  await expect(older).toBeDisabled();await older.dispatchEvent('click');
  const before=await dialog.locator('[data-message-id="history-a-202"]').evaluate(element=>element.getBoundingClientRect().top);
  control.historyGate.resolve();control.historyGate=null;
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  const after=await dialog.locator('[data-message-id="history-a-202"]').evaluate(element=>element.getBoundingClientRect().top);
  expect(Math.abs(before-after)).toBeLessThan(2);
  expect(control.historyRequests).toEqual([{id:'history-a',cursor:'history-a-202'},{id:'history-a',cursor:'history-a-202'}]);
  await older.click();await expect(dialog.locator('[data-message-id]')).toHaveCount(401);await expect(older).toHaveCount(0);
  expect(await dialog.evaluate(element=>element.scrollHeight<=element.clientHeight+1)).toBe(true);
  expect(await dialog.locator('[data-message-id]').evaluateAll(elements=>new Set(elements.map(element=>element.dataset.messageId)).size)).toBe(401);
  await dialog.locator('textarea[name="body"]').fill('Newest after 401');await dialog.locator('[data-message-form] button[type="submit"]').click();
  await expect(dialog.locator('[data-message-id="history-a-402"]')).toHaveText(/Newest after 401/);
  await expect(dialog.locator('[data-message-id="history-a-402"]')).toBeInViewport();await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
});


for(const resolution of ['during','after'])test(`an indicator refresh resolving ${resolution} older history cannot reset its messages or cursor`,async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const {control,dialog,select}=await historyFixture(page,{deferIndicatorRefresh:true});await select('history-a');
  await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
  await expect.poll(()=>control.conversationRequests.filter(id=>id==='history-a').length).toBeGreaterThanOrEqual(2);
  const older=dialog.locator('[data-load-older-messages]');control.historyGate=deferred();await older.click();
  await expect.poll(()=>control.historyRequests.length).toBe(1);await expect(older).toBeDisabled();
  const before=await dialog.locator('[data-message-id="history-a-202"]').evaluate(element=>element.getBoundingClientRect().top);
  if(resolution==='during'){
    control.indicatorGate.resolve();control.indicatorGate=null;
    await page.waitForFunction(()=>window.__historyPending===1);
  }
  control.historyGate.resolve();control.historyGate=null;
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  if(resolution==='after'){control.indicatorGate.resolve();control.indicatorGate=null;}
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  const after=await dialog.locator('[data-message-id="history-a-202"]').evaluate(element=>element.getBoundingClientRect().top);
  expect(Math.abs(before-after)).toBeLessThan(2);
  await older.click();await expect(dialog.locator('[data-message-id]')).toHaveCount(401);await expect(older).toHaveCount(0);
  expect(control.historyRequests).toEqual([{id:'history-a',cursor:'history-a-202'},{id:'history-a',cursor:'history-a-2'}]);
  expect(await dialog.locator('[data-message-id]').evaluateAll(elements=>new Set(elements.map(element=>element.dataset.messageId)).size)).toBe(401);
});

test('a fresh indicator request preserves expanded history and its older cursor',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');
  await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
  await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('[data-load-older-messages]').click();
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  await page.waitForFunction(()=>window.__historyPending===0);
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  control.messages.push({...control.messages.at(-1),id:'history-a-402',body:'New after expanded history'});
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(dialog.locator('[data-message-id]')).toHaveCount(401);
  await expect(dialog.locator('[data-message-id="history-a-402"]')).toContainText('New after expanded history');
  await dialog.locator('[data-load-older-messages]').click();
  await expect(dialog.locator('[data-message-id]')).toHaveCount(402);
  await expect(dialog.locator('[data-load-older-messages]')).toHaveCount(0);
  expect(await dialog.locator('[data-message-id]').evaluateAll(elements=>new Set(elements.map(element=>element.dataset.messageId)).size)).toBe(402);
  expect(control.historyRequests).toEqual([
    {id:'history-a',cursor:'history-a-202'},
    {id:'history-a',cursor:'history-a-401',through:true},{id:'history-a',cursor:'history-a-202'},
    {id:'history-a',cursor:'history-a-401',through:true},{id:'history-a',cursor:'history-a-202'},
    {id:'history-a',cursor:'history-a-2'}
  ]);
});

test('indicator refresh still replaces the latest page when older history was not loaded',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');
  await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
  await page.waitForFunction(()=>window.__historyPending===0);
  control.messages.pop();
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(dialog.locator('[data-message-id="history-a-401"]')).toHaveCount(0);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
  await expect(dialog.locator('[data-message-id="history-a-201"]')).toHaveCount(1);
});

test('older-history and initial conversation replies cannot replace newer navigation',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');
  control.historyGate=deferred();await dialog.locator('[data-load-older-messages]').click();await expect.poll(()=>control.historyRequests.length).toBe(1);
  await select('history-b');await expect(dialog.locator('[data-message-title]')).toHaveText('Other conversation');
  control.historyGate.resolve();control.historyGate=null;
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(1);await expect(dialog.locator('[data-message-id="history-a-2"]')).toHaveCount(0);
  control.conversationGate=deferred();await select('history-a');await select('history-b');
  await expect(dialog.locator('[data-message-title]')).toHaveText('Other conversation');control.conversationGate.resolve();control.conversationGate=null;
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(1);await expect(dialog.locator('[data-message-title]')).toHaveText('Other conversation');
  expect(control.reads.filter(id=>id==='history-a')).toHaveLength(1);
});

test('closing or signing out discards in-flight history and does not restore hidden messages',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');
  control.historyGate=deferred();await dialog.locator('[data-load-older-messages]').click();await expect.poll(()=>control.historyRequests.length).toBe(1);
  await dialog.locator('[data-messages-close]').click();control.historyGate.resolve();control.historyGate=null;
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog).not.toBeVisible();await page.locator('#top-messages').click();await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  await select('history-a');control.historyGate=deferred();await dialog.locator('[data-load-older-messages]').click();await expect.poll(()=>control.historyRequests.length).toBe(2);
  await page.evaluate(()=>{sessionStorage.removeItem('hl-access-token');sessionStorage.removeItem('hl-refresh-token');window.HydrolandAuth.syncAuthUi();document.dispatchEvent(new CustomEvent('hydroland:auth-changed'))});
  control.historyGate.resolve();control.historyGate=null;await page.waitForFunction(()=>window.__historyPending===0);await expect(dialog).not.toBeVisible();await expect(page.locator('#top-messages')).toBeHidden();await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
});

test('an in-flight send stays bound to its conversation and does not clear the next draft',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');control.sendGate=deferred();
  await dialog.locator('textarea[name="body"]').fill('Send in A');await dialog.locator('[data-message-form] button[type="submit"]').click();await expect.poll(()=>control.sends.length).toBe(1);
  await select('history-b');await expect(dialog.locator('[data-message-title]')).toHaveText('Other conversation');await dialog.locator('textarea[name="body"]').fill('Draft in B');
  control.sendGate.resolve();control.sendGate=null;
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-message-title]')).toHaveText('Other conversation');await expect(dialog.locator('textarea[name="body"]')).toHaveValue('Draft in B');expect(control.sends[0].id).toBe('history-a');
});

test('same-conversation send refresh preserves newer text and private audio drafts',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');
  const body=dialog.locator('textarea[name="body"]'),file=dialog.locator('input[name="audioFile"]');
  await dialog.locator('summary').click();await body.fill('Submitted text');await file.setInputFiles({name:'private.wav',mimeType:'audio/wav',buffer:privateWav()});await dialog.locator('[name=audioConsent]').check();
  control.sendGate=deferred();await dialog.locator('[data-message-form] button[type="submit"]').click();await expect.poll(()=>control.sends.length).toBe(1);await body.fill('Next text draft');
  control.sendGate.resolve();control.sendGate=null;await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-message-id="history-a-402"]')).toHaveText(/Submitted text/);await expect(body).toHaveValue('Next text draft');await expect(dialog.locator('[data-audio-preview]')).toBeVisible();await expect(dialog.locator('[name=audioConsent]')).toBeChecked();
  await dialog.locator('[data-send-voice]').click();await expect.poll(()=>control.sends.length).toBe(2);await page.waitForFunction(()=>window.__historyPending===0);
  expect(control.sends[1].body.mimeType).toBe('audio/wav');expect(Buffer.from(control.sends[1].body.base64,'base64')).toEqual(privateWav());expect(control.sends[1].body.consent).toBe(true);
  await expect(body).toHaveValue('Next text draft');await expect(dialog.locator('[data-audio-preview]')).toBeHidden();await expect(dialog.locator('[name=audioConsent]')).not.toBeChecked();await expect(dialog.locator('[data-message-id="history-a-403"]')).toContainText('تحميل الصوت الخاص');
  control.conversationGate=deferred();const requests=control.conversationRequests.length;await select('history-a');await select('history-a');await expect.poll(()=>control.conversationRequests.length).toBe(requests+2);control.conversationGate.resolve();control.conversationGate=null;await page.waitForFunction(()=>window.__historyPending===0);await expect(body).toHaveValue('Next text draft');
});

test('pending microphone permission is cancelled by discard and never leaves a stale stream running',async({page})=>{
  const {dialog,select}=await historyFixture(page);await select('history-a');
  // Exercise discard after conversation, read, indicator and policy setup settles.
  await expect(dialog.locator('[data-message-title]')).toHaveText('Long conversation');
  await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('summary').click();
  await page.evaluate(()=>{window.audioStops=0;window.audioRequests=0;Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:()=>{window.audioRequests++;return new Promise(resolve=>window.finishAudioPermission=()=>resolve({getTracks:()=>[{stop:()=>window.audioStops++}]}))}}})});
  await dialog.locator('[data-record-voice]').click();await expect.poll(()=>page.evaluate(()=>window.audioRequests)).toBe(1);await expect(dialog.locator('[data-record-voice]')).toBeDisabled();
  await dialog.locator('[data-discard-voice]').click();await page.evaluate(()=>window.finishAudioPermission());await expect.poll(()=>page.evaluate(()=>window.audioStops)).toBe(1);await expect(dialog.locator('[data-stop-voice]')).toBeDisabled();await expect(dialog.locator('[data-audio-preview]')).toBeHidden();
});

test('private recording captures PCM, requires consent and clears on session loss',async({page})=>{
  const {dialog,select}=await historyFixture(page);await select('history-a');
  // Conversation rendering precedes read/indicator/policy initialization.
  // Start this PCM recording exercise after those setup requests settle.
  await expect(dialog.locator('[data-message-title]')).toHaveText('Long conversation');
  await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('summary').click();
  await page.evaluate(()=>{window.audioStops=0;window.audioClosed=0;Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop:()=>window.audioStops++}]})}});window.AudioContext=class{sampleRate=48000;destination={};async resume(){}createMediaStreamSource(){return{connect(){},disconnect(){}}}createScriptProcessor(){window.audioProcessor={connect(){},disconnect(){},onaudioprocess:null};return window.audioProcessor}async close(){window.audioClosed++}}});
  await dialog.locator('[data-record-voice]').click();await expect(dialog.locator('[data-stop-voice]')).toBeEnabled();await page.evaluate(()=>window.audioProcessor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(48000).fill(.25)}}));await dialog.locator('[data-stop-voice]').click();await expect(dialog.locator('[data-audio-preview]')).toBeVisible();await expect.poll(()=>page.evaluate(()=>window.audioStops)).toBe(1);
  await dialog.locator('[data-send-voice]').click();await expect(dialog.locator('[data-message-status]')).toContainText('راجع الصوت');
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('hydroland:session-cleared')));await expect(dialog).not.toBeVisible();await expect(dialog.locator('[data-audio-preview]')).not.toHaveAttribute('src');
});

test('account transitions clear cached sidebar previews even when the new list fails',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');await expect(dialog.locator('[data-conversation-id="history-a"]')).toContainText('History message 401');
  control.listError=true;
  await page.evaluate(()=>{sessionStorage.setItem('hl-access-token','another-account-access');sessionStorage.setItem('hl-refresh-token','another-account-refresh');document.dispatchEvent(new CustomEvent('hydroland:auth-changed'))});
  await expect(dialog.locator('[data-conversation-items]')).not.toContainText('Long conversation');await expect(dialog.locator('[data-conversation-items]')).not.toContainText('History message 401');await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  await page.waitForFunction(()=>window.__historyPending===0);await dialog.locator('[data-messages-close]').click();await page.locator('#top-messages').click();
  await expect(dialog.locator('[data-conversation-id]')).toHaveCount(0);await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
});


test('private audio is default-off and source suspension stops capture while preserving existing playback',async({page})=>{
  const {control,dialog,select}=await historyFixture(page,{audioActive:false});Object.assign(control.messages.at(-1),{kind:'VOICE',privateAudio:true,body:null,durationSec:1});await select('history-a');await dialog.locator('summary').click();await expect(dialog.locator('[data-audio-policy]')).toContainText('يلزم اعتماد');await expect(dialog.locator('[data-record-voice]')).toBeDisabled();await expect(dialog.locator('[name=audioFile]')).toBeDisabled();await expect(dialog.locator('[data-send-voice]')).toBeDisabled();
  await page.evaluate(()=>{window.audioRequests=0;window.audioStops=0;Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:()=>{window.audioRequests++;return new Promise(resolve=>window.finishAudioPermission=()=>resolve({getTracks:()=>[{stop:()=>window.audioStops++}]}))}}});window.AudioContext=class{async resume(){}}});
  await dialog.locator('[data-record-voice]').dispatchEvent('click');expect(await page.evaluate(()=>window.audioRequests)).toBe(0);expect(control.sends).toHaveLength(0);
  const oldAudio=dialog.locator('[data-message-id=history-a-401] audio');await dialog.locator('[data-message-id=history-a-401]').getByRole('button',{name:'تحميل الصوت الخاص'}).click();await expect(oldAudio).toHaveAttribute('src',/^blob:/);
  control.audioActive=true;await page.evaluate(()=>window.HydrolandMessages.refreshAudioPolicy());await expect(dialog.locator('[data-record-voice]')).toBeEnabled();await dialog.locator('[data-record-voice]').click();await expect.poll(()=>page.evaluate(()=>window.audioRequests)).toBe(1);
  control.audioActive=false;await page.evaluate(()=>window.HydrolandMessages.refreshAudioPolicy());await page.evaluate(()=>window.finishAudioPermission());await expect.poll(()=>page.evaluate(()=>window.audioStops)).toBe(1);await expect(dialog.locator('[data-record-voice]')).toBeDisabled();await expect(dialog.locator('[data-audio-preview]')).toBeHidden();
  await dialog.locator('textarea[name="body"]').fill('Text remains available');await dialog.locator('[data-message-form] button[type="submit"]').click();await expect.poll(()=>control.sends.length).toBe(1);expect(control.sends[0].body.kind).toBe('TEXT');
});

test('a stale audio-policy response cannot re-enable upload after an account change',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');await dialog.locator('summary').click();control.audioPolicyGate=deferred();await page.evaluate(()=>{void window.HydrolandMessages.refreshAudioPolicy()});
  await page.evaluate(()=>{sessionStorage.setItem('hl-access-token','new-account');sessionStorage.setItem('hl-refresh-token','new-refresh');document.dispatchEvent(new CustomEvent('hydroland:auth-changed'))});control.audioActive=false;control.audioPolicyGate.resolve();control.audioPolicyGate=null;await page.waitForFunction(()=>window.__historyPending===0);await expect(dialog.locator('[data-record-voice]')).toBeDisabled();await expect(dialog.locator('[name=audioFile]')).toBeDisabled();
});

test('indicator refresh overlapping the final history request preserves all loaded messages',async({page},testInfo)=>{
  await page.setViewportSize({width:390,height:844});
  const {control,dialog,select}=await historyFixture(page);
  // Keep only synthetic event names, request kinds and application line numbers.
  await page.evaluate(()=>{
    const trace=[];
    const mark=kind=>trace.push({kind,ms:Math.round(performance.now())});
    window.__historyTrace=trace;
    for(const event of ['visibilitychange','hydroland:profile-data-ready','hydroland:auth-changed']){
      document.addEventListener(event,()=>mark(event),true);
    }
    const fetch=window.HydrolandAuth.authorizedFetch;
    window.HydrolandAuth.authorizedFetch=function(path,...args){
      if(path==='/messages/conversations'||path==='/messages/conversations/history-a'){
        const frames=(new Error().stack||'').split('\n').flatMap(line=>{
          const match=line.match(/hydroland-messages\.js(?:\?[^:\s]*)?:(\d+):(\d+)/);
          return match?[match[1]+':'+match[2]]:[];
        });
        trace.push({kind:path.endsWith('history-a')?'thread':'list',ms:Math.round(performance.now()),frames});
      }
      return fetch.call(this,path,...args);
    };
  });
  await select('history-a');
  await expect.poll(()=>control.conversationRequests.length).toBeGreaterThanOrEqual(2);
  await page.waitForFunction(()=>window.__historyPending===0);

  const older=dialog.locator('[data-load-older-messages]');
  const visibleMessages=dialog.locator('[data-message-id]');
  await older.click();
  await expect(visibleMessages).toHaveCount(400);

  const previousRequests=control.conversationRequests.length;
  const refreshGate=deferred();
  control.conversationGate=refreshGate;
  await page.evaluate(()=>{window.__historyTrace.push({kind:'explicit refresh',ms:Math.round(performance.now())});window.historyRefreshDone=window.HydrolandMessages.refreshIndicators()});
  try{
    await expect.poll(()=>control.conversationRequests.length).toBe(previousRequests+1);
  }catch(error){
    const events=await page.evaluate(()=>window.__historyTrace);
    const evidence=JSON.stringify({previousRequests,observedRequests:control.conversationRequests.length,events});
    console.log('Message refresh origins:',evidence);
    await testInfo.attach('message-refresh-origins',{body:evidence,contentType:'application/json'});
    throw error;
  }

  const finalPageGate=deferred();
  control.historyGate=finalPageGate;
  await older.click();
  await expect.poll(()=>control.historyRequests.map(request=>request.cursor)).toEqual(['history-a-202','history-a-2']);
  refreshGate.resolve();
  control.conversationGate=null;
  await page.evaluate(()=>window.historyRefreshDone);
  await expect(visibleMessages).toHaveCount(400);
  await expect(older).toBeDisabled();

  finalPageGate.resolve();
  control.historyGate=null;
  await expect(visibleMessages).toHaveCount(401);
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(visibleMessages).toHaveCount(401);
  await expect(older).toHaveCount(0);
  expect(await visibleMessages.evaluateAll(messages=>new Set(messages.map(m=>m.dataset.messageId)).size)).toBe(401);
});

test('conversation removal clears the open thread and its sidebar preview',async({page})=>{
  const {dialog,select,control}=await historyFixture(page);
  await select('history-a');
  await expect.poll(()=>control.conversationRequests.length).toBeGreaterThanOrEqual(2);
  await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('[data-load-older-messages]').click();
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  await page.route(/\/api\/v1\/messages\/conversations\/history-a$/,route=>json(route,{message:'Conversation unavailable'},404));
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  await expect(dialog.locator('[data-conversation-id="history-a"]')).toHaveCount(0);
  await expect(dialog.locator('[data-conversation-id="history-b"]')).toBeVisible();
});

for(const denial of [403,404])for(const navigation of ['another thread','closed dialog'])test('a delayed thread denial removes its preview after navigation ('+navigation+', '+denial+')',async({page})=>{
  const {dialog,select}=await historyFixture(page);
  await select('history-a');await page.waitForFunction(()=>window.__historyPending===0);
  const gate=deferred();let started=false;
  await page.route(/\/api\/v1\/messages\/conversations\/history-a\/messages\?before=/,async route=>{
    started=true;await gate.promise;return json(route,{message:'Conversation access unavailable'},denial);
  });
  await dialog.locator('[data-load-older-messages]').click();await expect.poll(()=>started).toBe(true);
  if(navigation==='another thread'){
    await select('history-b');await expect(dialog.locator('[data-message-id="history-b-900"]')).toBeVisible();
    await page.waitForFunction(()=>window.__historyPending===1);
    await dialog.locator('textarea[name=body]').fill('Authorized thread B draft');
  }else await dialog.locator('[data-messages-close]').click();
  gate.resolve();await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-conversation-id="history-a"]')).toHaveCount(0);
  await expect(dialog.locator('[data-conversation-items]')).not.toContainText('History message 401');
  await expect(dialog.locator('[data-conversation-id="history-b"]')).toHaveCount(1);
  if(navigation==='another thread'){
    await expect(dialog.locator('[data-message-id="history-b-900"]')).toBeVisible();
    await expect(dialog.locator('textarea[name=body]')).toHaveValue('Authorized thread B draft');
  }else{
    await expect(dialog).not.toBeVisible();await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  }
});

for(const operation of ['read','withdraw'])test('a withdrawal observed after navigation redacts the previous preview and fences stale lists ('+operation+')',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);
  if(operation==='withdraw')control.messages.at(-1).senderAccountId='history-owner';
  await select('history-a');await page.waitForFunction(()=>window.__historyPending===0);
  const gate=deferred();let started=false;
  const pattern=operation==='read'?/\/api\/v1\/messages\/conversations\/history-a$/:/\/api\/v1\/messages\/conversations\/history-a\/messages\/history-a-401\/withdraw$/;
  await page.route(pattern,async route=>{
    started=true;await gate.promise;
    return json(route,operation==='withdraw'?{hiddenForEveryone:true}:{messages:[{...control.messages.at(-1),withdrawnAt:'2026-12-04T00:00:00Z',body:null,mediaUrl:null,privateAudio:false}]});
  });
  if(operation==='read')await page.evaluate(()=>{window.lateThreadRefresh=window.HydrolandMessages.refreshIndicators()});
  else{
    page.once('dialog',prompt=>prompt.accept());
    await dialog.locator('[data-message-id="history-a-401"]').getByRole('button',{name:'حذف رسالتي للطرفين'}).click();
  }
  await expect.poll(()=>started).toBe(true);
  await select('history-b');await expect(dialog.locator('[data-message-id="history-b-900"]')).toBeVisible();
  await page.waitForFunction(()=>window.__historyPending===1);
  await dialog.locator('textarea[name=body]').fill('Authorized thread B draft');
  gate.resolve();await page.waitForFunction(()=>window.__historyPending===0);
  const previous=dialog.locator('[data-conversation-id="history-a"]');
  await expect(previous).toContainText('رسالة محذوفة');await expect(previous).not.toContainText('History message 401');
  await expect(dialog.locator('[data-message-id="history-b-900"]')).toBeVisible();
  await expect(dialog.locator('textarea[name=body]')).toHaveValue('Authorized thread B draft');
  // A stale but authorized list must not restore the already observed withdrawal.
  await page.evaluate(()=>window.HydrolandMessages.reload());
  await expect(previous).toContainText('رسالة محذوفة');await expect(previous).not.toContainText('History message 401');
});

test('a background withdrawal stays redacted when the closed dialog reopens during a list outage',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);
  await select('history-a');await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('[data-messages-close]').click();await expect(dialog).not.toBeVisible();
  Object.assign(control.messages.at(-1),{withdrawnAt:'2026-12-04T00:00:00Z',body:null,mediaUrl:null,privateAudio:false});
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  const preview=dialog.locator('[data-conversation-id="history-a"]');
  await expect(preview).toContainText('رسالة محذوفة');await expect(preview).not.toContainText('History message 401');
  control.listError=503;await page.locator('#top-messages').click();await expect(dialog).toBeVisible();
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(preview).toContainText('رسالة محذوفة');await expect(preview).not.toContainText('History message 401');
});

for(const switchSession of [false,true])test('a superseded successful list contributes withdrawals only within its authority session (switch='+switchSession+')',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);
  await select('history-a');await page.waitForFunction(()=>window.__historyPending===0);
  const gate=deferred();let started=0;
  const stale=[{id:'history-a',title:'STALE LIST TITLE',participants:[],latestMessage:{...control.messages.at(-1),withdrawnAt:'2026-12-04T00:00:00Z',body:null,mediaUrl:null,privateAudio:false}}];
  await page.route(/\/api\/v1\/messages\/conversations$/,async route=>{
    const index=started++;
    if(index===0){await gate.promise;return json(route,stale)}
    if(index===1)return json(route,{message:'List temporarily unavailable'},503);
    return route.fallback();
  });
  await page.evaluate(()=>{window.lateWithdrawnList=window.HydrolandMessages.reload()});await expect.poll(()=>started).toBe(1);
  await page.evaluate(()=>window.HydrolandMessages.reload());await expect.poll(()=>started).toBe(2);
  if(switchSession){
    await page.evaluate(()=>{sessionStorage.setItem('hl-access-token','new-session-access');sessionStorage.setItem('hl-refresh-token','new-session-refresh');document.dispatchEvent(new CustomEvent('hydroland:auth-changed'))});
    await expect(dialog.locator('[data-conversation-id="history-a"]')).toContainText('History message 401');
    await select('history-a');await expect(dialog.locator('[data-message-id="history-a-401"]')).toBeVisible();
    await page.waitForFunction(()=>window.__historyPending===1);
  }
  gate.resolve();await page.evaluate(()=>window.lateWithdrawnList);
  const preview=dialog.locator('[data-conversation-id="history-a"]'),message=dialog.locator('[data-message-id="history-a-401"]');
  await expect(preview).not.toContainText('STALE LIST TITLE');
  if(switchSession){
    await expect(preview).toContainText('History message 401');await expect(message).toContainText('History message 401');
    await expect(preview).not.toContainText('رسالة محذوفة');
  }else{
    await expect(preview).toContainText('رسالة محذوفة');await expect(message).toContainText('رسالة محذوفة');
    await expect(preview).not.toContainText('History message 401');await expect(message).not.toContainText('History message 401');
  }
});


test('list authorization denial clears cached conversation history while a transient failure retains it',async({page})=>{
  const {dialog,select,control}=await historyFixture(page);
  await select('history-a');
  await expect.poll(()=>control.conversationRequests.length).toBeGreaterThanOrEqual(2);
  await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('[data-load-older-messages]').click();
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  control.listError=503;
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  await expect(dialog.locator('[data-conversation-id]')).toHaveCount(2);
  control.historyGate=deferred();
  await dialog.locator('[data-load-older-messages]').click();
  await expect.poll(()=>control.historyRequests.length).toBe(2);
  control.listError=403;
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  await expect(dialog.locator('[data-conversation-id]')).toHaveCount(0);
  control.historyGate.resolve();control.historyGate=null;
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  await expect(dialog.locator('[data-conversation-id]')).toHaveCount(0);
  control.listError=false;
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(dialog.locator('[data-conversation-id]')).toHaveCount(2);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
});

test('a disjoint latest page keeps the expanded history until the reader chooses the latest messages',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const {dialog,select,control}=await historyFixture(page);
  await select('history-a');
  const older=dialog.locator('[data-load-older-messages]');
  const items=dialog.locator('[data-message-id]');
  await older.click();
  await expect(items).toHaveCount(400);
  await older.click();
  await expect(items).toHaveCount(401);
  const anchor=dialog.locator('[data-message-id="history-a-202"]');
  await anchor.scrollIntoViewIfNeeded();
  const before=await anchor.evaluate(el=>el.getBoundingClientRect().top);
  const last=control.messages.at(-1);
  for(let n=402;n<=602;n++)control.messages.push({...last,id:'history-a-'+n,body:'History message '+n});
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(items).toHaveCount(401);
  expect(Math.abs(before-await anchor.evaluate(el=>el.getBoundingClientRect().top))).toBeLessThan(2);
  await dialog.locator('[data-show-latest-messages]').click();
  await expect(items).toHaveCount(200);
  await expect(dialog.locator('[data-message-id="history-a-602"]')).toBeVisible();
  for(const count of [400,600,602]){
    await older.click();
    await expect(items).toHaveCount(count);
  }
  expect(await items.evaluateAll(rows=>new Set(rows.map(row=>row.dataset.messageId)).size)).toBe(602);
});


for(const denial of [403,404])test('thread denial fences a pending stale list response ('+denial+')',async({page},testInfo)=>{
  const {dialog,select,control}=await historyFixture(page);
  await select('history-a');
  await expect.poll(()=>control.conversationRequests.length).toBeGreaterThanOrEqual(2);
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-conversation-id="history-a"]')).toContainText('History message 401');
  // Record only synthetic request kinds, event names and source line numbers.
  await page.evaluate(()=>{
    const trace=[];
    let requestId=0;
    window.__denialListTrace=trace;
    for(const event of ['visibilitychange','hydroland:profile-data-ready','hydroland:auth-changed']){
      document.addEventListener(event,()=>trace.push({kind:event,ms:Math.round(performance.now())}),true);
    }
    const fetch=window.HydrolandAuth.authorizedFetch;
    window.HydrolandAuth.authorizedFetch=function(path,...args){
      if(path==='/messages/conversations'){
        const frames=(new Error().stack||'').split('\n').flatMap(line=>{
          const match=line.match(/hydroland-messages\.js(?:\?[^:\s]*)?:(\d+):(\d+)/);
          return match?[match[1]+':'+match[2]]:[];
        });
        const entry={kind:'list',id:++requestId,ms:Math.round(performance.now()),frames,consumed:false};
        trace.push(entry);
        return fetch.call(this,path,...args).then(response=>{
          entry.status=response.status;
          const read=response.json.bind(response);
          response.json=async()=>{try{return await read()}finally{entry.consumed=true}};
          return response;
        });
      }
      return fetch.call(this,path,...args);
    };
  });
  const gate=deferred();
  let phase='before-denial';
  const listRequests=[];
  let pendingAtDenial;
  const listPattern=/\/api\/v1\/messages\/conversations$/;
  const delayedList=async route=>{
    const request={id:listRequests.length+1,phase,status:phase==='before-denial'?200:503,done:deferred(),fulfilled:false};
    listRequests.push(request);
    const stale=[
      {id:'history-a',title:'Long conversation',participants:[],latestMessage:{kind:'TEXT',body:'STALE PRIVATE PREVIEW'}},
      {id:'history-b',title:'Other conversation',participants:[]}
    ];
    if(request.phase==='before-denial')await gate.promise;
    await json(route,request.phase==='before-denial'?stale:{message:'List temporarily unavailable'},request.status);
    request.fulfilled=true;request.done.resolve();
  };
  await page.route(listPattern,delayedList);
  try{
    await page.evaluate(()=>{
      window.__denialListTrace.push({kind:'explicit reload',ms:Math.round(performance.now())});
      window.staleListDone=window.HydrolandMessages.reload();
      // Profile hydration legitimately refreshes the list too. Exercise that
      // overlap deliberately, including any additional startup refreshes.
      document.dispatchEvent(new CustomEvent('hydroland:profile-data-ready'));
    });
    await expect.poll(()=>listRequests.filter(request=>request.phase==='before-denial').length).toBeGreaterThanOrEqual(2);
    pendingAtDenial={
      routeIds:listRequests.map(request=>request.id),
      clientIds:await page.evaluate(()=>window.__denialListTrace.filter(entry=>entry.kind==='list').map(entry=>entry.id)),
    };
    expect(pendingAtDenial.routeIds.length).toBe(pendingAtDenial.clientIds.length);
    const threadPattern=/\/api\/v1\/messages\/conversations\/history-a$/;
    const deniedThread=route=>{phase='after-denial';return json(route,{message:'Conversation unavailable'},denial)};
    await page.route(threadPattern,deniedThread);
    await select('history-a');
    await expect(dialog.locator('[data-conversation-id="history-a"]')).toHaveCount(0);
    await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
    await expect(dialog.locator('[data-conversation-id="history-b"]')).toBeVisible();
    gate.resolve();
    await Promise.all(listRequests.filter(request=>request.phase==='before-denial').map(request=>request.done.promise));
    await page.evaluate(()=>window.staleListDone);
    await page.waitForFunction(()=>window.__historyPending===0&&window.__denialListTrace.filter(entry=>entry.kind==='list').every(entry=>entry.consumed));
    await expect(dialog.locator('[data-conversation-id="history-a"]')).toHaveCount(0);
    await expect(dialog.locator('[data-conversation-items]')).not.toContainText('STALE PRIVATE PREVIEW');
    await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
    // A later list request increments listRevision even if it returns503 and
    // could hide a missing thread-denial fence. At this checkpoint every old
    // body is consumed, and no newer list may have helped enforce these checks.
    const consumed=await page.evaluate(()=>window.__denialListTrace.filter(entry=>entry.kind==='list').map(entry=>({id:entry.id,consumed:entry.consumed})));
    expect(consumed.map(entry=>entry.id)).toEqual(pendingAtDenial.clientIds);
    expect(consumed.every(entry=>entry.consumed)).toBe(true);
    expect(listRequests.map(request=>request.id)).toEqual(pendingAtDenial.routeIds);
    expect(listRequests.every(request=>request.phase==='before-denial'&&request.fulfilled)).toBe(true);
    // A newly authorized 200 could legitimately restore access. Keep later
    // refreshes transient until the explicit recovery phase below instead.
    await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
    const laterRequests=listRequests.filter(request=>request.phase==='after-denial');
    expect(laterRequests.length).toBeGreaterThanOrEqual(1);
    expect(laterRequests.every(request=>request.status===503&&request.fulfilled)).toBe(true);
    await expect(dialog.locator('[data-conversation-id="history-a"]')).toHaveCount(0);
    await expect(dialog.locator('[data-conversation-id="history-b"]')).toBeVisible();
    await page.unroute(listPattern,delayedList);
    await page.unroute(threadPattern,deniedThread);
    await page.evaluate(()=>window.HydrolandMessages.reload());
    await expect(dialog.locator('[data-conversation-id="history-a"]')).toContainText('History message 401');
    await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  }finally{
    gate.resolve();
    const events=await page.evaluate(()=>window.__denialListTrace).catch(()=>[]);
    const initialization=await page.evaluate(()=>window.__historyProfileStartup).catch(()=>null);
    const requests=listRequests.map(({id,phase,status,fulfilled})=>({id,phase,status,fulfilled}));
    await testInfo.attach('denial-list-refresh-origins',{body:JSON.stringify({denial,initialization,pendingAtDenial,requests,events}),contentType:'application/json'});
  }
});


for(const denial of [401,403,404])test('list denial fences another list already pending at denial ('+denial+')',async({page})=>{
  const {dialog,select,control}=await historyFixture(page);
  await select('history-a');
  await expect.poll(()=>control.conversationRequests.length).toBeGreaterThanOrEqual(2);
  await page.waitForFunction(()=>window.__historyPending===0);
  await expect(dialog.locator('[data-conversation-id]')).toHaveCount(2);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
  const stale=[
    {id:'history-a',title:'Long conversation',participants:[],latestMessage:{kind:'TEXT',body:'STALE PRIVATE PREVIEW'}},
    {id:'history-b',title:'Other conversation',participants:[]}
  ];
  const listPattern=/\/api\/v1\/messages\/conversations$/;
  const gates=[deferred(),deferred()];
  let started=0;
  const concurrentList=async route=>{
    const index=started++;
    if(index>1)return json(route,{message:'Unexpected concurrent list'},503);
    await gates[index].promise;
    return index===0?json(route,{message:'List unavailable'},denial):json(route,stale);
  };
  // The real auth client may consume a 401 while refreshing the session.
  // Inject that status at the message-client response boundary to exercise its
  // fail-closed behavior separately; 403 exercises the intercepted HTTP path.
  if(denial===401){
    await page.evaluate(stale=>{
      const original=window.HydrolandAuth.authorizedFetch;
      window.__listBoundary={original,release:[]};
      window.HydrolandAuth.authorizedFetch=(path,...args)=>{
        if(path!=='/messages/conversations')return original(path,...args);
        const index=window.__listBoundary.release.length;
        if(index>1)return Promise.resolve(new Response('{}',{status:503}));
        return new Promise(resolve=>{
          window.__listBoundary.release.push(()=>resolve(new Response(JSON.stringify(index===0?{message:'List unavailable'}:stale),{status:index===0?401:200})));
        });
      };
    },stale);
  }else await page.route(listPattern,concurrentList);
  const startedCount=()=>denial===401?page.evaluate(()=>window.__listBoundary.release.length):started;
  const release=async index=>{
    if(denial===401)await page.evaluate(i=>window.__listBoundary.release[i](),index);
    else gates[index].resolve();
  };
  try{
    await page.evaluate(()=>{window.firstDeniedList=window.HydrolandMessages.reload()});
    await expect.poll(startedCount).toBe(1);
    await page.evaluate(()=>{window.secondPendingList=window.HydrolandMessages.reload()});
    await expect.poll(startedCount).toBe(2);
    await release(0);
    await page.evaluate(()=>window.firstDeniedList);
    await expect(dialog.locator('[data-conversation-id]')).toHaveCount(0);
    await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
    await release(1);
    await page.evaluate(()=>window.secondPendingList);
    await expect(dialog.locator('[data-conversation-id]')).toHaveCount(0);
    await expect(dialog.locator('[data-conversation-items]')).not.toContainText('STALE PRIVATE PREVIEW');
    await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  }finally{
    if(denial===401)await page.evaluate(()=>{
      window.__listBoundary.release.forEach(resolve=>resolve());
      window.HydrolandAuth.authorizedFetch=window.__listBoundary.original;
    });
    else{
      gates.forEach(gate=>gate.resolve());
      await page.unroute(listPattern,concurrentList);
    }
  }
  await page.evaluate(()=>window.HydrolandMessages.reload());
  await expect(dialog.locator('[data-conversation-id="history-a"]')).toContainText('History message 401');
  await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
});

test('conversation list refresh preserves keyboard focus or returns it to Close',async({page})=>{
  const {dialog}=await historyFixture(page);
  const first=dialog.locator('[data-conversation-id="history-a"]');
  const second=dialog.locator('[data-conversation-id="history-b"]');
  const close=dialog.locator('[data-messages-close]');
  await first.focus();
  await page.keyboard.press('Tab');
  await expect(second).toBeFocused();
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(second).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(first).toBeFocused();
  await page.evaluate(()=>window.HydrolandMessages.reload());
  await expect(first).toBeFocused();
  await page.route(/\/api\/v1\/messages\/conversations$/,route=>json(route,[]));
  await page.evaluate(()=>window.HydrolandMessages.reload());
  await expect(close).toBeFocused();
  await expect(dialog.locator('[data-conversation-id]')).toHaveCount(0);
  await page.evaluate(()=>window.HydrolandMessages.reload());
  await expect(close).toBeFocused();
});

test('expanded history revalidates withdrawn text and private audio outside the latest page',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);
  Object.assign(control.messages[5],{kind:'VOICE',body:null,privateAudio:true,mediaUrl:null,durationSec:1});
  await select('history-a');await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('[data-load-older-messages]').click();
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  const text=dialog.locator('[data-message-id="history-a-5"]'),voice=dialog.locator('[data-message-id="history-a-6"]');
  await expect(text).toContainText('History message 5');
  await voice.getByRole('button',{name:'تحميل الصوت الخاص'}).click();
  await expect(voice.locator('audio')).toHaveAttribute('src',/^blob:/);
  await page.evaluate(()=>{window.revokedAudioUrls=[];const revoke=URL.revokeObjectURL;URL.revokeObjectURL=url=>{window.revokedAudioUrls.push(url);return revoke.call(URL,url)}});
  for(const index of [4,5])Object.assign(control.messages[index],{withdrawnAt:'2026-12-04T00:00:00Z',kind:'TEXT',body:null,mediaUrl:null,privateAudio:false,durationSec:null});
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(text).toContainText('رسالة محذوفة');await expect(text).not.toContainText('History message 5');
  await expect(voice).toContainText('رسالة محذوفة');await expect(voice.locator('audio')).toHaveCount(0);
  expect(await page.evaluate(()=>window.revokedAudioUrls.length)).toBeGreaterThan(0);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  await dialog.locator('[data-load-older-messages]').click();await expect(dialog.locator('[data-message-id]')).toHaveCount(401);
});

test('an observed withdrawal wins over an older latest-page reply and a later transient history failure',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);
  Object.assign(control.messages[320],{kind:'VOICE',body:null,privateAudio:true,mediaUrl:null,durationSec:1});
  await select('history-a');
  await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('[data-load-older-messages]').click();await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  const audio=dialog.locator('[data-message-id="history-a-321"] audio');
  await dialog.locator('[data-message-id="history-a-321"]').getByRole('button',{name:'تحميل الصوت الخاص'}).click();
  await expect(audio).toHaveAttribute('src',/^blob:/);
  await page.evaluate(()=>{window.retainedWithdrawnAudio=document.querySelector('[data-message-id="history-a-321"] audio')});
  const gate=deferred();
  control.onHistoryRequest=({through})=>{
    if(through)for(const index of [319,320])Object.assign(control.messages[index],{withdrawnAt:'2026-12-04T00:00:00Z',body:null,privateAudio:false,mediaUrl:null,kind:'TEXT'});
    else{control.historyError=503;control.historyGate=gate}
  };
  await page.evaluate(()=>{window.refreshWithWithdrawal=window.HydrolandMessages.refreshIndicators()});
  await expect.poll(()=>control.historyRequests.length).toBe(3);
  const target=dialog.locator('[data-message-id="history-a-320"]');
  // The second page is still pending: known withdrawn content must already be gone.
  await expect(target).toContainText('رسالة محذوفة');await expect(target).not.toContainText('History message 320');
  await expect(audio).toHaveCount(0);
  expect(await page.evaluate(()=>({paused:window.retainedWithdrawnAudio.paused,src:window.retainedWithdrawnAudio.getAttribute('src')}))).toEqual({paused:true,src:null});
  await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  gate.resolve();await page.evaluate(()=>window.refreshWithWithdrawal);
  control.historyError=false;control.historyGate=null;control.onHistoryRequest=null;
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(target).toContainText('رسالة محذوفة');await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
});

for(const removed of [2,401])test('a purged loaded-history anchor discards the unverifiable range ('+removed+')',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');
  await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('[data-load-older-messages]').click();await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  control.messages.splice(control.messages.findIndex(message=>message.id==='history-a-'+removed),1);
  await page.evaluate(()=>window.HydrolandMessages.refreshIndicators());
  await expect(dialog.locator('[data-message-id="history-a-'+removed+'"]').first()).toHaveCount(0);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
  await expect(dialog.locator('[data-message-status]')).toContainText('تغير سجل الرسائل');
});

for(const expanded of [false,true])test('loading older messages with a purged cursor clears the old range before recovery (expanded='+expanded+')',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');
  await page.waitForFunction(()=>window.__historyPending===0);
  if(expanded){await dialog.locator('[data-load-older-messages]').click();await expect(dialog.locator('[data-message-id]')).toHaveCount(400)}
  const cursor=expanded?'history-a-2':'history-a-202';
  control.messages.splice(control.messages.findIndex(message=>message.id===cursor),1);
  await dialog.locator('textarea[name=body]').fill('Same conversation recovery draft');
  const gate=deferred();control.conversationGate=gate;
  await dialog.locator('[data-load-older-messages]').click();
  await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  control.conversationGate=null;gate.resolve();
  await expect(dialog.locator('[data-message-id]')).toHaveCount(200);
  await expect(dialog.locator('[data-message-id="'+cursor+'"]').first()).toHaveCount(0);
  await expect(dialog.locator('[data-message-status]')).toContainText('تغير سجل الرسائل');
  await expect(dialog.locator('textarea[name=body]')).toHaveValue('Same conversation recovery draft');
});

for(const event of ['role-changed','portal-role-revoked','portal-cleared','profile-data-ready'])test('authority change clears drafts and fences an in-flight history revalidation ('+event+')',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);await select('history-a');
  await page.waitForFunction(()=>window.__historyPending===0);
  await dialog.locator('[data-load-older-messages]').click();await expect(dialog.locator('[data-message-id]')).toHaveCount(400);
  await dialog.locator('textarea[name=body]').fill('Previous authority draft');
  control.historyGate=deferred();
  await page.evaluate(()=>{window.pendingHistoryRefresh=window.HydrolandMessages.refreshIndicators()});
  await expect.poll(()=>control.historyRequests.some(request=>request.through)).toBe(true);
  control.listError=503;
  await page.evaluate(event=>{
    if(event==='profile-data-ready'){
      const data=window.HydrolandProfileData;
      window.HydrolandProfileData={...data,profile:{...data.profile,roles:[{role:'CENTER_OWNER',status:'SUSPENDED'}],memberships:[{organizationId:'changed-center',status:'SUSPENDED'}]}};
    }
    document.dispatchEvent(new CustomEvent('hydroland:'+event,{detail:{role:'center'}}));
  },event);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  await expect(dialog.locator('[data-conversation-id]')).toHaveCount(0);
  await expect(dialog.locator('textarea[name=body]')).toHaveValue('');
  control.historyGate.resolve();control.historyGate=null;
  await page.evaluate(()=>window.pendingHistoryRefresh);
  await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  await expect(dialog.locator('[data-conversation-id]')).toHaveCount(0);
});

for(const denial of [403,404])for(const operation of ['send','read','audio-download','audio-upload','withdraw'])test('denied message action clears the selected thread ('+operation+', '+denial+')',async({page})=>{
  const {control,dialog,select}=await historyFixture(page);
  if(operation==='audio-download')Object.assign(control.messages.at(-1),{kind:'VOICE',body:null,privateAudio:true,mediaUrl:null,durationSec:1});
  if(operation==='withdraw')control.messages.at(-1).senderAccountId='history-owner';
  await select('history-a');await page.waitForFunction(()=>window.__historyPending===0);
  const pattern=operation==='read'?/\/conversations\/history-a\/read$/:
    operation==='send'?/\/conversations\/history-a\/messages$/:
    operation==='audio-download'?/\/conversations\/history-a\/messages\/history-a-401\/audio$/:
    operation==='audio-upload'?/\/conversations\/history-a\/audio$/:
    /\/conversations\/history-a\/messages\/history-a-401\/withdraw$/;
  await page.route(pattern,route=>json(route,{message:'Conversation access unavailable'},denial));
  if(operation==='send'){
    await dialog.locator('textarea[name=body]').fill('Denied send');await dialog.locator('[data-message-form] button[type=submit]').click();
  }else if(operation==='read')await select('history-a');
  else if(operation==='audio-download')await dialog.locator('[data-message-id="history-a-401"]').getByRole('button',{name:'تحميل الصوت الخاص'}).click();
  else if(operation==='audio-upload'){
    await dialog.locator('summary').click();
    await dialog.locator('[name=audioFile]').setInputFiles({name:'fixture.wav',mimeType:'audio/wav',buffer:privateWav()});
    await dialog.locator('[name=audioConsent]').check();await dialog.locator('[data-send-voice]').click();
  }else{
    page.once('dialog',prompt=>prompt.accept());await dialog.locator('[data-message-id="history-a-401"]').getByRole('button',{name:'حذف رسالتي للطرفين'}).click();
  }
  await expect(dialog.locator('[data-message-id]')).toHaveCount(0);
  await expect(dialog.locator('[data-conversation-id="history-a"]')).toHaveCount(0);
  await expect(dialog.locator('[data-conversation-id="history-b"]')).toBeVisible();
});
