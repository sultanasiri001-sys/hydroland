import {test,expect} from '@playwright/test';
import {openWorkspaceSwitcher} from './portal-test-helpers.js';

const json=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});

async function install(page,{role='OWNER',displayName='شركة الاختبار',admin=false}={}){
 // Keep the synthetic trip dates relative to a deterministic browser date; real timers still run.
 await page.clock.setFixedTime(new Date('2026-11-30T08:00:00.000Z'));
 const state={membership:{id:'org-member-1',organizationId:'org-1',role,status:'ACTIVE',organization:{id:'org-1',displayName,kind:'COMPANY',legalName:null,registrationNumber:null,regionCode:'ASIR',status:'ACTIVE'}},members:[{id:'org-member-1',role:'OWNER',status:'ACTIVE',account:{email:'owner@example.invalid',person:{firstName:'سلطان',lastName:'المالك'}}}],writes:[],memberInvites:[],pendingMembers:null,membersRoute:null,requestCases:[{id:'case-1',type:'QUESTION',status:'OPEN',priority:'NORMAL',subject:'متابعة حجز الشركة',description:'نحتاج تحديث حالة الطلب',createdAt:'2026-10-05T08:00:00.000Z',updatedAt:'2026-10-05T08:00:00.000Z',interactions:[{id:'reply-1',actorType:'CUSTOMER',channel:'WEB',message:'تم إرسال الطلب',createdAt:'2026-10-05T08:00:00.000Z'}]}],requestWrites:[],replyWrites:[],pendingRequests:null,requestsRoute:null,bookings:[],bookingWrites:[],participantWrites:[],cancellations:[],incidents:[],incidentWrites:[]};
 const profile={id:'organization-user-1',email:'owner@example.invalid',status:'ACTIVE',roleAssignments:[{id:'fixture-role',role:admin?'ADMIN':'ORGANIZATION',status:'ACTIVE'}],person:{firstName:'سلطان',lastName:'المالك'}};
 await page.route('**/api/v1/**',route=>json(route,[]));
 await page.route('**/api/v1/auth/google/config',route=>json(route,{enabled:false}));
 await page.route(/\/api\/v1\/me$/,route=>json(route,profile));
 await page.route(/\/api\/v1\/me\/diver-profile$/,route=>json(route,{profile:null,equipment:[]}));
 await page.route(/\/api\/v1\/organizations\/mine$/,route=>json(route,[state.membership]));
 await page.route(/\/api\/v1\/finance\/mine\/payments$/,route=>json(route,[]));
 await page.route(/\/api\/v1\/documents\/organizations\/org-1\/(templates|list)$/,route=>json(route,[]));
 await page.route(/\/api\/v1\/organizations\/org-1\/members$/,async route=>{state.membersRoute=route;if(state.pendingMembers)await state.pendingMembers;if(route.request().method()==='POST'){const body=route.request().postDataJSON(),member={id:'org-member-'+(state.memberInvites.length+2),organizationId:'org-1',role:body.role,status:'PENDING',updatedAt:'2026-10-05T09:00:00.000Z',account:{email:body.email,person:{firstName:'عضو',lastName:'جديد'}}};state.memberInvites.push(body);state.members.push(member);return json(route,member,201)}return json(route,state.members)});
 await page.route(/\/api\/v1\/organizations\/org-1\/requests(?:\?.*)?$/,async route=>{state.requestsRoute=route;if(state.pendingRequests)await state.pendingRequests;if(route.request().method()==='POST'){const body=route.request().postDataJSON();state.requestWrites.push(body);const record={id:'case-new-'+state.requestWrites.length,...body,status:'OPEN',priority:'NORMAL',createdAt:'2026-10-05T09:00:00.000Z',updatedAt:'2026-10-05T09:00:00.000Z',interactions:[{id:'reply-new',actorType:'CUSTOMER',channel:'WEB',message:body.description,createdAt:'2026-10-05T09:00:00.000Z'}]};state.requestCases.unshift(record);return json(route,record,201)}return json(route,{items:state.requestCases,total:state.requestCases.length,page:1,pageSize:20,totalPages:1})});
 await page.route(/\/api\/v1\/organizations\/org-1\/requests\/case-1\/replies$/,async route=>{const body=route.request().postDataJSON();state.replyWrites.push(body);return json(route,{id:'reply-new',actorType:'CUSTOMER',channel:'WEB',message:body.message,createdAt:'2026-10-05T09:10:00.000Z'},201)});
 await page.route(/\/api\/v1\/trips$/,route=>json(route,[{id:'trip-1',title:'رحلة الساحل',type:'BOAT',status:'OPEN',startsAt:'2026-12-01T08:00:00.000Z',remainingSeats:8,price:{configured:true,pricePerSeatMinor:25000,currency:'SAR'}}]));
 await page.route(/\/api\/v1\/organizations\/org-1\/bookings(?:\?.*)?$/,async route=>{if(route.request().method()==='POST'){const body=route.request().postDataJSON();state.bookingWrites.push(body);const booking={id:'booking-1',tripId:body.tripId,status:'PENDING',seats:body.seats,updatedAt:'2026-10-05T09:00:00.000Z',trip:{title:'رحلة الساحل',startsAt:'2026-12-01T08:00:00.000Z'},participants:(body.participantNames.length?body.participantNames:Array.from({length:body.seats},(_,i)=>`مشارك ${i+1}`)).map((fullName,i)=>({id:'participant-'+i,fullName,eligibilityStatus:'PENDING'}))};state.bookings.unshift(booking);return json(route,{...booking,price:{configured:true,pricePerSeatMinor:25000}},201)}return json(route,{items:state.bookings,total:state.bookings.length,page:1,pageSize:50,totalPages:1})});
 await page.route(/\/api\/v1\/organizations\/org-1\/bookings\/booking-1\/participants\/participant-0$/,async route=>{state.participantWrites.push(route.request().postDataJSON());return json(route,{ok:true})});
 await page.route(/\/api\/v1\/organizations\/org-1\/bookings\/booking-1\/cancel$/,async route=>{state.cancellations.push(route.request().postDataJSON());state.bookings[0].status='CANCELLED';return json(route,{status:'CANCELLED'})});
 await page.route(/\/api\/v1\/organizations\/org-1\/safety\/incidents$/,async route=>{if(route.request().method()==='POST'){const body=route.request().postDataJSON();state.incidentWrites.push(body);const record={id:'incident-1',...body,status:'OPEN',createdAt:'2026-10-05T09:00:00.000Z',trip:{title:'رحلة الساحل'}};state.incidents.unshift(record);return json(route,record,201)}return json(route,state.incidents)});
 await page.route(/\/api\/v1\/organizations\/org-1$/,async route=>{
  if(route.request().method()!=='PATCH')return json(route,{message:'Method not allowed'},405);
  const body=route.request().postDataJSON();state.writes.push(body);state.membership.organization={...state.membership.organization,...body};return json(route,state.membership.organization);
 });
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>Boolean(window.HydrolandAuth&&window.HydrolandProfile&&window.HydrolandOrganizations));
 await page.evaluate(async()=>{window.HydrolandAuth.acceptSession({accessToken:'organization-access',refreshToken:'organization-refresh'},window.HydrolandAuth.beginAuthAttempt());await window.HydrolandProfile.load()});
 await openWorkspaceSwitcher(page);
 if(admin){
   await page.locator('#role-dialog [data-role="admin"]').click();
   await page.locator('.hl-role-dashboard[data-role="admin"] [data-action-label="إعدادات المنصة"]').click();
   await expect(page.locator('.hl-admin')).toBeVisible();
   return state;
 }
 await page.locator('#role-dialog [data-role="organization"]').click();
 await expect(page.locator('.hl-role-dashboard[data-role="organization"]')).toBeVisible();
 await page.locator('.hl-role-dashboard[data-role="organization"] [data-action-label="بيانات الجهات"]').click();
 await expect(page.locator('.hl-organizations [data-org-list] [data-org-id="org-1"]')).toBeVisible();
 return state;
}

