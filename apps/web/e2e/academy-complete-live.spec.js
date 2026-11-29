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
  const responsePromise=page.waitForResponse(response=>response.request().method()===method&&new URL(response.url()).pathname===('/api/v1/training/academy'+url),{timeout:15_000});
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
  if(body.definition){await host.locator('details > summary').click();for(const[key,value]of Object.entries(body.definition))await input(host,key).fill(String(value));}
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
    const course=await createNode(author,reviewer,{kind:'COURSE',code:courseCode,title:'Synthetic maritime navigation course '+suffix,parentId:agency.id,definition:{minimumAge:18,passingPercent:70,maximumAttempts:2,timeLimitMinutes:10}});
    expect(course.state).toBe('PUBLISHED');
    await screenshot(author,testInfo,'01-arbitrary-domain-agency-course-ar-desktop');
    const row=panel(author).locator('[data-academy-node="'+course.id+'"]');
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
    for(const[key,value]of Object.entries({examKey:'QA_EXAM_'+suffix,title:'Synthetic navigation exam '+suffix,passPercent:'70',maxAttempts:'2',timeLimitMinutes:'10'}))await input(host,key).fill(value);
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
    await screenshot(mobile,testInfo,'05-learning-result-en-mobile');
    await mobile.evaluate(()=>window.HydrolandI18n.setLocale('ar'));await noOverflow(mobile);await screenshot(mobile,testInfo,'06-learning-result-ar-mobile');
    await author.setViewportSize({width:390,height:844});await author.evaluate(()=>window.HydrolandI18n.setLocale('en'));await tab(author,'catalog');await noOverflow(author);await screenshot(author,testInfo,'07-management-en-mobile');
    await author.evaluate(()=>window.HydrolandI18n.setLocale('ar'));await noOverflow(author);await screenshot(author,testInfo,'07b-management-ar-mobile');

    await author.setViewportSize({width:1440,height:1000});await tab(author,'curricula');await selectScope(author,offerId);
    await panel(author).locator('[data-academy-action="copy-curriculum"][data-id="'+curriculum.id+'"]').click();await ready(author);
    host=form(author,'curriculum');await input(host,'title').fill('Synthetic navigation curriculum v2 '+suffix);await input(host,'rightsReference').fill(reference);await input(host,'rightsValidUntil').fill(localDate(f.dates.validUntil));
    const revised=await save(author,host,'/center/offers/'+offerId+'/curricula');expect(revised.version).toBe(2);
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
    const evidence={suite:'ACADEMY_COMPLETE_LIVE_BROWSER_NO_CODE',synthetic:true,realNestHttpPostgreSQL:true,mockedApiResponses:0,nonDivingDomainId:domain.id,newAgencyId:agency.id,courseId:course.id,actions:['UI domain/agency/course creation','UI independent publication','UI original offer activation','UI private media upload/publication','UI ordered text/PDF/video curriculum','UI independent curriculum publication','UI question/exam authoring and independent publication','UI native student enrollment','UI curriculum assignment after synthetic admission/consent gate','UI private PDF download and genuine blob video playback','UI exact-revision reading acknowledgement','UI timed exam start/submission and server 100% grade','AR/EN desktop/mobile screenshots','UI new curriculum version and independent publication','UI agency archive immediately denies access'],runtimeCodeUnchanged:true,runtimeBefore:runtime.hash,runtimeAfter:after.hash,originalTrainingAndFinanceUnchanged:true,requests:f.requests,blockedThirdPartyResources:f.blockedExternal,limitations:['Admission activation and approved participation sources are synthetic test preconditions.','No genuine content rights, external agency accreditation, real Zoom call, real practical sign-off or operational certificate acceptance is claimed.']};
    await testInfo.attach('real-api-no-code-evidence',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
  }finally{await Promise.allSettled(contexts.map(c=>c.close()));await f.close();}
});
