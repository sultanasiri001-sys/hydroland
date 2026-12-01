// Real browser -> loopback same-origin proxy -> actual Nest -> disposable PostgreSQL.
// Product data is created through ordinary UI forms; no API response is mocked.
import {test,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openWorkspaceSwitcher} from './portal-test-helpers.js';

const reference='SYNTHETIC_BROWSER_QA_ONLY_NO_REAL_RIGHTS_OR_AUTHORITY';
const form=(page,name)=>page.locator('#hl-academy-management [data-academy-form="'+name+'"]');
const panel=page=>page.locator('#hl-academy-management');
const privatePanel=page=>page.locator('[data-academy-private]');
const input=(host,name)=>host.locator('[name="'+name+'"]');
const localDate=value=>new Date(value).toISOString().slice(0,16);
let f;
let createAcademyAcceptanceFixture,runtimeFingerprint;
test.beforeAll(async()=>{
  // Bypass Playwright's CommonJS transform for the shared native ESM fixture.
  ({createAcademyAcceptanceFixture,runtimeFingerprint}=await new Function('specifier','return import(specifier)')(pathToFileURL(resolve(__dirname,'../../api/scripts/academy-complete-test-support.mjs')).href));
});

async function boot(context,actor,role='admin',locale='ar'){
  console.log('LIVE academy authenticated browser',role,locale);
  await context.addInitScript(({base,locale})=>{window.HYDROLAND_API_BASE=base;localStorage.setItem('hydroland.locale',locale);},{base:f.site+'/api/v1',locale});
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(['data:','blob:','about:'].includes(url.protocol)||url.origin===f.site)return route.continue();
    f.blockedExternal.push({origin:url.origin,type:route.request().resourceType()});return route.abort('blockedbyclient');
  });
  const page=await context.newPage();
  page.setDefaultTimeout(15_000);
  page.on('pageerror',error=>console.log('LIVE page error',error.message));
  await page.goto(f.site,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.HydrolandAuth&&window.HydrolandProfile&&window.HydrolandI18n&&window.HydrolandTraining));
  await page.evaluate(async({session,locale})=>{const auth=window.HydrolandAuth;auth.acceptSession(session,auth.beginAuthAttempt());await window.HydrolandProfile.load();window.HydrolandI18n.setLocale(locale);},{session:actor.session,locale});
  if(role==='admin'){
    await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="admin"]').click();
    await expect.poll(()=>page.evaluate(()=>window.HydrolandPortalAccess.getCurrentRole())).toBe('admin');
    const nav=page.locator('[data-portal-label="أكاديمية التدريب"]');
    await expect(nav).toBeVisible();await nav.click();await expect(panel(page)).toBeVisible();
    await ready(page);
  }else{
    await page.evaluate(()=>window.HydrolandTraining.reload('student'));
    const entry=page.locator('#navigation a[href="#training"]');
    if(!await entry.isVisible())await page.locator('#menu').click();
    await entry.click();
    await expect(page.locator('.hl-training')).toBeVisible();
  }
  return page;
}
async function ready(page){await expect(panel(page).locator('[data-academy-management-content]')).not.toHaveAttribute('aria-busy','true');await expect(panel(page).locator('[data-academy-feedback][role="alert"]')).toHaveCount(0);}
async function tab(page,name){await panel(page).locator('[data-academy-tab="'+name+'"]').click();await ready(page);}
async function refresh(page){await panel(page).locator('[data-academy-action="refresh"]').click();await ready(page);}
async function save(page,host,url,method='POST',button='button[type="submit"]'){
  console.log('LIVE academy UI command',method,url);
  const submitted=await host.elementHandle();expect(submitted).not.toBeNull();
  const fullPath=url.startsWith('/training/')?url:'/training/academy'+url;
  const responsePromise=page.waitForResponse(response=>response.request().method()===method&&new URL(response.url()).pathname===('/api/v1'+fullPath),{timeout:15_000});
  await host.locator(button).click();const response=await responsePromise;
  expect(response.ok(),await response.text()).toBeTruthy();const value=await response.json();
  await expect.poll(()=>submitted.evaluate(node=>node.isConnected)).toBe(false);await submitted.dispose();await ready(page);
  await expect(panel(page).locator('[data-academy-feedback]')).toHaveText(/تم حفظ الإجراء\.|The action was saved\./);return value;
}
async function nodeDecision(page,node,outcome){
  const action={SUBMIT:'submit-node',PUBLISH:'publish-node',ARCHIVE:'archive-node'}[outcome];
  const row=panel(page).locator('[data-academy-node="'+node.id+'"]');
  await row.locator('[data-academy-action="'+action+'"]').click();
  const decision=row.locator('[data-academy-form="node-decision"]');
  await input(decision,'reviewReference').fill(reference);await input(decision,'reviewed').check();
  return save(page,decision,'/admin/catalog/'+node.id+'/decision');
}
async function createNode(author,reviewer,body){
  await tab(author,'catalog');const host=form(author,'catalog');
  await input(host,'kind').selectOption(body.kind);await input(host,'code').fill(body.code);await input(host,'title').fill(body.title);
  if(body.parentId)await input(host,'parentId').selectOption(body.parentId);
  if(body.kind==='COURSE')await input(host,'centerOrganizationId').selectOption(f.center.id);
  if(body.definition){await host.locator('details > summary').click();for(const[key,value]of Object.entries(body.definition))await input(host,key).fill(Array.isArray(value)?value.join('\n'):String(value));}
  let node=await save(author,host,'/admin/catalog');node=node.node??node;
  node=await nodeDecision(author,node,'SUBMIT');
  await tab(reviewer,'catalog');await refresh(reviewer);node=await nodeDecision(reviewer,node,'PUBLISH');
  await refresh(author);return node.node??node;
}
async function independentReview(page,kind,id,url,fileSafety=false){
  const host=panel(page).locator('[data-academy-form="decision"][data-kind="'+kind+'"][data-id="'+id+'"]');
  await input(host,'reviewReference').fill(reference);if(fileSafety)await input(host,'fileSafetyReference').fill(reference);
  await input(host,'reviewed').check();return save(page,host,url,'POST','button[value="PUBLISH"]');
}
async function selectScope(page,offerId,curriculumId){
  const center=panel(page).locator('[data-academy-center]');
  if(await center.inputValue()!==f.center.id){await center.selectOption(f.center.id);await ready(page);}
  const offer=panel(page).locator('[data-academy-offer]');
  if(await offer.inputValue()!==offerId){await offer.selectOption(offerId);await ready(page);}
  if(curriculumId){const curriculum=panel(page).locator('select[data-academy-curriculum]');if(await curriculum.inputValue()!==curriculumId){await curriculum.selectOption(curriculumId);await ready(page);}}
}
async function screenshot(page,testInfo,name){await page.screenshot({path:testInfo.outputPath(name+'.png'),fullPage:true});await testInfo.attach(name,{path:testInfo.outputPath(name+'.png'),contentType:'image/png'});}
async function elementScreenshot(locator,testInfo,name){await locator.evaluate(node=>node.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));await locator.screenshot({path:testInfo.outputPath(name+'.png')});await testInfo.attach(name,{path:testInfo.outputPath(name+'.png'),contentType:'image/png'});}
async function noOverflow(page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();}