test('organization owner edits its profile and the saved values reload from the organization API',async({page})=>{
 const state=await install(page);const card=page.locator('[data-org-id="org-1"]');
 await card.locator('[data-org-edit]').click();const form=page.locator('[data-org-form]');
 await expect(form.locator('[name="displayName"]')).toHaveValue('شركة الاختبار');
 await form.locator('[name="displayName"]').fill('شركة HYDROLAND');await form.locator('[name="legalName"]').fill('شركة هيدرولاند البحرية');await form.locator('[name="registrationNumber"]').fill('CR-123');
 await form.locator('[type="submit"]').click();await expect(page.locator('[data-org-note]')).toContainText('حُفظت تعديلات الجهة');
 await expect(page.locator('[data-org-id="org-1"]')).toContainText('شركة HYDROLAND');
 expect(state.writes).toEqual([{displayName:'شركة HYDROLAND',kind:'COMPANY',legalName:'شركة هيدرولاند البحرية',registrationNumber:'CR-123',regionCode:'ASIR'}]);
});

test('owner records a tax declaration and can leave commercial registration unknown',async({page})=>{
 await install(page);
 let stored={currency:'SAR',taxStatus:'UNDECLARED',registrationStatus:'UNDECLARED',revision:0};
 await page.route(/\/api\/v1\/organizations\/org-1\/financial-profile$/,route=>{
   if(route.request().method()==='PATCH') {
     expect(route.request().postDataJSON()).toEqual({currency:'SAR',taxStatus:'EXEMPT',registrationStatus:'UNDECLARED',expectedRevision:0});
     stored={...stored,taxStatus:'EXEMPT',revision:1};
   }
   return json(route,stored);
 });
 const open=page.locator('[data-org-financial-open]');
 const form=page.locator('[data-org-financial-form]');
 await open.click();
 await expect(form.locator('[name="registrationStatus"]')).toHaveValue('UNDECLARED');
 await form.locator('[name="taxStatus"]').selectOption('EXEMPT');
 await form.locator('[type="submit"]').click();
 await expect(page.locator('[data-org-financial-note]')).toHaveText('حُفظت بيانات المنشأة.');
 await page.locator('[data-org-financial-close]').click();
 await open.click();
 await expect(form.locator('[name="taxStatus"]')).toHaveValue('EXEMPT');
 await expect(form.locator('[name="currency"]')).toHaveValue('الريال السعودي (SAR)');
 const workspace=page.locator('#hl-documents');
 const entries=['org-2','org-1'].map(id=>({status:'ACTIVE',role:'OWNER',organization:{id,displayName:id,kind:'COMPANY'}}));
 await page.route(/\/api\/v1\/documents\/workspace$/,route=>json(route,entries));
 await form.locator('[data-org-financial-docs]').click();
 await expect(workspace.locator('[data-doc-org]')).toHaveValue('org-1');
});

