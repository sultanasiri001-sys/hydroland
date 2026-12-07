import {test,expect} from '@playwright/test';
const json=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
const sourceHash='synthetic-source-hash-not-an-input';
async function fixture(page,{active=true,admin=false,joined=false,incoming=false}={}){
 const profile={id:admin?'owner-fixture':'member-fixture',email:'synthetic@example.invalid',status:'ACTIVE',person:{firstName:'Synthetic',lastName:'Person'},roleAssignments:admin?[{role:'ADMIN',status:'ACTIVE'}]:[]};
 const p={id:'program-1',documentReference:'SYNTHETIC-F03-1',version:3,sourceHash,titleAr:'برنامج اصطناعي للساحل والتعلم',titleEn:'Synthetic coast and learning program',contentAr:'محتوى تجريبي للأكاديمية والبيئة والتطوع دون اعتماد حقيقي.',contentEn:'Synthetic academy, environment and volunteering content without real approval.',consentAr:'أوافق على المشاركة وعرض الاسم المستعار والمنطقة ضمن البرنامج فقط.',consentEn:'I consent to participation and showing my alias and broad area only within the program.',privacyAr:'لا يظهر البريد أو الهاتف ولا تبدأ محادثة تلقائيًا؛ يمكن الانسحاب.',privacyEn:'Email and phone are hidden, no conversation starts automatically and withdrawal remains available.',safetyAr:'المطابقة تنسيق فقط؛ الغوص والتدريب يحتاجان مساراتهما المعتمدة.',safetyEn:'Matching is coordination only; diving and training retain their authorized workflows.',academy:true,environment:true,volunteering:true,buddyMatching:true,events:[]};
 const c={profile,program:p,active,joined,incoming,requests:incoming?[{id:'request-in',programId:p.id,status:'PENDING',current:true,incoming:true,otherAlias:'Private invited peer',otherRegion:'Broad coast',canAccept:true,canWithdraw:true}]:[],calls:[],holdMine:null,holdCatalog:null,extraPrograms:[],olderRequests:[],nextRequestCursor:null,clearPrivate:false,denySave:false,events:[],history:[],minutes:0,registration:{id:'registration-1',status:'REGISTERED',approvedMinutes:null,updatedAt:'2026-11-28T10:00:00.000Z',event:{title:'Synthetic volunteer activity'},account:{person:{firstName:'Volunteer'}}}};
 await page.route(/\/api\/v1\//,r=>json(r,{message:'Unmatched synthetic route'},404));
 await page.route(/\/api\/v1\/(?:dive-logs|customer-service\/cases\/mine)$/,r=>json(r,[]));
 await page.route(/\/api\/v1\/me$/,r=>json(r,c.profile));await page.route(/\/api\/v1\/credentials$/,r=>json(r,[]));await page.route(/\/api\/v1\/me\/diver-profile$/,r=>json(r,{profile:null,equipment:[]}));
 await page.route(/\/api\/v1\/community\/.*/,async route=>{
  const req=route.request(),path=new URL(req.url()).pathname.split('/community/')[1],method=req.method(),body=method==='GET'?undefined:req.postDataJSON();c.calls.push({path,method,body});
  if(path==='f03/programs'){const body={programs:c.active?[{...p,events:c.events.filter(e=>e.status==='PUBLISHED')},...c.extraPrograms]:[]};if(c.holdCatalog){const pending=c.holdCatalog;c.holdCatalog=null;await pending;}return json(route,body);}
  if(path==='f03/mine'){
   const before=new URL(req.url()).searchParams.get('beforeRequestId');
   const old={nextRequestCursor:before||c.clearPrivate?null:c.nextRequestCursor,memberships:c.clearPrivate?[]:c.joined?[{id:'own-membership',programId:p.id,alias:'My synthetic alias',region:'Broad coast',state:'ACTIVE',revision:1,current:c.active}]:[],requests:c.clearPrivate?[]:structuredClone(before?c.olderRequests:c.requests),managedProgramIds:c.profile.roleAssignments.length?[p.id]:[]};
   if(c.holdMine){const pending=c.holdMine;c.holdMine=null;await pending;}return json(route,old);
  }
  if(path==='f03/admin/authoring')return c.profile.roleAssignments.length?json(route,{organizationId:'org-1',coordinators:[{id:'coordinator-1',label:'Named synthetic coordinator'}]}):json(route,{},403);
  if(path==='f03/admin/sources')return json(route,[{id:'approved-doc-1',referenceNumber:'SOURCE-F03',version:3,contentHash:'hidden-source-pin',titleAr:'مصدر برنامج معتمد اصطناعي',titleEn:'Synthetic approved program source'}]);
  if(path==='f03/admin/drafts')return json(route,{organizationId:'org-1',documentId:'draft-f03-1',status:'DRAFT'},201);
  if(path==='f03/admin/programs'){c.active=true;return json(route,{id:p.id,state:'ACTIVE'},201)}
  if(path==='f03/admin/programs/program-1/events'){c.events.push({id:'event-f03',...body,status:'DRAFT',programBinding:{programId:p.id,activity:body.activity}});return json(route,c.events.at(-1),201)}
  if(path==='f03/admin/programs/program-1/withdraw'){c.active=false;return json(route,{state:'WITHDRAWN'},201)}
  if(path==='f03/programs/program-1/directory')return c.active&&c.joined?json(route,{members:[{id:'peer-membership',alias:'Chosen peer alias',region:'Broad coastal area'}]}):json(route,{},409);
  if(path==='f03/programs/program-1/membership'){if(c.denySave)return json(route,{message:'Raw internal source detail'},409);c.joined=true;return json(route,{id:'own-membership',state:'ACTIVE',revision:1})}
  if(path==='f03/programs/program-1/requests'){if(c.denySave)return json(route,{},409);c.requests=[{id:'request-out',programId:p.id,status:'PENDING',current:true,incoming:false,otherAlias:'Chosen peer alias',otherRegion:'Broad coastal area',canAccept:false,canWithdraw:true}];return json(route,{id:'request-out',status:'PENDING'},201)}
  if(path==='f03/programs/program-1/withdraw'){c.joined=false;c.requests=c.requests.map(r=>({...r,status:'WITHDRAWN',current:false,otherAlias:null,otherRegion:null,canAccept:false,canWithdraw:false}));return json(route,{state:'WITHDRAWN'},201)}
  if(path.startsWith('f03/requests/')&&path.endsWith('/decision')){if(c.denySave)return json(route,{},409);const id=path.split('/')[2],r=[...c.requests,...c.olderRequests].find(r=>r.id===id);r.status=body.action==='ACCEPT'?'ACCEPTED':body.action==='DECLINE'?'DECLINED':'WITHDRAWN';r.canAccept=false;if(r.status!=='ACCEPTED'){r.current=false;r.otherAlias=null;r.otherRegion=null;r.canWithdraw=false}return json(route,{id,status:r.status},201)}
  if(path==='policy')return json(route,{active:true,noticeAr:'سياسة مجتمع اصطناعية',noticeEn:'Synthetic community policy'});
  if(path==='posts'||path==='posts/mine'||path==='engagement-requests/mine')return json(route,[]);
  if(path==='events')return json(route,c.events.filter(e=>e.status==='PUBLISHED').map(e=>({...e,program:p})));
  if(path==='volunteers/mine')return json(route,{registrations:c.profile.roleAssignments.length?[]:[c.registration],approvedMinutes:c.minutes,history:c.profile.roleAssignments.length?[]:c.history});
  if(path==='admin/events'&&method==='GET')return json(route,c.events);
  if(path==='admin/volunteers')return json(route,[c.registration]);
  if(path==='admin/volunteers/registration-1/status'){
   if(c.denySave)return json(route,{},409);const previous=c.minutes||null;c.minutes=body.approvedMinutes;c.registration={...c.registration,status:body.status,approvedMinutes:body.approvedMinutes,updatedAt:`2026-11-28T10:00:${String(c.history.length+1).padStart(2,'0')}.000Z`};c.history.push({id:'review-'+c.history.length,registrationId:c.registration.id,occurredAt:c.registration.updatedAt,previousMinutes:previous,approvedMinutes:c.minutes,reason:body.reviewNotes,reviewerAccountId:'owner-fixture'});return json(route,c.registration);
  }
  if(path==='admin/events/event-f03'){c.events[0].status=body.status;return json(route,c.events[0])}
  if(path==='admin/policy-authoring')return json(route,null);
  if(path.startsWith('admin/'))return json(route,[]);
  return json(route,{},201);
 });
 await page.goto('/');await page.waitForFunction(()=>window.HydrolandCommunityPrograms&&window.HydrolandAuth&&window.HydrolandProfile);
 await page.evaluate(async()=>{sessionStorage.setItem('hl-access-token','synthetic-f03-access');sessionStorage.setItem('hl-refresh-token','synthetic-f03-refresh');window.HydrolandAuth.syncAuthUi();document.dispatchEvent(new CustomEvent('hydroland:auth-changed'));await window.HydrolandProfile.load()});
 const entry=page.locator('.sidebar a[href="#community"]');if(!await entry.isVisible())await page.locator('#menu').click();await entry.click();
 const root=page.locator('.hl-community-programs');await expect(root).toBeVisible();await expect(root).toContainText(active?p.titleAr:'لا يوجد برنامج نافذ');return {c,root};
}
const acknowledge=async form=>{await form.locator('[name=consent]').check();await form.locator('[name=safetyAcknowledged]').check();};

test('F03 starts inactive and native draft requires explicit owner choices',async({page})=>{
 const {c,root}=await fixture(page,{active:false,admin:true});await expect(root.locator('[data-f03-form=join]')).toHaveCount(0);await root.locator('[data-f03-authoring]>summary').click();const form=root.locator('[data-f03-form=draft]');for(const key of ['academy','environment','volunteering','buddyMatching'])await expect(form.locator(`[name=${key}]`)).not.toBeChecked();
 for(const key of ['title','content','consent','privacy','safety'])for(const lang of ['Ar','En'])await form.locator(`[name=${key+lang}]`).fill((lang==='Ar'?'نص اصطناعي واضح للمراجعة':'Synthetic terms for independent review')+' '+key);
 await form.locator('[name=coordinatorAccountId]').selectOption('coordinator-1');await form.locator('[name=validFrom]').fill('2026-11-28T12:00');await form.locator('[name=validUntil]').fill('2030-01-01T12:00');await form.locator('[name=environment]').check();await form.locator('[name=buddyMatching]').check();
 await page.evaluate(()=>{window.nativeF03Draft=null;window.HydrolandDocuments={open:async value=>window.nativeF03Draft=value}});await form.locator('button').click();await expect.poll(()=>page.evaluate(()=>window.nativeF03Draft?.documentId)).toBe('draft-f03-1');
 const draft=c.calls.find(x=>x.path==='f03/admin/drafts');expect(draft.body.academy).toBe(false);expect(draft.body.environment).toBe(true);expect(draft.body.kind).toBe('COMMUNITY_F03_PROGRAM');expect(c.calls.some(x=>x.path==='f03/admin/programs'&&x.method==='POST')).toBe(false);await expect(root).toContainText('المسودة لا تعتمد البرنامج');await expect(root).toContainText('تعيين منسق لا يمنحه إشراف المجتمع');
});

test('F03 source adoption and environmental activity use native selectors and drafts',async({page})=>{
 const {c,root}=await fixture(page,{active:false,admin:true});await root.locator('[data-f03-authoring]>summary').click();await expect(root).not.toContainText('hidden-source-pin');await root.locator('[data-f03-form=adopt] button').click();await expect(root).toContainText(c.program.titleAr);expect(c.calls.find(x=>x.path==='f03/admin/programs'&&x.method==='POST').body).toEqual({documentId:'approved-doc-1',expectedVersion:3,expectedHash:'hidden-source-pin'});
 await root.locator('[data-f03-manage]>summary').click();const form=root.locator('[data-f03-form=event]');await form.locator('[name=activity]').selectOption('ENVIRONMENT');await form.locator('[name=title]').fill('Synthetic coast cleanup');await form.locator('[name=description]').fill('Synthetic environmental activity');await form.locator('[name=locationName]').fill('Synthetic coast');await form.locator('[name=startsAt]').fill('2029-01-01T09:00');await form.locator('[name=endsAt]').fill('2029-01-01T12:00');await form.locator('[name=capacity]').fill('8');await form.locator('button').click();
 await expect(root.locator('[data-f03-manage]')).toContainText('Synthetic coast cleanup');await root.locator('[data-f03-manage]>summary').click();expect(c.calls.find(x=>x.path.endsWith('program-1/events')).body.activity).toBe('ENVIRONMENT');const publish=root.locator('[data-f03-action=publish-event]');await expect(publish).toBeVisible();await publish.click();await expect(root.locator('[data-f03-form=volunteer]')).toBeVisible();
 await expect(page.locator('.hl-community [data-community-action=program]')).toBeVisible();await expect(page.locator('.hl-community [data-community-action=volunteer]')).toHaveCount(0);
});

test('F03 opt-in, failed-input retention and request consent are explicit',async({page})=>{
 const {c,root}=await fixture(page);const form=root.locator('[data-f03-form=join]');await form.locator('[name=alias]').fill('Chosen personal alias');await form.locator('[name=region]').fill('Broad meeting area');await form.locator('button').click();expect(c.calls.some(x=>x.path.endsWith('/membership'))).toBe(false);await acknowledge(form);c.denySave=true;await form.locator('button').click();await expect(root.locator('[data-f03-status]')).toContainText('تغيرت البيانات');await expect(form.locator('[name=alias]')).toHaveValue('Chosen personal alias');await expect(root).not.toContainText('Raw internal');c.denySave=false;await form.locator('button').click();await expect(root).toContainText('Chosen peer alias');await expect(root).not.toContainText(sourceHash);await expect(root).not.toContainText('synthetic@example.invalid');
 const request=root.locator('[data-f03-form=request]');await acknowledge(request);await request.locator('button').click();await expect(root.locator('[data-f03-request=request-out]')).toContainText('بانتظار موافقة الطرف الآخر');const body=c.calls.find(x=>x.path.endsWith('/requests')&&x.method==='POST').body;expect(body.recipientMembershipId).toBe('peer-membership');expect(body.consent).toEqual({sourceHash,consent:true,safetyAcknowledged:true});expect(body.requestKey).toMatch(/^[\da-f-]{36}$/);expect(body.recipientAccountId).toBeUndefined();
});

test('program switching cannot submit old consent or activity under another source',async({page})=>{
 const {c,root}=await fixture(page,{admin:true});c.extraPrograms=[{...c.program,id:'program-2',sourceHash:'different-current-source',titleAr:'برنامج ثان بشروط مختلفة',titleEn:'A different second program',consentAr:'شروط البرنامج الثاني المختلفة لا توافق عليها موافقة الأول.',consentEn:'Second program terms require a separate explicit agreement.'}];await page.evaluate(()=>window.HydrolandCommunityPrograms.reload());
 const join=root.locator('[data-f03-form=join]');await join.locator('[name=alias]').fill('Alias from the first program');await join.locator('[name=region]').fill('First program area');await acknowledge(join);const oldJoin=await join.elementHandle();
 await root.locator('[data-f03-manage]>summary').click();const activity=root.locator('[data-f03-form=event]');await activity.locator('[name=title]').fill('First program activity');await activity.locator('[name=description]').fill('Only for the first approved source');await activity.locator('[name=locationName]').fill('First program coast');await activity.locator('[name=startsAt]').fill('2029-01-01T09:00');await activity.locator('[name=endsAt]').fill('2029-01-01T12:00');const oldActivity=await activity.elementHandle();
 let release;c.holdCatalog=new Promise(resolve=>release=resolve);await root.locator('[data-f03-program]').selectOption('program-2');await expect.poll(()=>c.holdCatalog===null).toBe(true);await expect(root.locator('[data-f03-form=join]')).toHaveCount(0);await expect(root.locator('[data-f03-form=event]')).toHaveCount(0);
 for(const form of [oldJoin,oldActivity])await form.evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 expect(c.calls.filter(x=>x.method!=='GET'&&(x.path.endsWith('/membership')||x.path.endsWith('/events')))).toHaveLength(0);release();await expect(root.locator('.hl-f03-terms')).toContainText('شروط البرنامج الثاني المختلفة');const fresh=root.locator('[data-f03-form=join]');await expect(fresh.locator('[name=alias]')).toHaveValue('');await expect(fresh.locator('[name=consent]')).not.toBeChecked();await expect(fresh.locator('[name=safetyAcknowledged]')).not.toBeChecked();
});

test('F03 invited member accepts then withdraws and peer details disappear',async({page})=>{
 const {c,root}=await fixture(page,{joined:true,incoming:true});const form=root.locator('[data-f03-form=accept]');await form.locator('button').click();expect(c.calls.some(x=>x.path.endsWith('/decision'))).toBe(false);await acknowledge(form);await form.locator('button').click();await expect(root.locator('[data-f03-request=request-in]')).toContainText('موافقة متبادلة مسجلة');await root.locator('[data-f03-action=withdraw]').click();await expect(root.locator('[data-f03-request=request-in]')).toContainText('مسحوب');await expect(root).not.toContainText('Private invited peer');
});

test('F03 source suspension keeps withdrawal and removes consent actions',async({page})=>{
 const {c,root}=await fixture(page,{joined:true,incoming:true});c.active=false;c.requests=c.requests.map(r=>({...r,current:false,otherAlias:null,otherRegion:null,canAccept:false}));await page.evaluate(()=>window.HydrolandCommunityPrograms.reload());await expect(root.locator('[data-f03-form=accept]')).toHaveCount(0);await expect(root.locator('[data-f03-form=request]')).toHaveCount(0);await expect(root).not.toContainText('Private invited peer');await expect(root.locator('[data-f03-action=leave]')).toBeVisible();await root.locator('[data-f03-action=leave]').click();await expect(root.locator('[data-f03-action=leave]')).toHaveCount(0);
});

test('F03 older matching history remains withdrawable and has bilingual page navigation',async({page})=>{
 const {c,root}=await fixture(page,{joined:true,incoming:true});c.nextRequestCursor='00000000-0000-4000-8000-000000000001';c.olderRequests=[{...c.requests[0],id:'request-older',otherAlias:'Older private peer'}];
 await page.evaluate(()=>window.HydrolandCommunityPrograms.reload());await root.locator('[data-f03-action=older-requests]').click();
 await expect(root.locator('[data-f03-request=request-in]')).toHaveCount(0);await expect(root.locator('[data-f03-request=request-older]')).toContainText('Older private peer');
 expect(c.calls.filter(x=>x.path==='f03/mine')).not.toHaveLength(0);await expect(root.locator('[data-f03-action=leave]')).toBeVisible();
 await page.evaluate(()=>window.HydrolandI18n.setLocale('en'));await expect(root.locator('[data-f03-action=refresh]').last()).toHaveText('Back to latest requests');
 await root.locator('[data-f03-request=request-older] [data-f03-action=withdraw]').click();await expect(root.locator('[data-f03-request=request-older]')).toHaveCount(0);expect(c.olderRequests[0].status).toBe('WITHDRAWN');
});

test('F03 old history response cannot restore private details after authority changes',async({page})=>{
 const {c,root}=await fixture(page,{joined:true,incoming:true});c.nextRequestCursor='00000000-0000-4000-8000-000000000001';c.olderRequests=[{...c.requests[0],id:'request-older',otherAlias:'Older private peer'}];await page.evaluate(()=>window.HydrolandCommunityPrograms.reload());
 let release;c.holdMine=new Promise(resolve=>release=resolve);await root.locator('[data-f03-action=older-requests]').click();await expect.poll(()=>c.holdMine===null).toBe(true);
 c.clearPrivate=true;c.profile.id='second-account-fixture';await page.evaluate(()=>{window.HydrolandProfileData.profile.id='second-account-fixture';document.dispatchEvent(new CustomEvent('hydroland:profile-data-ready'))});release();
 await expect(root.locator('[data-f03-form=join]')).toBeVisible();await expect(root).not.toContainText('Older private peer');await expect(root.locator('[data-f03-action=older-requests]')).toHaveCount(0);
});

test('F03 late private response cannot restore a previous account',async({page})=>{
 const {c,root}=await fixture(page,{joined:true,incoming:true});await expect(root).toContainText('Private invited peer');let release;c.holdMine=new Promise(resolve=>release=resolve);await page.evaluate(()=>{void window.HydrolandCommunityPrograms.reload()});await expect.poll(()=>c.holdMine===null).toBe(true);c.clearPrivate=true;c.profile.id='second-account-fixture';await page.evaluate(()=>{window.HydrolandProfileData.profile.id='second-account-fixture';document.dispatchEvent(new CustomEvent('hydroland:profile-data-ready'))});await expect(root).not.toContainText('Private invited peer');release();await expect(root.locator('[data-f03-form=join]')).toBeVisible();await expect(root).not.toContainText('Private invited peer');
});

test('volunteer correction uses current revision and member sees immutable reasons',async({page})=>{
 const {c}=await fixture(page,{admin:true});const root=page.locator('.hl-community');await root.locator('[data-community-admin]>summary').click();let review=root.locator('[data-review=volunteer]');await review.locator('[name=minutes]').fill('120');await review.locator('[name=notes]').fill('Original attendance evidence');await review.locator('[data-community-action=review-ATTENDED]').click();await expect(root.locator('[data-community-status]')).toContainText('تم تنفيذ الإجراء');await root.locator('[data-community-admin]>summary').click();review=root.locator('[data-review=volunteer]');await review.locator('[name=minutes]').fill('90');await review.locator('[name=notes]').fill('Correction after the event log review');c.denySave=true;await review.locator('[data-community-action=review-ATTENDED]').click();await expect(review.locator('[name=notes]')).toHaveValue('Correction after the event log review');c.denySave=false;await review.locator('[data-community-action=review-ATTENDED]').click();await expect(root.locator('[data-community-status]')).toContainText('تم تنفيذ الإجراء');const writes=c.calls.filter(x=>x.path==='admin/volunteers/registration-1/status');expect(writes.at(-1).body.expectedUpdatedAt).toBe('2026-11-28T10:00:01.000Z');
 c.profile.id='volunteer-fixture';c.profile.roleAssignments=[];await page.evaluate(()=>{window.HydrolandProfileData.profile.id='volunteer-fixture';window.HydrolandProfileData.profile.roleAssignments=[];document.dispatchEvent(new CustomEvent('hydroland:profile-data-ready'))});await expect(root).toContainText('90');await root.locator('[data-volunteer-history]>summary').click();await expect(root.locator('[data-volunteer-history]')).toContainText('120 → 90');await expect(root.locator('[data-volunteer-history]')).toContainText('Original attendance evidence');await expect(root.locator('[data-volunteer-history]')).toContainText('Correction after the event log review');
});

for(const width of [320,1024])for(const language of ['ar','en'])test(`F03 ${language} ${width}px program and consent remain readable`,async({page},testInfo)=>{
 await page.setViewportSize({width,height:1000});const {root}=await fixture(page,{joined:true,incoming:true});await page.evaluate(value=>window.HydrolandI18n.setLocale(value),language);await expect(root).toContainText(language==='en'?'Programs and buddies':'البرامج والزملاء');await root.scrollIntoViewIfNeeded();
 const bounds=await root.evaluate(el=>({scroll:el.scrollWidth,width:el.clientWidth,bodyScroll:document.documentElement.scrollWidth,bodyWidth:document.documentElement.clientWidth}));expect(bounds.scroll).toBeLessThanOrEqual(bounds.width+1);expect(bounds.bodyScroll).toBeLessThanOrEqual(bounds.bodyWidth+1);await expect(root.locator('[data-f03-form=accept] button')).toBeVisible();await page.screenshot({path:testInfo.outputPath(`f03-${language}-${width}.png`),fullPage:false});
});