test('No-Code academy completes real non-diving author, independent reviewer and learner journey in Arabic and English on desktop and mobile',async({browser},testInfo)=>{
  f=await createAcademyAcceptanceFixture({serveWeb:true});
  const runtime=await runtimeFingerprint(),contexts=[];
  const context=async options=>{const c=await browser.newContext(options);contexts.push(c);return c;};
  try{
    const author=await boot(await context({viewport:{width:1440,height:1000}}),f.author);
    const reviewer=await boot(await context({viewport:{width:1440,height:1000}}),f.reviewer,'admin','en');
    const suffix=randomUUID().slice(0,8).toUpperCase(),courseCode='QA_NAV_'+suffix;
    const domain=await createNode(author,reviewer,{kind:'DOMAIN',code:'QA_DOMAIN_'+suffix,title:'اختبار اصطناعي: الملاحة البحرية '+suffix});
    const agency=await createNode(author,reviewer,{kind:'AGENCY',code:'QA_NEW_AGENCY_'+suffix,title:'Synthetic newly configured navigation agency '+suffix,parentId:domain.id});
    const requiredExamKey='QA_EXAM_'+suffix;
    const course=await createNode(author,reviewer,{kind:'COURSE',code:courseCode,title:'Synthetic maritime navigation course '+suffix,parentId:agency.id,definition:{minimumAge:18,passingPercent:70,maximumAttempts:2,timeLimitMinutes:10,requiredExamKeys:[requiredExamKey]}});
    expect(course.state).toBe('PUBLISHED');
    expect(course.definition.requiredExamKeys).toEqual([requiredExamKey]);
    await screenshot(author,testInfo,'01-arbitrary-domain-agency-course-ar-desktop');
    const row=panel(author).locator('[data-academy-node="'+course.id+'"]');
    await row.locator('[data-academy-action="edit-node"]').click();
    const policyEditor=form(author,'catalog');await policyEditor.locator('details > summary').click();
    await expect(input(policyEditor,'requiredExamKeys')).toHaveValue(requiredExamKey);
    await elementScreenshot(input(policyEditor,'requiredExamKeys').locator('xpath=..'),testInfo,'01b-required-formal-exam-policy-ar-detail');
    await policyEditor.locator('[data-academy-action="cancel-node-edit"]').click();
    await row.locator('[data-academy-action="offer-node"]').click();let host=form(author,'offer');
    for(const[key,value]of Object.entries({description:reference,locationName:'Synthetic loopback laboratory',startsAt:localDate(f.dates.startsAt),endsAt:localDate(f.dates.endsAt),capacity:'10',priceMinor:'0'}))await input(host,key).fill(value);
    const provision=await save(author,host,'/admin/catalog/'+course.id+'/offer');const offerId=provision.offerId;
    await row.locator('[data-academy-action="publish-offer"]').click();host=form(author,'offer-status');await input(host,'reason').fill(reference);
    await save(author,host,'/admin/catalog/'+course.id+'/offer-status');
    await expect(row.locator('[data-academy-action="stop-offer"]')).toBeVisible();

    const clip=JSON.parse(await readFile(resolve(__dirname,'fixtures/academy-synthetic-clip.json'),'utf8'));
    await tab(author,'library');host=form(author,'media');
    await input(host,'catalogAgencyId').selectOption(agency.id);await input(host,'title').fill('Synthetic private blue clip '+suffix);
    await input(host,'file').setInputFiles({name:clip.name,mimeType:clip.mimeType,buffer:Buffer.from(clip.base64,'base64')});
    await input(host,'rightsReference').fill(reference);await input(host,'rightsValidUntil').fill(localDate(f.dates.validUntil));
    const media=await save(author,host,'/media');
    await tab(reviewer,'library');await refresh(reviewer);
    await independentReview(reviewer,'media',media.id,'/media/'+media.id+'/decision',true);

    await tab(author,'curricula');await selectScope(author,offerId);host=form(author,'curriculum');
    await input(host,'title').fill('Synthetic navigation curriculum v1 '+suffix);await input(host,'rightsReference').fill(reference);await input(host,'rightsValidUntil').fill(localDate(f.dates.validUntil));
    let lessonEditor=host.locator('[data-academy-lesson-editor="0"]');await input(lessonEditor,'lessonTitle').fill('Synthetic safe text lesson');await input(lessonEditor,'lessonText').fill('<img src=x onerror=alert(1)> SYNTHETIC_BROWSER_PRIVATE_TEXT');
    await host.locator('[data-academy-action="lesson-add"]').click();host=form(author,'curriculum');lessonEditor=host.locator('[data-academy-lesson-editor="1"]');
    await input(lessonEditor,'lessonTitle').fill('Synthetic PDF lesson');await input(lessonEditor,'lessonPdf').setInputFiles({name:'synthetic-test-only.pdf',mimeType:'application/pdf',buffer:f.pdfBytes});
    await host.locator('[data-academy-action="lesson-add"]').click();host=form(author,'curriculum');lessonEditor=host.locator('[data-academy-lesson-editor="2"]');
    await input(lessonEditor,'lessonTitle').fill('Synthetic private video lesson');await input(lessonEditor,'lessonMedia').selectOption(media.id);
    await host.locator('[data-academy-lesson-editor="2"] [data-academy-action="lesson-up"]').click();host=form(author,'curriculum');
    await host.locator('[data-academy-lesson-editor="1"] [data-academy-action="lesson-down"]').click();host=form(author,'curriculum');
    await expect(input(host.locator('[data-academy-lesson-editor="2"]'),'lessonTitle')).toHaveValue('Synthetic private video lesson');
    const curriculum=await save(author,host,'/center/offers/'+offerId+'/curricula');
    await tab(reviewer,'review');await refresh(reviewer);
    await panel(reviewer).locator('[data-academy-action="review-curriculum"][data-id="'+curriculum.id+'"]').click();await ready(reviewer);
    await expect(panel(reviewer).locator('[data-academy-version-preview="'+curriculum.id+'"]')).toContainText('Synthetic safe text lesson');
    await independentReview(reviewer,'curriculum',curriculum.id,'/review/curricula/'+curriculum.id+'/decision',true);
    await screenshot(reviewer,testInfo,'02-independent-review-en-desktop');

    await tab(author,'exams');await selectScope(author,offerId,curriculum.id);host=form(author,'question');
    await input(host,'bankKey').fill('QA_QUESTION_'+suffix);await input(host,'prompt').fill('Synthetic navigation: select the reviewed answer');
    for(const[index,text]of ['Synthetic correct answer','Synthetic incorrect answer','Synthetic third answer','Synthetic fourth answer'].entries())await host.locator('[name="optionText"]').nth(index).fill(text);
    await input(host,'correctOptionId').selectOption('a');await input(host,'explanation').fill('SYNTHETIC_PRIVATE_ANSWER_EXPLANATION');
    const question=await save(author,host,'/assessments/centers/'+f.center.id+'/questions');
    await tab(reviewer,'review');await refresh(reviewer);await independentReview(reviewer,'question',question.id,'/assessments/questions/'+question.id+'/decision');
    await tab(author,'exams');await refresh(author);await selectScope(author,offerId,curriculum.id);host=form(author,'exam');
    for(const[key,value]of Object.entries({examKey:requiredExamKey,title:'Synthetic navigation exam '+suffix,passPercent:'70',maxAttempts:'2',timeLimitMinutes:'10'}))await input(host,key).fill(value);
    await host.locator('[name="questionVersionId"][value="'+question.id+'"]').check();
    const exam=await save(author,host,'/assessments/curricula/'+curriculum.id+'/exams');
    await tab(reviewer,'review');await refresh(reviewer);await independentReview(reviewer,'exam',exam.id,'/assessments/exams/'+exam.id+'/decision');

    const student=await boot(await context({viewport:{width:1440,height:1000}}),f.student,'student');
    const catalog=student.locator('[data-academy-course="'+course.id+'"]');await expect(catalog).toContainText(course.title);
    const enrollmentResponse=student.waitForResponse(response=>response.request().method()==='POST'&&new URL(response.url()).pathname==='/api/v1/store/courses/'+offerId+'/enroll');
    await catalog.locator('[data-catalog-confirm]').check();await catalog.locator('[data-catalog-enroll]').click();
    const enrolled=await enrollmentResponse;expect(enrolled.ok(),await enrolled.text()).toBeTruthy();const enrollment=await enrolled.json();
    await f.clearEnrollment(enrollment,f.student); // Synthetic admission/source setup, explicitly outside the No-Code authoring claim.
    await tab(author,'enrollments');await selectScope(author,offerId,curriculum.id);host=form(author,'binding');await input(host,'enrollmentId').selectOption(enrollment.id);
    await save(author,host,'/center/enrollments/'+enrollment.id+'/binding');
    await student.evaluate(()=>window.HydrolandTraining.reload('student'));
    await student.locator('[data-academy-open="'+enrollment.id+'"]').click();
    await expect(privatePanel(student)).toContainText(curriculum.title);
    await expect(privatePanel(student).locator('[data-learning-exam="'+exam.id+'"] [data-academy-exam-requirement="required"]')).toHaveText('مطلوب لإتمام الدورة');
    const manifest=f.ok(await f.call(f.student,'/training/academy/mine/enrollments/'+enrollment.id));
    const original=JSON.stringify(await Promise.all([f.db.trainingEnrollment.findUnique({where:{id:enrollment.id}}),f.db.trainingRecord.findMany(),f.db.trainingSkill.findMany(),f.db.trainingSession.findMany(),f.db.trainingCertificate.findMany(),f.db.financeEntry.findMany()]));
    for(const lesson of manifest.lessons){
      await privatePanel(student).locator('[data-academy-lesson="'+lesson.id+'"]').click();
      if(lesson.sequence===1){await expect(privatePanel(student).locator('[data-academy-text]')).toContainText('<img src=x onerror=alert(1)>');await expect(privatePanel(student).locator('img')).toHaveCount(0);}
      if(lesson.sequence===2){const download=student.waitForEvent('download');await privatePanel(student).locator('[data-academy-pdf]').click();const saved=await download;expect(await saved.failure()).toBeNull();}
      if(lesson.sequence===3){await privatePanel(student).locator('[data-academy-media]').click();const video=privatePanel(student).locator('video');await expect(video).toBeVisible();await expect.poll(()=>video.evaluate(node=>node.readyState)).toBeGreaterThan(0);expect(await video.getAttribute('src')).toMatch(/^blob:/);await video.evaluate(node=>node.play());await expect.poll(()=>video.evaluate(node=>node.currentTime)).toBeGreaterThan(0);await screenshot(student,testInfo,'03-private-video-ar-desktop');}
      await privatePanel(student).locator('[data-academy-ack]').click();await expect(privatePanel(student)).toContainText('تم تسجيل إقرار القراءة');
    }
    await privatePanel(student).locator('[data-learning-refresh]').click();
    await privatePanel(student).locator('[data-exam-confirm="'+exam.id+'"]').check();await privatePanel(student).locator('[data-exam-start="'+exam.id+'"]').click();
    await expect(privatePanel(student).locator('[data-academy-exam-form]')).toBeVisible();
    expect(await privatePanel(student).textContent()).not.toContain('SYNTHETIC_PRIVATE_ANSWER_EXPLANATION');
    await privatePanel(student).locator('[data-academy-question] input[value="a"]').check();await privatePanel(student).locator('[data-academy-exam-form] [name="reviewed"]').check();await privatePanel(student).locator('[data-exam-submit]').click();
    await expect(privatePanel(student).locator('[data-academy-exam-result]')).toContainText('100%');
    await screenshot(student,testInfo,'04-passed-exam-ar-desktop');
    expect(JSON.stringify(await Promise.all([f.db.trainingEnrollment.findUnique({where:{id:enrollment.id}}),f.db.trainingRecord.findMany(),f.db.trainingSkill.findMany(),f.db.trainingSession.findMany(),f.db.trainingCertificate.findMany(),f.db.financeEntry.findMany()]))).toBe(original);

    const mobile=await boot(await context({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1}),f.student,'student','en');
    await mobile.locator('[data-academy-open="'+enrollment.id+'"]').click();await expect(privatePanel(mobile)).toContainText('Synthetic navigation curriculum');
    await expect(privatePanel(mobile)).toContainText('Learning and assessments');await expect(privatePanel(mobile)).toContainText('Passed');await noOverflow(mobile);
    await expect(privatePanel(mobile).locator('[data-learning-exam="'+exam.id+'"] [data-academy-exam-requirement="required"]')).toHaveText('Required for course completion');
    await elementScreenshot(privatePanel(mobile).locator('[data-learning-exam="'+exam.id+'"]'),testInfo,'05e-required-formal-exam-en-mobile-detail');
    await screenshot(mobile,testInfo,'05-learning-result-en-mobile');
    await elementScreenshot(privatePanel(mobile).locator('[data-academy-learning] > .hl-academy-box').first(),testInfo,'05b-learning-progress-en-mobile-detail');
    await elementScreenshot(privatePanel(mobile).locator('[data-academy-exam-result]'),testInfo,'05c-exam-grade-en-mobile-detail');
    await elementScreenshot(mobile.locator('.hl-training-grid'),testInfo,'05d-original-course-progress-en-mobile-detail');
    await mobile.evaluate(()=>window.HydrolandI18n.setLocale('ar'));await noOverflow(mobile);await screenshot(mobile,testInfo,'06-learning-result-ar-mobile');
    await elementScreenshot(privatePanel(mobile).locator('[data-academy-learning] > .hl-academy-box').first(),testInfo,'06b-learning-progress-ar-mobile-detail');
    await elementScreenshot(privatePanel(mobile).locator('[data-academy-exam-result]'),testInfo,'06c-exam-grade-ar-mobile-detail');
    await elementScreenshot(mobile.locator('.hl-training-grid'),testInfo,'06d-original-course-progress-ar-mobile-detail');
    await author.setViewportSize({width:390,height:844});await author.evaluate(()=>window.HydrolandI18n.setLocale('en'));await tab(author,'catalog');await noOverflow(author);await screenshot(author,testInfo,'07-management-en-mobile');
    await author.evaluate(()=>window.HydrolandI18n.setLocale('ar'));await noOverflow(author);await screenshot(author,testInfo,'07b-management-ar-mobile');

    await author.setViewportSize({width:1440,height:1000});await tab(author,'curricula');await selectScope(author,offerId);
    await panel(author).locator('[data-academy-action="copy-curriculum"][data-id="'+curriculum.id+'"]').click();await ready(author);
    host=form(author,'curriculum');await expect(input(host,'title')).toHaveValue(curriculum.title);
    const revisedTitle='Synthetic navigation curriculum v2 '+suffix;
    await input(host,'title').fill(revisedTitle);await input(host,'rightsReference').fill(reference);await input(host,'rightsValidUntil').fill(localDate(f.dates.validUntil));
    const revised=await save(author,host,'/center/offers/'+offerId+'/curricula');expect(revised.version).toBe(2);expect(revised.title).toBe(revisedTitle);
    await tab(reviewer,'review');await refresh(reviewer);await independentReview(reviewer,'curriculum',revised.id,'/review/curricula/'+revised.id+'/decision',true);
    expect((await f.db.academyEnrollmentBinding.findUniqueOrThrow({where:{enrollmentId:enrollment.id}})).curriculumVersionId).toBe(curriculum.id);
    await privatePanel(mobile).locator('[data-academy-close]').click();await mobile.locator('[data-academy-open="'+enrollment.id+'"]').click();
    await expect(privatePanel(mobile)).toContainText(curriculum.title);await expect(privatePanel(mobile)).not.toContainText(revised.title);
    await screenshot(mobile,testInfo,'08-new-version-preserves-original-learner-binding');
    await tab(author,'catalog');await nodeDecision(author,agency,'ARCHIVE');
    await mobile.locator('[data-academy-lesson]').first().click();await expect(privatePanel(mobile).locator('[role="alert"]')).toBeVisible();await expect(privatePanel(mobile).locator('[data-academy-text]')).toHaveCount(0);
    await screenshot(mobile,testInfo,'09-archived-agency-blocks-private-access');
    expect(await f.db.academyCurriculumVersion.count({where:{offerId}})).toBe(2);expect(await f.db.academyLessonAcknowledgement.count({where:{enrollmentId:enrollment.id}})).toBe(3);
    const grades=f.ok(await f.call(f.student,'/training/academy/assessments/mine/enrollments/'+enrollment.id+'/results'));expect(JSON.stringify(grades)).toContain('100');
    const after=await runtimeFingerprint();assert.equal(after.hash,runtime.hash);expect(f.externalAttempts).toEqual([]);
    const evidence={suite:'ACADEMY_COMPLETE_LIVE_BROWSER_NO_CODE',synthetic:true,realNestHttpPostgreSQL:true,mockedApiResponses:0,responsiveWeb:true,nativeMobileDeviceAcceptance:false,nonDivingDomainId:domain.id,newAgencyId:agency.id,courseId:course.id,requiredExamKey,formalRequirementConfiguredThroughUi:true,requiredLearnerBadgeVerified:true,actions:['UI domain/agency/course creation','UI independent publication','UI original offer activation','UI private media upload/publication','UI ordered text/PDF/video curriculum','UI independent curriculum publication','UI question/exam authoring and independent publication','UI native student enrollment','UI curriculum assignment after synthetic admission/consent gate','UI private PDF download and genuine blob video playback','UI exact-revision reading acknowledgement','UI timed exam start/submission and server 100% grade','AR/EN desktop/mobile screenshots','UI new curriculum version and independent publication','UI agency archive immediately denies access'],runtimeCodeUnchanged:true,runtimeBefore:runtime.hash,runtimeAfter:after.hash,originalTrainingAndFinanceUnchanged:true,requests:f.requests,blockedThirdPartyResources:f.blockedExternal,limitations:['Admission activation and approved participation sources are synthetic test preconditions.','No genuine content rights, external agency accreditation, real Zoom call, real practical sign-off or operational certificate acceptance is claimed.']};
    await testInfo.attach('real-api-no-code-evidence',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
  }finally{await Promise.allSettled(contexts.map(c=>c.close()));await f.close();}
});

test('No-Code operational sources are authored as structured non-water profiles, independently approved and pinned to the matching new agency course',async({browser},testInfo)=>{
  f=await createAcademyAcceptanceFixture({serveWeb:true});
  const runtime=await runtimeFingerprint(),contexts=[];
  const context=async options=>{const c=await browser.newContext(options);contexts.push(c);return c;};
  const snapshot=async()=>JSON.stringify(await Promise.all([f.db.trainingEnrollment.findMany(),f.db.trainingRecord.findMany(),f.db.trainingStage.findMany(),f.db.trainingSession.findMany(),f.db.trainingSkill.findMany(),f.db.trainingCertificate.findMany(),f.db.financeEntry.findMany(),f.db.commerceCollectionEvidence.findMany()]));
  try{
    const author=await boot(await context({viewport:{width:1440,height:1000}}),f.author);
    const reviewer=await boot(await context({viewport:{width:1440,height:1000}}),f.reviewer,'admin','en');
    const suffix=randomUUID().slice(0,8).toUpperCase(),courseCode='QA_ONLINE_NAV_'+suffix;
    const before=await snapshot();
    const domain=await createNode(author,reviewer,{kind:'DOMAIN',code:'QA_SOURCE_FIELD_'+suffix,title:'Synthetic non-water maritime navigation field '+suffix});
    const agency=await createNode(author,reviewer,{kind:'AGENCY',code:'QA_NAV_AGENCY_'+suffix,title:'Synthetic new navigation agency for source review '+suffix,parentId:domain.id});
    await tab(author,'catalog');let host=form(author,'catalog');
    await input(host,'kind').selectOption('COURSE');await input(host,'code').fill(courseCode);await input(host,'title').fill('Synthetic source-governed online navigation '+suffix);
    await input(host,'parentId').selectOption(agency.id);await input(host,'centerOrganizationId').selectOption(f.center.id);
    let course=await save(author,host,'/admin/catalog');course=course.node??course;

    await tab(author,'standards');host=form(author,'operational-standard');
    await expect(host.locator('textarea[name="profile"],textarea[name="json"]')).toHaveCount(0);
    await input(host,'agencyCode').selectOption(agency.code.toUpperCase());
    for(const[name,value]of Object.entries({programCode:courseCode,level:'SYNTHETIC_NON_WATER_NAV',edition:'SYNTHETIC_TEST_1',minimumAge:'18',minimumCompletedSessions:'1',instructorCredentialTitles:'SYNTHETIC_NAV_INSTRUCTOR',requiredSkillCodes:'SYNTHETIC_NAV_SKILL',reason:reference}))await input(host,name).fill(value);
    const source=host.locator('[data-standard-source]').first();
    await input(source,'sourceAuthority').selectOption('AGENCY');
    for(const[name,value]of Object.entries({sourceReference:reference,sourceEdition:'SYNTHETIC_TEST_1',sourceLocator:'Synthetic navigation clause 1; no external authority'}))await input(source,name).fill(value);
    const band=host.locator('[data-standard-supervision]').first();
    await input(band,'standardEnvironment').selectOption('ONLINE');
    for(const[name,value]of Object.entries({bandMinimumAge:'18',bandMaximumAge:'120',studentsPerInstructor:'1'}))await input(band,name).fill(value);
    await expect(input(band,'maximumDepthMetres')).toBeDisabled();await expect(band.locator('[data-standard-depth]')).toBeHidden();
    await screenshot(author,testInfo,'10-structured-source-authoring-ar-desktop');
    const sourceRequest=author.waitForRequest(request=>request.method()==='POST'&&new URL(request.url()).pathname==='/api/v1/training/standards');
    const drafted=await save(author,host,'/training/standards');
    expect((await sourceRequest).postDataJSON().profile.requirements.supervision[0]).not.toHaveProperty('maximumDepthMetres');
    expect(drafted.state).toBe('REVIEW');expect(drafted.profile.agencyCode).toBe(agency.code);expect(drafted.profile.programCode).toBe(courseCode);
    expect(drafted.profile.requirements.supervision[0].environment).toBe('ONLINE');expect(drafted.profile.requirements.minimumOpenWaterDives).toBe(0);
    await tab(reviewer,'standards');await refresh(reviewer);
    let decision=panel(reviewer).locator('[data-academy-standard="'+drafted.id+'"] [data-academy-form="standard-decision"]');
    await input(decision,'approvalReference').fill(reference);await input(decision,'validUntil').fill(localDate(f.dates.validUntil));await input(decision,'reviewed').check();
    const approved=await save(reviewer,decision,'/training/standards/'+drafted.id+'/decision','POST','button[value="APPROVE"]');
    expect(approved.state).toBe('APPROVED');expect(approved.contentHash).toBe(drafted.contentHash);
    await elementScreenshot(panel(reviewer).locator('[data-academy-standard="'+drafted.id+'"]'),testInfo,'11-independent-source-approval-en-desktop-detail');

    await tab(author,'catalog');await refresh(author);
    await panel(author).locator('[data-academy-action="edit-node"][data-id="'+course.id+'"]').click();host=form(author,'catalog');
    await host.locator('details > summary').click();await input(host,'operationalProfileId').selectOption(drafted.id);
    await expect(host.locator('[data-operational-profile-summary]')).toContainText(courseCode);
    course=await save(author,host,'/admin/catalog/'+course.id,'PATCH');course=course.node??course;
    expect(course.definition.operationalProfileId).toBe(drafted.id);expect(course.definition.operationalProfileHash).toBe(drafted.contentHash);
    course=await nodeDecision(author,course,'SUBMIT');
    await tab(reviewer,'catalog');await refresh(reviewer);course=await nodeDecision(reviewer,course,'PUBLISH');
    await refresh(author);await screenshot(author,testInfo,'12-course-pinned-to-approved-source-ar-desktop');
    const row=panel(author).locator('[data-academy-node="'+course.id+'"]');await row.locator('[data-academy-action="offer-node"]').click();host=form(author,'offer');
    for(const[name,value]of Object.entries({description:reference,locationName:'Synthetic online navigation laboratory',startsAt:localDate(f.dates.startsAt),endsAt:localDate(f.dates.endsAt),capacity:'5',priceMinor:'0'}))await input(host,name).fill(value);
    const provision=await save(author,host,'/admin/catalog/'+course.id+'/offer');
    await row.locator('[data-academy-action="publish-offer"]').click();host=form(author,'offer-status');await input(host,'reason').fill(reference);await save(author,host,'/admin/catalog/'+course.id+'/offer-status');
    const student=await boot(await context({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1}),f.student,'student','en');
    await expect(student.locator('[data-academy-course="'+course.id+'"]')).toContainText(course.title);
    await expect(student.locator('[data-academy-course="'+course.id+'"] [data-catalog-enroll]')).toBeVisible();
    await f.changed('diverProfile',{accountId:f.student.id},{dateOfBirth:new Date(new Date().getUTCFullYear()-10,0,1)},async()=>{
      await student.evaluate(()=>window.HydrolandTraining.reload('student'));
      await expect(student.locator('[data-academy-course="'+course.id+'"]')).toContainText('Current prerequisites are not satisfied.');
      await expect(student.locator('[data-academy-course="'+course.id+'"] [data-catalog-enroll]')).toHaveCount(0);
    });
    await student.evaluate(()=>window.HydrolandTraining.reload('student'));
    await expect(student.locator('[data-academy-course="'+course.id+'"] [data-catalog-enroll]')).toBeVisible();
    await elementScreenshot(student.locator('[data-academy-course="'+course.id+'"]'),testInfo,'13-source-bound-course-en-mobile-detail');
    await author.setViewportSize({width:390,height:844});await tab(author,'standards');await noOverflow(author);
    await elementScreenshot(panel(author).locator('[data-academy-standard="'+drafted.id+'"]'),testInfo,'14-approved-source-ar-mobile-detail');
    await author.evaluate(()=>window.HydrolandI18n.setLocale('en'));await noOverflow(author);
    await elementScreenshot(panel(author).locator('[data-academy-standard="'+drafted.id+'"]'),testInfo,'15-approved-source-en-mobile-detail');

    await tab(reviewer,'standards');await refresh(reviewer);decision=panel(reviewer).locator('[data-academy-standard="'+drafted.id+'"] [data-academy-form="standard-decision"]');
    await input(decision,'approvalReference').fill(reference+' WITHDRAWN');await input(decision,'reviewed').check();
    const revoked=await save(reviewer,decision,'/training/standards/'+drafted.id+'/decision','POST','button[value="REVOKE"]');expect(revoked.state).toBe('REVOKED');
    await student.evaluate(()=>window.HydrolandTraining.reload('student'));
    await expect(student.locator('[data-academy-course="'+course.id+'"]')).toHaveCount(0);
    const retained=f.ok(await f.call(f.author,'/training/academy/admin/catalog/'+course.id+'/history'));
    expect(JSON.stringify(retained)).toContain(drafted.contentHash);
    expect(await snapshot()).toBe(before);expect(f.externalAttempts).toEqual([]);
    const after=await runtimeFingerprint();expect(after.hash).toBe(runtime.hash);
    await testInfo.attach('source-profile-no-code-evidence',{body:JSON.stringify({suite:'ACADEMY_STRUCTURED_OPERATIONAL_SOURCE_NO_CODE_BROWSER',synthetic:true,realNestHttpPostgreSQL:true,mockedApiResponses:0,responsiveWeb:true,nativeMobileDeviceAcceptance:false,domainId:domain.id,agencyId:agency.id,courseId:course.id,sourceProfileId:drafted.id,sourceProfileHash:drafted.contentHash,offerId:provision.offerId,structuredForm:true,independentApproval:true,exactAgencyAndCoursePin:true,nonWaterContext:'ONLINE',depthInputOmitted:true,revocationDeniedCurrentCatalog:true,originalEnrollmentsSessionsSkillsCertificatesFinanceUnchanged:true,runtimeCodeUnchanged:true,runtimeBefore:runtime.hash,runtimeAfter:after.hash,requests:f.requests,limitations:['Synthetic sources and human review references are test data, not real agency authority or content licences.','Source authoring does not activate enrollment, sign practical competence, issue a certificate or execute finance.']},null,2),contentType:'application/json'});
  }finally{await Promise.allSettled(contexts.map(c=>c.close()));await f.close();}
});


test('No-Code diving sources author V2 limits and additional bottom time through real HTTP and independent review, retaining prior approved versions',async({browser},testInfo)=>{
  f=await createAcademyAcceptanceFixture({serveWeb:true});
  const runtime=await runtimeFingerprint(),contexts=[];
  const context=async options=>{const c=await browser.newContext(options);contexts.push(c);return c;};
  const snapshot=async()=>JSON.stringify(await Promise.all([f.db.trainingEnrollment.findMany(),f.db.trainingRecord.findMany(),f.db.trainingSession.findMany(),f.db.trainingSkill.findMany(),f.db.trainingCertificate.findMany(),f.db.financeEntry.findMany()]));
  try{
    const before=await snapshot();
    const author=await boot(await context({viewport:{width:1440,height:1000}}),f.author);
    const reviewer=await boot(await context({viewport:{width:1440,height:1000}}),f.reviewer,'admin','en');
    const suffix=randomUUID().slice(0,8).toUpperCase(),programCode='QA_DIVE_'+suffix;
    const domain=await createNode(author,reviewer,{kind:'DOMAIN',code:'QA_DIVE_DOMAIN_'+suffix,title:'Synthetic water source domain '+suffix});
    const agency=await createNode(author,reviewer,{kind:'AGENCY',code:'QA_DIVE_AGENCY_'+suffix,title:'Synthetic water source agency '+suffix,parentId:domain.id});
    await tab(author,'standards');let host=form(author,'operational-standard');
    await expect(host.locator('textarea[name="profile"],textarea[name="json"]')).toHaveCount(0);
    await input(host,'agencyCode').selectOption(agency.code.toUpperCase());
    for(const[name,value]of Object.entries({programCode,level:'SYNTHETIC_DIVE',edition:'SYNTHETIC_DIVE_A',minimumAge:'18',minimumCompletedSessions:'2',instructorCredentialTitles:'SYNTHETIC_DIVE_INSTRUCTOR',requiredSkillCodes:'SYNTHETIC_ENTRY_SKILL',reason:reference}))await input(host,name).fill(value);
    const source=host.locator('[data-standard-source]').first();await input(source,'sourceAuthority').selectOption('AGENCY');
    for(const[name,value]of Object.entries({sourceReference:reference,sourceEdition:'SYNTHETIC_DIVE_A',sourceLocator:'Synthetic source clauses only; no agency authority'}))await input(source,name).fill(value);
    const band=host.locator('[data-standard-supervision]').first();await input(band,'standardEnvironment').selectOption('OPEN_WATER');
    for(const[name,value]of Object.entries({bandMinimumAge:'18',bandMaximumAge:'120',studentsPerInstructor:'1',maximumDepthMetres:'18'}))await input(band,name).fill(value);
    await input(host,'diveProgressionEnabled').check();
    await expect(input(host,'diveTimeZone')).toHaveValue('');await expect(input(host,'qualificationMinimumDepth')).toHaveValue('');
    for(const[name,value]of Object.entries({diveTimeZone:'UTC',minimumOpenWaterMinutes:'37',qualificationMinimumDepth:'3',qualificationMinimumPercent:'61',maximumDivesPerDay:'3',maximumDivesAfterConfined:'2'}))await input(host,name).fill(value);
    await input(host,'depthFractionComparison').selectOption('MORE_THAN');
    await input(host,'useSubmergedSeconds').check();await input(host,'minimumSubmergedSeconds').fill('420');
    await input(host,'useBreathedGas').check();await input(host,'minimumBreathedGasLitres').fill('850.5');
    let dive=host.locator('[data-dive-qualifying]').first();await input(dive,'qualifyingMaximumDepth').fill('12');await input(dive,'qualifyingRequiredSkills').fill('SYNTHETIC_ENTRY_SKILL');
    await host.locator('[data-academy-action="dive-qualifying-add"]').click();dive=host.locator('[data-dive-qualifying]').nth(1);await input(dive,'qualifyingMaximumDepth').fill('17');await input(dive,'qualifyingRequiredSkills').fill('SYNTHETIC_ENTRY_SKILL');
    await host.locator('[data-academy-action="dive-experience-add"]').click();const experience=host.locator('[data-dive-experience]');await input(experience,'experienceAfterDive').fill('1');await input(experience,'experienceMaximumDepth').fill('11');
    await host.locator('[data-academy-action="dive-day-depth-add"]').click();const cap=host.locator('[data-dive-day-depth]');await input(cap,'dayDiveNumber').fill('2');await input(cap,'dayMaximumDepth').fill('14');
    await screenshot(author,testInfo,'16-structured-diving-policy-ar-desktop');
    const drafted=await save(author,host,'/training/standards');
    expect(drafted.state).toBe('REVIEW');expect(drafted.profile.requirements).toMatchObject({minimumOpenWaterDives:2,minimumOpenWaterMinutes:37});
    expect(drafted.profile.diveProgression).toEqual({schemaVersion:2,timeZone:'UTC',qualification:{minimumDepthMetres:3,minimumPercentAtDepth:61,depthFractionComparison:'MORE_THAN',alternatives:[{metric:'SUBMERGED_SECONDS',minimum:420},{metric:'BREATHED_GAS_LITRES',minimum:850.5}]},qualifyingDives:[{number:1,maximumDepthMetres:12,requiredSkillCodesBeforeDive:['SYNTHETIC_ENTRY_SKILL']},{number:2,maximumDepthMetres:17,requiredSkillCodesBeforeDive:['SYNTHETIC_ENTRY_SKILL']}],experienceLimits:[{afterQualifyingDive:1,maximumDepthMetres:11}],dayLimits:{maximumDives:3,afterConfinedWaterMaximumDives:2,depthLimits:[{diveOfDay:2,maximumDepthMetres:14}]}});
    await tab(reviewer,'standards');await refresh(reviewer);
    let decision=panel(reviewer).locator('[data-academy-standard="'+drafted.id+'"] [data-academy-form="standard-decision"]');
    await input(decision,'approvalReference').fill(reference);await input(decision,'validUntil').fill(localDate(f.dates.validUntil));await input(decision,'reviewed').check();
    const approved=await save(reviewer,decision,'/training/standards/'+drafted.id+'/decision','POST','button[value="APPROVE"]');
    expect(approved.state).toBe('APPROVED');expect(approved.contentHash).toBe(drafted.contentHash);
    const original=JSON.stringify(await f.db.policyControl.findUniqueOrThrow({where:{id:drafted.id}}));
    await tab(author,'standards');await refresh(author);
    await panel(author).locator('[data-academy-action="standard-copy"][data-id="'+drafted.id+'"]').click();host=form(author,'operational-standard');
    await expect(input(host,'minimumOpenWaterMinutes')).toHaveValue('37');await expect(input(host,'diveTimeZone')).toHaveValue('UTC');
    await input(host,'edition').fill('SYNTHETIC_DIVE_B');await input(host,'minimumOpenWaterMinutes').fill('43');await input(host,'qualificationMinimumPercent').fill('62');await input(host.locator('[data-dive-qualifying]').nth(1),'qualifyingMaximumDepth').fill('18');await input(host,'reason').fill(reference+' NEW SOURCE VERSION');
    await author.evaluate(()=>window.HydrolandI18n.setLocale('en'));
    await expect(host.getByLabel('Required total bottom time in minutes')).toHaveValue('43');
    await expect(host.locator('#hl-academy-bottom-time-help')).toContainText('does not replace each dive');
    await author.setViewportSize({width:390,height:844});await noOverflow(author);await screenshot(author,testInfo,'17-diving-source-new-edition-en-mobile');
    const revised=await save(author,host,'/training/standards');
    expect(revised.id).not.toBe(drafted.id);expect(revised.state).toBe('REVIEW');expect(revised.contentHash).not.toBe(drafted.contentHash);expect(revised.profile.requirements.minimumOpenWaterMinutes).toBe(43);expect(revised.profile.diveProgression.qualifyingDives[1].maximumDepthMetres).toBe(18);
    await refresh(reviewer);decision=panel(reviewer).locator('[data-academy-standard="'+revised.id+'"] [data-academy-form="standard-decision"]');
    await input(decision,'approvalReference').fill(reference+' INDEPENDENT NEW VERSION');await input(decision,'validUntil').fill(localDate(f.dates.validUntil));await input(decision,'reviewed').check();
    const approvedRevision=await save(reviewer,decision,'/training/standards/'+revised.id+'/decision','POST','button[value="APPROVE"]');expect(approvedRevision.contentHash).toBe(revised.contentHash);expect(approvedRevision.state).toBe('APPROVED');
    expect(JSON.stringify(await f.db.policyControl.findUniqueOrThrow({where:{id:drafted.id}}))).toBe(original);
    expect(await snapshot()).toBe(before);expect(f.externalAttempts).toEqual([]);const after=await runtimeFingerprint();expect(after.hash).toBe(runtime.hash);
    await testInfo.attach('diving-source-no-code-evidence',{body:JSON.stringify({suite:'ACADEMY_STRUCTURED_DIVING_SOURCE_NO_CODE_BROWSER',synthetic:true,realNestHttpPostgreSQL:true,mockedApiResponses:0,structuredForm:true,sourceAgencyId:agency.id,programCode,originalProfileId:drafted.id,originalProfileHash:drafted.contentHash,revisedProfileId:revised.id,revisedProfileHash:revised.contentHash,independentApproval:true,additionalBottomTimeRule:true,divingPolicyAuthoredFromScratch:true,priorApprovedSourceImmutable:true,originalEnrollmentsSessionsSkillsCertificatesFinanceUnchanged:true,runtimeBefore:runtime.hash,runtimeAfter:after.hash,requests:f.requests,limitations:['Synthetic sources and review references do not adopt SSI or another agency standard.','Source authoring alone does not prove bottom-time measurement, actual training, certification, content rights or operational acceptance.']},null,2),contentType:'application/json'});
  }finally{await Promise.allSettled(contexts.map(c=>c.close()));await f.close();}
});