test('organization purchasing preferences accept custom options and reopen the saved agreement reference',async({page})=>{
 await install(page);
 let profile={currency:'SAR',taxStatus:'UNDECLARED',registrationStatus:'UNDECLARED',revision:0};
 await page.route('**/organizations/org-1/financial-profile',route=>{
   if(route.request().method()==='PATCH'){
     const body=route.request().postDataJSON();
     profile={...profile,procurement:body.procurement,revision:profile.revision+1};
   }
   return json(route,profile);
 });
 const open=page.locator('[data-org-financial-open]'),form=page.locator('[data-org-financial-form]');
 await open.click();await form.getByText('إعدادات المشتريات', {exact:true}).click();
 await form.locator('[name=method]').fill('أمر شراء');
 await form.locator('[name=system]').fill('نظام الجهة الخاص');
 await form.locator('[name=contractReference]').fill('SYN-PO-1');
 await form.locator('[type=submit]').click();
 await expect(page.locator('[data-org-financial-note]')).toHaveText('حُفظت بيانات المنشأة.');
 await page.locator('[data-org-financial-close]').click();await open.click();await form.getByText('إعدادات المشتريات', {exact:true}).click();
 await expect(form.locator('[name=system]')).toHaveValue('نظام الجهة الخاص');
 await expect(form.locator('[name=contractReference]')).toHaveValue('SYN-PO-1');
});

test('financial evidence cannot fall back to another organization after document access changes',async({page})=>{
 await install(page);
 await page.route(/\/api\/v1\/organizations\/org-1\/financial-profile$/,route=>json(route,{currency:'SAR',taxStatus:'UNDECLARED',registrationStatus:'UNDECLARED',revision:0}));
 await page.route(/\/api\/v1\/documents\/workspace$/,route=>json(route,[{status:'ACTIVE',role:'OWNER',organization:{id:'org-2',displayName:'جهة أخرى',kind:'COMPANY'}}]));
 await page.locator('[data-org-financial-open]').click();
 await page.locator('[data-org-financial-docs]').click();
 const workspace=page.locator('#hl-documents');
 await expect(workspace).toContainText('مستندات هذه المنشأة غير متاحة لصلاحيتك الحالية.');
 await expect(workspace.locator('[data-doc-org]')).toHaveValue('');
});

test('organization managers see scoped memberships while ordinary members do not',async({page})=>{
 const state=await install(page);const card=page.locator('[data-org-id="org-1"]');await card.locator('[data-org-view-members]').click();
 const directory=page.locator('[data-org-members]');await expect(directory).toContainText('سلطان المالك');await expect(directory).toContainText('مالك الجهة');await expect(directory).toContainText('owner@example.invalid');
 await page.evaluate(()=>window.HydrolandAuth.terminateSession());
 expect(state.writes).toHaveLength(0);
});

test('organization owner sends an email invitation with a scoped role',async({page})=>{
 const state=await install(page);await page.locator('[data-org-id="org-1"] [data-org-view-members]').click();const invite=page.locator('[data-org-invite]');
 await invite.locator('[name="email"]').fill('member@example.invalid');await invite.locator('[name="role"]').selectOption('STAFF');await invite.locator('[type="submit"]').click();
 await expect(page.locator('[data-org-members]')).toContainText('عضو جديد');await expect(page.locator('[data-org-members]')).toContainText('دعوة معلّقة');expect(state.memberInvites).toEqual([{email:'member@example.invalid',role:'STAFF'}]);
});

test('view-only organization member cannot edit or enumerate organization memberships',async({page})=>{
 const state=await install(page,{role:'VIEWER'});const card=page.locator('[data-org-id="org-1"]');
 await expect(card.locator('[data-org-financial-open]')).toHaveCount(0);
 await expect(card.locator('[data-org-edit]')).toHaveCount(0);await expect(card.locator('[data-org-view-members]')).toHaveCount(0);
 expect(state.writes).toHaveLength(0);
});

test('organization directory escapes profile fields and drops late responses after logout',async({page})=>{
 const state=await install(page,{displayName:'<img src=x onerror="window.orgXss=1">'});const card=page.locator('[data-org-id="org-1"]');
 await expect(card).toContainText('<img src=x');await expect(card.locator('img')).toHaveCount(0);expect(await page.evaluate(()=>window.orgXss)).toBeUndefined();
 let release;state.pendingMembers=new Promise(resolve=>release=resolve);await card.locator('[data-org-view-members]').click();await expect.poll(()=>Boolean(state.membersRoute)).toBe(true);
 await page.evaluate(()=>window.HydrolandAuth.terminateSession());release();await expect(page.locator('[data-org-members]')).toBeHidden();await expect(page.locator('[data-org-members]')).not.toContainText('owner@example.invalid');
});

