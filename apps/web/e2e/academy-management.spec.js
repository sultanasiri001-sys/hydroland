import {test,expect} from '@playwright/test';
import {openWorkspaceSwitcher} from './portal-test-helpers.js';
const root='/api/v1/training/academy';
const json=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
const node=(id,kind,parentId=null,extra={})=>({id,kind,parentId,code:id.toUpperCase(),title:id,description:'',state:'PUBLISHED',draftState:'PUBLISHED',revision:1,contentHash:'hash-'+id,...extra});
async function setup(page,{role='admin'}={}){
 const state={allowed:true,writes:[],mediaQuery:null,pending:null,hold:false,nodes:[node('ocean-navigation','DOMAIN'),node('synthetic-agency','AGENCY','ocean-navigation'),node('synthetic-course','COURSE','synthetic-agency',{centerOrganizationId:'center-a',courseCode:'NAV-SYNTHETIC',offerId:'offer-a',definition:{passingPercent:82,maximumAttempts:2,timeLimitMinutes:17,practicalRequirements:['NAVIGATION']}})],media:[]};
 await page.route('**/api/v1/**',route=>json(route,[]));
 await page.route('**/api/v1/auth/google/config',route=>json(route,{enabled:false}));
 await page.route(/\/api\/v1\/me$/,route=>json(route,{id:'academy-editor',status:'ACTIVE',person:{firstName:'مدير',lastName:'اختبار'},roleAssignments:state.allowed?[{role:role==='admin'?'ADMIN':'DIVE_CENTER',status:'ACTIVE'}]:[]}));
 await page.route('**/api/v1/me/diver-profile',route=>json(route,{profile:null,equipment:[]}));
 await page.route('**/api/v1/organizations/mine',route=>json(route,[{organizationId:'center-a',role:'OWNER',status:'ACTIVE',organization:{displayName:'المركز أ',status:'ACTIVE'}}]));
 await page.route('**/api/v1/store/provider/catalog',route=>json(route,{products:[],courses:[{id:'offer-a',title:'Navigation course',courseCode:'NAV-SYNTHETIC',organizationId:'center-a',catalogCourseId:'synthetic-course'}]}));
 await page.route('**/api/v1/center/me/overview',route=>json(route,{center:{displayName:'المركز أ'},metrics:{newBookings:0,tripsToday:0,activeMembers:1,totalTrips:0}}));
 await page.route('**/api/v1/training/academy/**',async route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname.slice(root.length),method=request.method();
  if(method!=='GET'){
   const body=request.postDataJSON();state.writes.push({path,body});
   if(path==='/admin/catalog'){const saved=node('new-node','DOMAIN',null,{...body,state:'DRAFT',draftState:'DRAFT'});state.nodes.push(saved);return json(route,saved,201);}
   if(path==='/media'){const row={id:'material-a',title:body.title,mimeType:body.mimeType,originalName:body.originalName,catalogAgencyId:body.catalogAgencyId,byteSize:100,revision:1,contentHash:'material-hash',state:'DRAFT',rightsReference:body.rightsReference};state.media.push(row);return json(route,row,201);}
   if(path==='/media/material-a/decision'){state.media[0].state='PUBLISHED';return json(route,state.media[0]);}
   if(path==='/admin/catalog/synthetic-course/offer-status')return json(route,{status:body.status});
   return json(route,{id:'saved'});
  }
  if(path==='/admin/centers')return json(route,{centers:[{id:'center-a',displayName:'المركز أ'},{id:'center-b',displayName:'المركز ب'}]});
  if(path==='/admin/offers')return json(route,{offers:[{id:'offer-a',title:'Navigation course',courseCode:'NAV-SYNTHETIC',organizationId:'center-a',catalogCourseId:'synthetic-course',updatedAt:'2030-01-01T00:00:00.000Z',status:'DRAFT'},{id:'offer-b',title:'Unrelated center',organizationId:'center-b'}]});
  if(path==='/admin/catalog'||path==='/center/catalog'){if(state.hold){state.pending=route;return;}return json(route,{nodes:state.nodes});}
  if(path==='/center/offers/offer-a/curricula')return json(route,[{id:'curriculum-a',title:'Navigation curriculum',version:1,state:'PUBLISHED',contentHash:'curriculum-hash',lessons:[]}]);
  if(path==='/media'){state.mediaQuery=url.search;return json(route,{items:state.media,nextCursor:null,maxBytes:8388608});}
  if(path==='/assessments/centers/center-a/questions')return json(route,{questions:[{id:'question-a',bankKey:'navigation',state:'PUBLISHED',version:1,contentHash:'question-hash',question:{prompt:'اتجاه الريح',type:'SINGLE_CHOICE',options:[{id:'a',text:'شمال'},{id:'b',text:'جنوب'}],correctOptionId:'a'}}]});
  if(path==='/assessments/curricula/curriculum-a/exams')return json(route,{exams:[]});
  if(path==='/review/queue')return json(route,[]);
  if(path==='/assessments/review/queue')return json(route,{questions:[],exams:[]});
  if(path==='/live/configuration')return json(route,{connectionState:'NOT_CONNECTED',configured:false,operationallyAuthorized:false});
  if(path==='/live/manageable-sessions')return json(route,{sessions:[]});
  return json(route,{enrollments:[],results:[]});
 });
 await page.goto('/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>Boolean(window.HydrolandAcademyAdmin&&window.HydrolandRoleDashboards&&window.HydrolandProfile));
 await page.evaluate(async()=>{window.HydrolandAuth.acceptSession({accessToken:'academy-management',refreshToken:'academy-management-refresh'},window.HydrolandAuth.beginAuthAttempt());await window.HydrolandProfile.load();});
 await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="'+role+'"]').click();await expect(page.locator('.hl-role-dashboard[data-role="'+role+'"]')).toBeVisible();
 if(role==='admin'){
  const link=page.locator('[data-portal-label="أكاديمية التدريب"]');if(page.viewportSize().width<1000)await page.locator('.hl-role-dashboard [data-portal-menu]').click();await link.click();
 }else{const entry=page.locator('[data-portal-label="التدريب والدورات"]');await entry.click();await page.locator('[data-center-training-route="content"]').click();}
 await expect(page.locator('#hl-academy-management')).toBeVisible();await expect(page.locator('[data-academy-form="'+(role==='admin'?'catalog':'curriculum')+'"]')).toBeVisible();return state;
}
for(const width of [1440,390])test('No-Code arbitrary fields and scoped authored forms preserve policy and opaque content at '+width+'px',async({page})=>{
 await page.setViewportSize({width,height:900});const state=await setup(page);const panel=page.locator('#hl-academy-management'),form=panel.locator('[data-academy-form="catalog"]');
 await form.locator('[name=kind]').selectOption('COURSE');await form.locator('[name=parentId]').selectOption('synthetic-agency');await form.locator('[name=centerOrganizationId]').selectOption('center-a');await form.locator('[name=code]').fill('UNKNOWN-NAVIGATION');await form.locator('[name=title]').fill('<img src=x onerror=alert(1)> مجال ملاحة جديد');await form.locator('[name=description]').fill('نموذج اصطناعي لا يرتبط بجهة خارجية');await form.locator('summary').click();await form.locator('[name=credentialIssuer]').fill('SYNTHETIC-NAV');await form.locator('[name=credentialTitle]').fill('Synthetic navigation prerequisite');await form.getByRole('button',{name:'إنشاء عنصر',exact:true}).click();
 await expect(panel.locator('[data-academy-node="new-node"]')).toContainText('<img src=x');await expect(panel.locator('[data-academy-node="new-node"] img')).toHaveCount(0);expect(state.writes[0].body.kind).toBe('COURSE');expect(state.writes[0].body.definition.requiredCredentials).toEqual([{issuer:'SYNTHETIC-NAV',title:'Synthetic navigation prerequisite'}]);expect(state.writes[0].body.definition).not.toHaveProperty('requiredCredentialTitles');expect(state.writes[0].body.centerOrganizationId).toBe('center-a');
 await panel.locator('[data-academy-tab="exams"]').click();const exam=panel.locator('[data-academy-form="exam"]');await expect(exam.locator('[name=passPercent]')).toHaveValue('82');await expect(exam.locator('[name=maxAttempts]')).toHaveValue('2');await expect(exam.locator('[name=timeLimitMinutes]')).toHaveValue('17');await expect(exam.locator('[name=requiredPracticalCodes]')).toHaveValue('NAVIGATION');
 const courseSelect=panel.locator('[data-academy-offer]');await expect(courseSelect.locator('option[value="offer-b"]')).toHaveCount(0);
 expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
 await page.evaluate(()=>window.HydrolandI18n.setLocale('en'));await expect(panel.getByRole('button',{name:'Question bank and exams',exact:true})).toBeVisible();await expect(exam.locator('[name=passPercent]')).toHaveValue('82');
 await page.evaluate(()=>window.HydrolandAuth.terminateSession());await expect(panel).toHaveCount(0);
});
test('private library upload is agency scoped and independent decision pins content hash and revision',async({page})=>{
 const state=await setup(page);const panel=page.locator('#hl-academy-management');await panel.locator('[data-academy-tab="library"]').click();const form=panel.locator('[data-academy-form="media"]');await expect(form).toBeVisible();expect(new URLSearchParams(state.mediaQuery).get('centerOrganizationId')).toBe('center-a');
 await form.locator('[name=catalogAgencyId]').selectOption('synthetic-agency');await form.locator('[name=title]').fill('Synthetic private guide');await form.locator('[name=rightsReference]').fill('SYNTHETIC LICENSE');await form.locator('[name=rightsValidUntil]').fill('2030-12-01T12:00');await form.locator('[name=file]').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nsynthetic test only\n%%EOF')});await form.getByRole('button',{name:'رفع مادة خاصة',exact:true}).click();
 const row=panel.locator('[data-academy-media="material-a"]');await expect(row).toBeVisible();expect(state.writes[0].body.catalogAgencyId).toBe('synthetic-agency');expect(state.writes[0].body.centerOrganizationId).toBe('center-a');await row.locator('[name=reviewReference]').fill('Synthetic independent review');await row.locator('[name=fileSafetyReference]').fill('Synthetic safety inspection');await row.locator('[name=reviewed]').check();await row.getByRole('button',{name:'نشر',exact:true}).click();await expect(row).toContainText('منشور');expect(state.writes[1].body).toMatchObject({expectedContentHash:'material-hash',expectedRevision:1,reviewed:true,fileSafetyReference:'Synthetic safety inspection'});
});
test('revoked or navigated administration cannot restore private data from late responses',async({page})=>{
 const state=await setup(page);state.hold=true;await page.locator('[data-academy-action="refresh"]').click();await expect.poll(()=>Boolean(state.pending)).toBe(true);await page.locator('[data-portal-label="مركز القيادة والتحكم"]').click();await expect(page.locator('#hl-academy-management')).toHaveCount(0);await json(state.pending,{nodes:state.nodes});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));await expect(page.locator('#hl-academy-management')).toHaveCount(0);expect(state.writes).toHaveLength(0);
 state.hold=false;state.allowed=false;await page.evaluate(()=>window.HydrolandAcademyAdmin.open('admin'));await expect(page.locator('#hl-academy-management')).toHaveCount(0);expect(state.writes).toHaveLength(0);
});
test('center author reaches same content workspace and has no platform catalog or reviewer controls',async({page})=>{
 const state=await setup(page,{role:'center'}),panel=page.locator('#hl-academy-management');await expect(panel.locator('[data-academy-tab="catalog"]')).toHaveCount(0);await expect(panel.locator('[data-academy-tab="review"]')).toHaveCount(0);await panel.locator('[data-academy-tab="exams"]').click();await expect(panel.locator('[data-academy-form="question"]')).toBeVisible();await expect(panel.locator('[data-academy-form="decision"]')).toHaveCount(0);state.allowed=false;await panel.locator('[data-academy-action="refresh"]').click();await expect(panel).toHaveCount(0);expect(state.writes).toHaveLength(0);
});

test('a detached draft cannot write after deferred authorization and tab or center changes',async({page})=>{const state=await setup(page),panel=page.locator('#hl-academy-management'),form=panel.locator('[data-academy-form="catalog"]');await form.locator('[name=code]').fill('OLD-DRAFT');await form.locator('[name=title]').fill('Old draft');await page.evaluate(()=>{const access=window.HydrolandPortalAccess,original=access.authorizeRole;let held=false;access.authorizeRole=async(...args)=>{if(!held){held=true;await new Promise(resolve=>window.releaseAcademyAuthorization=resolve);}return original(...args);};});await form.getByRole('button',{name:'إنشاء عنصر',exact:true}).click();await expect.poll(()=>page.evaluate(()=>typeof window.releaseAcademyAuthorization==='function')).toBe(true);await panel.locator('[data-academy-tab="library"]').click();await expect(panel.locator('[data-academy-form="media"]')).toBeVisible();await panel.locator('[data-academy-center]').selectOption('center-b');await page.evaluate(()=>window.releaseAcademyAuthorization());await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));expect(state.writes).toHaveLength(0);await expect(panel.locator('[data-academy-form="catalog"]')).toHaveCount(0);});