test('organization operator opens a case, replies, and sees the saved thread',async({page})=>{
 const state=await install(page,{role:'OPERATOR'});const card=page.locator('[data-org-id="org-1"]');await card.locator('[data-org-requests-open]').click();
 const requests=page.locator('[data-org-requests]');await expect(requests).toBeVisible();await expect(requests).toContainText('متابعة حجز الشركة');
 const create=requests.locator('[data-org-request-form]');await create.locator('[name="type"]').selectOption('SUPPORT');await create.locator('[name="subject"]').fill('طلب دعم جديد');await create.locator('[name="description"]').fill('نرجو التواصل بخصوص الرحلة القادمة');await create.locator('[type="submit"]').click();
 await expect(requests).toContainText('تم إرسال الطلب وحفظه');expect(state.requestWrites).toEqual([{type:'SUPPORT',subject:'طلب دعم جديد',description:'نرجو التواصل بخصوص الرحلة القادمة'}]);
 const firstCase=requests.locator('[data-org-case-id="case-1"]');await firstCase.locator('[name="message"]').fill('وصلنا، شكرًا');await firstCase.locator('[type="submit"]').click();await expect.poll(()=>state.replyWrites.length).toBe(1);expect(state.replyWrites).toEqual([{message:'وصلنا، شكرًا'}]);
});

test('organization viewer can read cases but cannot create or reply',async({page})=>{
 const state=await install(page,{role:'VIEWER'});await page.locator('[data-org-id="org-1"] [data-org-requests-open]').click();const requests=page.locator('[data-org-requests]');
 await expect(requests).toContainText('متابعة حجز الشركة');await expect(requests.locator('[data-org-request-form]')).toBeHidden();await expect(requests.locator('[data-org-case-reply]')).toHaveCount(0);expect(state.requestWrites).toHaveLength(0);expect(state.replyWrites).toHaveLength(0);
});

test('organization request content is escaped and late list data is discarded after logout',async({page})=>{
 const state=await install(page);state.requestCases[0].subject='<img src=x onerror="window.orgRequestXss=1">';
 await page.locator('[data-org-id="org-1"] [data-org-requests-open]').click();const requests=page.locator('[data-org-requests]');await expect(requests.locator('[data-org-case-id="case-1"]')).toContainText('<img src=x');await expect(requests.locator('img')).toHaveCount(0);expect(await page.evaluate(()=>window.orgRequestXss)).toBeUndefined();
 let release;state.pendingRequests=new Promise(resolve=>release=resolve);await page.locator('[data-org-requests-close]').click();state.requestsRoute=null;await page.locator('[data-org-id="org-1"] [data-org-requests-open]').click();await expect.poll(()=>Boolean(state.requestsRoute)).toBe(true);await page.evaluate(()=>window.HydrolandAuth.terminateSession());release();await expect(requests).toBeHidden();await expect(requests).not.toContainText('<img src=x');
});

test('organization operator books a trip, submits participant snapshots and can update the roster',async({page})=>{
 const state=await install(page,{role:'OPERATOR'});await page.locator('[data-org-id="org-1"] [data-org-bookings-open]').click();
 const panel=page.locator('[data-org-bookings]');await expect(panel).toBeVisible();await panel.locator('[name="tripId"]').selectOption('trip-1');await panel.locator('[name="seats"]').fill('2');await expect(panel.locator('[data-org-trip-summary]')).toContainText('500.00');await panel.locator('[name="seats"]').fill('1');await expect(panel.locator('[data-org-trip-summary]')).toContainText('250.00');await expect(panel.locator('[data-org-trip-summary]')).toContainText('لا تُنفذ دفعة');await panel.locator('[name="participantNames"]').fill('سارة الغامدي');await panel.locator('[data-org-booking-submit]').click();
 await expect(panel).toContainText('تم تسجيل طلب الحجز بحالة انتظار');expect(state.bookingWrites).toHaveLength(1);expect(state.bookingWrites[0]).toMatchObject({tripId:'trip-1',seats:1,participantNames:['سارة الغامدي']});
 const participant=panel.locator('[data-org-participant]');await participant.locator('[name="fullName"]').fill('سارة أ. الغامدي');await participant.locator('button').click();await expect.poll(()=>state.participantWrites.length).toBe(1);expect(state.participantWrites[0].expectedUpdatedAt).toBe('2026-10-05T09:00:00.000Z');
});

test('organization viewer reads existing bookings without booking, roster or cancellation controls',async({page})=>{
 const state=await install(page,{role:'VIEWER'});
 state.bookings.push({id:'booking-1',tripId:'trip-1',status:'PENDING',seats:1,updatedAt:'2026-10-05T09:00:00.000Z',trip:{title:'رحلة الساحل',startsAt:'2026-12-01T08:00:00.000Z'},participants:[{id:'participant-0',fullName:'مشارك للعرض فقط',eligibilityStatus:'PENDING'}]});
 await page.locator('[data-org-id="org-1"] [data-org-bookings-open]').click();const panel=page.locator('[data-org-bookings]');
 await expect(panel).toContainText('رحلة الساحل');await expect(panel.locator('[data-org-booking-form]')).toBeHidden();
 await expect(panel.locator('[data-org-participant] [name="fullName"]')).toBeDisabled();
 await expect(panel.locator('[data-org-participant] button')).toHaveCount(0);await expect(panel.locator('[data-org-booking-cancel]')).toHaveCount(0);
 expect(state.bookingWrites).toHaveLength(0);expect(state.participantWrites).toHaveLength(0);expect(state.cancellations).toHaveLength(0);
});

test('organization excludes past trips and prevents editing participants after departure',async({page})=>{
 const state=await install(page,{role:'OPERATOR'});
 const pastStartsAt='2026-11-29T08:00:00.000Z';
 state.bookings.push({id:'booking-past',tripId:'trip-past',status:'PENDING',seats:1,updatedAt:'2026-10-05T09:00:00.000Z',trip:{title:'رحلة سابقة',startsAt:pastStartsAt},participants:[{id:'participant-0',fullName:'مشارك سابق',eligibilityStatus:'PENDING'}]});
 await page.route(/\/api\/v1\/trips$/,route=>json(route,[
  {id:'trip-past',title:'رحلة سابقة',status:'OPEN',startsAt:pastStartsAt,remainingSeats:8},
  {id:'trip-1',title:'رحلة الساحل',status:'OPEN',startsAt:'2026-12-01T08:00:00.000Z',remainingSeats:8}
 ]));
 await page.locator('[data-org-id="org-1"] [data-org-bookings-open]').click();
 const panel=page.locator('[data-org-bookings]'),select=panel.locator('[name="tripId"]');
 await expect(select.locator('option[value="trip-1"]')).toHaveCount(1);
 await expect(select.locator('option[value="trip-past"]')).toHaveCount(0);
 const participant=panel.locator('[data-org-booking-id="booking-past"] [data-org-participant]');
 await expect(participant.locator('[name="fullName"]')).toBeDisabled();
 await expect(participant.locator('[name="certificationTitle"]')).toBeDisabled();
 await expect(participant.locator('button')).toHaveCount(0);
 expect(state.bookingWrites).toHaveLength(0);expect(state.participantWrites).toHaveLength(0);
});

test('organization booking request distinguishes an unconfigured price from a free trip',async({page})=>{
 await install(page,{role:'OPERATOR'});
 await page.route(/\/api\/v1\/trips$/,route=>json(route,[{id:'trip-1',title:'رحلة بدون سعر',status:'OPEN',startsAt:'2026-12-01T08:00:00.000Z',remainingSeats:8,price:{configured:false,pricePerSeatMinor:0,currency:'SAR'}}]));
 await page.locator('[data-org-id="org-1"] [data-org-bookings-open]').click();const panel=page.locator('[data-org-bookings]');
 await panel.locator('[name="tripId"]').selectOption('trip-1');await expect(panel.locator('[data-org-trip-summary]')).toContainText('سعر الرحلة غير محدد');await expect(panel.locator('[data-org-trip-summary]')).not.toContainText('0.00');
});

for(const changed of [false,true])test(`booking retry ${changed?'uses a new key for changed data':'recovers a saved booking after its response is lost'}`,async({page})=>{
 const state=await install(page,{role:'OPERATOR'});await page.locator('[data-org-id="org-1"] [data-org-bookings-open]').click();
 const panel=page.locator('[data-org-bookings]'),form=panel.locator('[data-org-booking-form]');
 await form.locator('[name="tripId"]').selectOption('trip-1');await form.locator('[name="seats"]').fill('1');await form.locator('[name="participantNames"]').fill('سارة الغامدي');
 const attempts=[],saved=new Map();
 await page.route(/\/api\/v1\/organizations\/org-1\/bookings$/,async route=>{
  if(route.request().method()!=='POST')return route.fallback();
  const body=route.request().postDataJSON();attempts.push(body);
  if(!saved.has(body.requestKey)){
   const booking={id:'recovered-'+saved.size,tripId:body.tripId,status:'PENDING',seats:body.seats,updatedAt:'2026-10-05T09:00:00.000Z',trip:{title:'رحلة الساحل',startsAt:'2026-12-01T08:00:00.000Z'},participants:[]};
   saved.set(body.requestKey,booking);state.bookings.push(booking);
  }
  if(attempts.length===1)return route.abort('failed');
  return json(route,{...saved.get(body.requestKey),alreadyApplied:!changed,price:{configured:false}},201);
 });
 await form.locator('[data-org-booking-submit]').click();await expect.poll(()=>attempts.length).toBe(1);
 await expect(form.locator('[data-org-booking-note]')).not.toBeEmpty();await expect(form.locator('[data-org-booking-submit]')).toBeEnabled();
 if(changed){await form.locator('[name="seats"]').fill('2');await form.locator('[name="participantNames"]').fill('سارة الغامدي\nنورة الغامدي');}
 await form.locator('[data-org-booking-submit]').click();await expect(form.locator('[data-org-booking-note]')).toContainText('تم تسجيل طلب الحجز بحالة انتظار');
 expect(attempts).toHaveLength(2);
 if(changed){expect(attempts[1].requestKey).not.toBe(attempts[0].requestKey);expect(attempts[1].seats).toBe(2);expect(saved.size).toBe(2);}
 else{expect(attempts[1]).toEqual(attempts[0]);expect(saved.size).toBe(1);await expect(panel.locator('[data-org-booking-id]')).toHaveCount(1);}
});

test('participant save preserves the displayed revision and submitted values during a delayed write',async({page})=>{
 const state=await install(page,{role:'OPERATOR'});
 state.bookings.push({id:'booking-1',tripId:'trip-1',status:'PENDING',seats:1,updatedAt:'2026-10-05T09:00:00.000Z',trip:{title:'رحلة الساحل',startsAt:'2026-12-01T08:00:00.000Z'},participants:[{id:'participant-0',fullName:'سارة الغامدي',eligibilityStatus:'PENDING'}]});
 await page.locator('[data-org-id="org-1"] [data-org-bookings-open]').click();
 const form=page.locator('[data-org-participant]');await expect(form).toBeVisible();
 // Another manager changed the saved booking after this form was rendered.
 state.bookings[0].updatedAt='2026-10-05T09:01:00.000Z';
 let release;const pending=new Promise(resolve=>release=resolve);
 await page.route(/\/api\/v1\/organizations\/org-1\/bookings\/booking-1\/participants\/participant-0$/,async route=>{state.participantWrites.push(route.request().postDataJSON());await pending;return json(route,{message:'تغير الحجز؛ حدّث الصفحة قبل تعديل القائمة.'},409)});
 await form.locator('[name="fullName"]').fill('سارة الاسم المرسل');await form.locator('button').click();
 await expect.poll(()=>state.participantWrites.length).toBe(1);await form.locator('[name="fullName"]').fill('سارة تعديل لاحق');release();
 expect(state.participantWrites[0].fullName).toBe('سارة الاسم المرسل');
 expect(state.participantWrites[0].expectedUpdatedAt).toBe('2026-10-05T09:00:00.000Z');
 await expect(page.locator('[data-org-note]')).toContainText('تغير الحجز');await expect(form.locator('button')).toBeEnabled();
});

for(const conflict of [false,true])test(`organization cancellation ${conflict?'loads a fresh snapshot after a stale rejection':'reuses the reviewed command after a lost response'}`,async({page})=>{
 const state=await install(page);
 state.bookings.push({id:'booking-1',tripId:'trip-1',status:'PENDING',seats:1,updatedAt:'2026-10-05T09:00:00.000Z',trip:{title:'رحلة الساحل',startsAt:'2026-12-01T08:00:00.000Z'},participants:[]});
 await page.locator('[data-org-id="org-1"] [data-org-bookings-open]').click();
 const attempts=[];let reads=0;
 await page.route(/\/api\/v1\/organizations\/org-1\/bookings\/booking-1$/,route=>{reads++;return json(route,{stateToken:(reads===1?'a':'b').repeat(64),canCancel:true})});
 await page.route(/\/api\/v1\/organizations\/org-1\/bookings\/booking-1\/cancel$/,async route=>{
  attempts.push(route.request().postDataJSON());
  if(attempts.length===1){if(conflict)return json(route,{message:'تغيرت بيانات الحجز. حدّث التفاصيل قبل المحاولة.'},409);state.bookings[0].status='CANCELLED';return route.abort('failed');}
  state.bookings[0].status='CANCELLED';return json(route,{status:'CANCELLED',alreadyApplied:!conflict,financialActionExecuted:false});
 });
 page.on('dialog',dialog=>dialog.accept('إلغاء بطلب الشركة قبل الرحلة'));
 const cancel=page.locator('[data-org-booking-cancel]');await expect(cancel).toBeVisible();await cancel.click();
 await expect.poll(()=>attempts.length).toBe(1);await expect(cancel).toBeEnabled();
 await cancel.click();await expect.poll(()=>attempts.length).toBe(2);await expect(page.locator('[data-org-booking-id="booking-1"]')).toContainText('ملغى');
 expect(attempts[0].expectedState).toBe('a'.repeat(64));
 if(conflict){expect(reads).toBe(2);expect(attempts[1].expectedState).toBe('b'.repeat(64));expect(attempts[1].requestId).not.toBe(attempts[0].requestId);}
 else{expect(reads).toBe(1);expect(attempts[1]).toEqual(attempts[0]);}
});

test('organization staff submits a booking-linked safety incident',async({page})=>{
 const state=await install(page,{role:'STAFF'});state.bookings.push({id:'booking-1',tripId:'trip-1',status:'CONFIRMED',seats:1,updatedAt:'2026-10-05T09:00:00.000Z',trip:{title:'رحلة الساحل',startsAt:'2026-12-01T08:00:00.000Z'},participants:[]});
 await page.locator('[data-org-id="org-1"] [data-org-safety-open]').click();const panel=page.locator('[data-org-safety]');await expect(panel).toBeVisible();await panel.locator('[name="bookingId"]').selectOption('booking-1');await panel.locator('[name="title"]').fill('ملاحظة معدات');await panel.locator('[name="description"]').fill('تم رصد سترة تحتاج مراجعة قبل الرحلة.');await panel.locator('button[type="submit"]').click();
 await expect(panel).toContainText('تم تسجيل البلاغ');expect(state.incidentWrites).toMatchObject([{bookingId:'booking-1',severity:'LOW',title:'ملاحظة معدات'}]);
});

test('a delayed booking response cannot reopen data or show success after logout',async({page})=>{
 const state=await install(page,{role:'OPERATOR'});await page.locator('[data-org-id="org-1"] [data-org-bookings-open]').click();
 const panel=page.locator('[data-org-bookings]');await panel.locator('[name="tripId"]').selectOption('trip-1');await panel.locator('[name="seats"]').fill('1');await panel.locator('[name="participantNames"]').fill('سارة الغامدي');
 let release,received=false;const pending=new Promise(resolve=>release=resolve);
 await page.route(/\/api\/v1\/organizations\/org-1\/bookings$/,async route=>{received=true;await pending;return json(route,{id:'late-booking',price:{configured:false}},201)});
 await panel.locator('[data-org-booking-submit]').click();await expect.poll(()=>received).toBe(true);
 await page.evaluate(()=>window.HydrolandAuth.terminateSession());release();
 await expect(panel).toBeHidden();await expect(panel.locator('[data-org-booking-submit]')).toBeEnabled();
 await expect(panel.locator('[data-org-booking-note]')).toHaveText('');await expect(panel.locator('[data-org-booking-list]')).toHaveText('');
 expect(state.bookingWrites).toHaveLength(0);
});

for (const decision of ['ACCEPT', 'OBJECT']) test(`organization requester records ${decision} through the scoped resolution control`, async ({ page }) => {
 const state=await install(page);state.requestCases[0].status='RESOLVED';state.requestCases[0].canRespondToResolution=true;const responses=[];
 await page.route(/\/api\/v1\/organizations\/org-1\/requests\/case-1\/resolution-response$/,route=>{const body=route.request().postDataJSON();responses.push(body);state.requestCases[0].status=body.decision==='ACCEPT'?'CLOSED':'ASSIGNED';state.requestCases[0].canRespondToResolution=false;return json(route,{id:'case-1',status:state.requestCases[0].status},201)});
 await page.locator('[data-org-id="org-1"] [data-org-requests-open]').click();const form=page.locator('[data-org-case-response]');
 await form.locator('[name="message"]').fill('رد صاحب الطلب على الحل');await form.locator(`[value="${decision}"]`).click();
 await expect.poll(()=>responses.length).toBe(1);expect(responses[0]).toEqual({message:'رد صاحب الطلب على الحل',decision});
 await expect(page.locator('[data-org-case-id="case-1"]')).toContainText(decision==='ACCEPT'?'مغلق':'قيد المعالجة');
 await expect(page.locator('[data-org-case-response]')).toHaveCount(0);if(decision==='ACCEPT')await expect(page.locator('[data-org-case-reply]')).toHaveCount(0);
});

test('organization writers who did not request the case cannot see acceptance or objection controls',async({page})=>{
 const state=await install(page,{role:'OPERATOR'});state.requestCases[0].status='RESOLVED';state.requestCases[0].canRespondToResolution=false;
 await page.locator('[data-org-id="org-1"] [data-org-requests-open]').click();await expect(page.locator('[data-org-case-id="case-1"]')).toBeVisible();
 await expect(page.locator('[data-org-case-response]')).toHaveCount(0);await expect(page.locator('[data-org-case-reply]')).toHaveCount(1);
});

for (const authorized of [false, true]) test(`organization prepayment ${authorized ? 'requires explicit acceptance before opening checkout' : 'does not offer payment after the mandate lookup is denied'}`, async ({page}) => {
  const state = await install(page, {role:'VIEWER'});
  state.bookings.push({id:'booking-1',seats:2,status:'PENDING',updatedAt:'2026-11-21T00:00:00Z',trip:{title:'Test trip',startsAt:'2030-01-01T00:00:00Z'},participants:[]});
  const base = '**/api/v1/organizations/org-1/bookings/booking-1/prepayment', posted = [];
  await page.route(base+'/quote', route => authorized ? json(route,{policyVersion:'2026-11-21.1',quoteHash:'a'.repeat(64),snapshot:{
    kind:'TRIP',source:{id:'booking-1'},buyerOrganizationId:'org-1',amountMinor:10000,currency:'SAR',issuer:{legalName:'Test supplier'},
    refundPolicy:{snapshot:{version:'2026-11-21.1'}}}}) : json(route,{message:'تفويض مالي مطلوب'},403));
  await page.route(base, route => {posted.push(route.request().postDataJSON());return json(route,{status:'PENDING',checkoutUrl:'https://example.invalid/checkout'});});
  await page.locator('[data-org-id="org-1"] [data-org-bookings-open]').click();
  await page.locator('[data-org-quote]').click();
  if (!authorized) {
    await expect(page.locator('[data-org-quote]')).toBeEnabled();
    await expect(page.locator('[data-org-pay]')).toHaveCount(0);
    expect(posted).toHaveLength(0);
    return;
  }
  await expect(page.locator('[data-org-prepay]')).toContainText('Test supplier');
  expect(posted).toHaveLength(0);
  await page.locator('[data-org-pay]').click();
  await expect(page.locator('[data-org-prepay] a')).toHaveAttribute('href','https://example.invalid/checkout');
  expect(posted).toHaveLength(1);
  expect(posted[0]).toMatchObject({quoteHash:'a'.repeat(64),policyVersion:'2026-11-21.1'});
  expect(posted[0].requestId).toMatch(/^[a-f0-9-]{36}$/i);
});

for (const existing of [false,true]) test('organization opens the correct mandate form from its finance profile, existing=' + existing, async ({page}) => {
  const organization = await install(page);
  let template = existing ? {id:'mandate-template',version:1,status:'ACTIVE',department:'FINANCE',organizationId:'org-1',code:'ORG-BOOKING-FINANCIAL-MANDATE',titleAr:'تفويض',
    fields:[{key:'decision',type:'SELECT',labelAr:'القرار',options:['APPOINT','REVOKE']},{key:'limitMinor',type:'NUMBER',labelAr:'الحد'}]} : null;
  let creates = 0;
  await page.route('**/organizations/org-1/financial-profile', route => json(route, {currency:'SAR',taxStatus:'UNDECLARED',registrationStatus:'UNDECLARED',revision:1}));
  await page.route('**/documents/workspace', route => json(route, [organization.membership]));
  await page.route(/\/documents\/organizations\/org-1\/templates(?:\?.*)?$/, route => json(route, template ? [template] : []));
  await page.route('**/documents/templates', route => {
    creates++;
    template = {...route.request().postDataJSON(),id:'mandate-template',version:1,status:'ACTIVE'};
    return json(route, template, 201);
  });
  await page.route('**/documents/organizations/org-1/inventory', route => json(route, {organizationId:'org-1',observedAt:new Date().toISOString(),
    departments:[{code:'FINANCE',nameAr:'المالية',summary:{types:1,noRecord:1,pendingApproval:0},items:[{activeTemplateId:'mandate-template',
      code:'ORG-BOOKING-FINANCIAL-MANDATE',titleAr:'تفويض',templateStatus:'READY',recordStatus:'NO_RECORD',counts:{DRAFT:0,PENDING_APPROVAL:0,APPROVED:0,SIGNED:0,ARCHIVED:0}}]}]}));
  await page.locator('[data-org-financial-open]').click();
  const button = page.locator('[data-org-mandate-template]');
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.locator('[data-doc-template]')).toBeVisible();
  await expect(page.locator('[data-doc-template]')).toHaveValue('mandate-template');
  await expect(page.locator('[data-doc-fields] [name="decision"] option')).toHaveCount(2);
  await expect(page.locator('[data-doc-fields] [name="limitMinor"]')).toHaveAttribute('type','number');
  expect(creates).toBe(existing ? 0 : 1);
});

test('platform management reviews the signed version before applying a mandate decision', async ({page}) => {
  await install(page,{admin:true});
  const path = '**/organizations/org-1/booking-payment-mandates/signed-1';
  const posts = [];
  await page.route(path, route => json(route, {organizationId:'org-1',documentId:'signed-1',referenceNumber:'DOC-001',version:4,
    contentHash:'signed-hash',signedByAccountId:'org-signer',signedAt:'2026-11-01T12:00:00Z',
    terms:{decision:'REVOKE',accountId:'delegate',grantId:'original-grant'}}));
  await page.route(path+'/approve', route => {posts.push(route.request().postDataJSON()); return json(route,{grantId:'original-grant'});});
  const panel = page.locator('[data-admin-mandate]');
  await panel.locator('summary').click();
  await panel.locator('[name="issuer"]').fill('org-1');
  await panel.locator('[name="documentId"]').fill('signed-1');
  const approve = panel.locator('[data-mandate-approve]');
  await expect(approve).toBeDisabled();
  await panel.locator('[type="submit"]').click();
  await expect(panel.locator('[data-mandate-terms]')).toContainText('original-grant');
  await panel.locator('[name="documentId"]').fill('another');
  await expect(approve).toBeDisabled();
  await panel.locator('[name="documentId"]').fill('signed-1');
  await panel.locator('[type="submit"]').click();
  await approve.click();
  await expect(panel.locator('[data-mandate-status]')).toContainText('original-grant');
  expect(posts).toEqual([{expectedVersion:4,expectedContentHash:'signed-hash'}]);
});

test('invoice preview uses the selected seller and its logo while reporting is disconnected', async ({page}) => {
  await install(page);
  await page.route('**/organizations/org-1/financial-profile', route => json(route, {
    currency:'SAR', taxStatus:'UNDECLARED', registrationStatus:'UNDECLARED',revision:0,
  }));
  await page.route('**/organizations/org-1/invoice-preview-seller', route => json(route, {
    organizationId:'org-1',name:'مركز تجربة',displayName:'مركز تجربة',brandVersion:1,
    logo:{mimeType:'image/png',base64:'iVBORw0KGgoAAAANSUhEUgAAAAUAAAAFCAYAAACNbyblAAAAFUlEQVR4nGNkyJ/2nwENMKELUEEQAM9+Ag4W34bAAAAAAElFTkSuQmCC'},
  }));
  await page.locator('[data-org-financial-open]').click();
  await page.getByText('تجهيز الفوترة الإلكترونية',{exact:true}).click();
  const next = page.waitForEvent('popup');
  await page.locator('[data-invoice-preview]').click();
  const preview = await next;
  await expect(preview.getByRole('heading',{name:'مركز تجربة'})).toBeVisible();
  await expect(preview.locator('img.seller-logo')).toBeVisible();
  await expect(preview.locator('figure svg')).toBeVisible();
  await expect(preview.locator('[data-print]')).toBeEnabled();
  await preview.locator('[data-paper="a4"]').click();
  await expect(preview.locator('body')).toHaveClass('a4');
  await expect(preview.locator('.sum')).toContainText('747.50');
});

test('invoice preview discards a late identity response after the organization session ends', async ({page}) => {
  await install(page);
  await page.route('**/organizations/org-1/financial-profile', route => json(route, {
    currency:'SAR',taxStatus:'UNDECLARED',registrationStatus:'UNDECLARED',revision:0,
  }));
  await page.route('**/organizations/org-1/invoice-preview-seller', route => json(route, {
    organizationId:'org-1',name:'مركز تجربة',displayName:'مركز تجربة',brandVersion:1,logo:null,
  }));
  let identityRequest;
  await page.route('**/assets/document-identity-v2/invoice-print.json', route => { identityRequest = route; });
  await page.locator('[data-org-financial-open]').click();
  await page.getByText('تجهيز الفوترة الإلكترونية',{exact:true}).click();
  const next = page.waitForEvent('popup');
  await page.locator('[data-invoice-preview]').click();
  const preview = await next;
  await expect.poll(() => Boolean(identityRequest)).toBe(true);
  await page.evaluate(() => window.HydrolandAuth.terminateSession());
  await json(identityRequest, {css:'',logo:''});
  await expect.poll(() => preview.isClosed()).toBe(true);
});
