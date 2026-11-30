import {test,expect} from '@playwright/test';
import clip from './fixtures/academy-synthetic-clip.json' with {type:'json'};
const json=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
const hash='a'.repeat(64),base='/api/v1/training/academy/mine/enrollments/enrolled',exams='/api/v1/training/academy/assessments/mine/enrollments/enrolled';
const lesson={id:'lesson-one',sequence:1,title:'Synthetic private lesson',contentHash:hash,hasPdf:false,hasMedia:true};
const exam={id:'exam-one',title:'Current published exam',contentHash:hash,passPercent:80,attemptsRemaining:2,timeLimitMinutes:10,canStart:true};
const attempt={id:'attempt-one',enrollmentId:'enrolled',examId:exam.id,examHash:hash,status:'IN_PROGRESS',expiresAt:new Date(Date.now()+600000).toISOString(),questions:[{id:'question-one',type:'SINGLE_CHOICE',prompt:'<img src=x onerror=alert(1)> PRIVATE QUESTION',points:1,options:[{id:'option-a',text:'First option'},{id:'option-b',text:'Second option'}]}]};
async function install(page){
 const state={writes:[],hold:false,pending:null,deny:false,unsafeJoin:false};
 const account={id:'academy-student',email:'academy-student@example.invalid',status:'ACTIVE',person:{firstName:'Synthetic',lastName:'Student'},roleAssignments:[{role:'DIVER',status:'ACTIVE'}]};
 await page.route('**/api/v1/**',route=>json(route,[]));
 await page.route(/\/api\/v1\/me$/,route=>json(route,account));
 await page.route('**/api/v1/auth/google/config',route=>json(route,{enabled:false}));
 await page.route('**/api/v1/training/mine/enrollments',route=>json(route,[{id:'enrolled',courseCode:'INTERNAL-TEST',storeCourseOfferId:'offer-one',status:'ACTIVE',record:{progressPercent:25}}]));
 await page.route('**/api/v1/training/academy/mine/catalog',route=>json(route,{courses:[]}));
 await page.route('**'+base,route=>json(route,{enrollmentId:'enrolled',curriculumVersionId:'version-one',title:'Synthetic private curriculum',version:1,lessons:[lesson]}));
 await page.route('**'+base+'/lessons/lesson-one',route=>json(route,{...lesson,text:'PRIVATE MEDIA LESSON'}));
 await page.route('**'+base+'/lessons/lesson-one/media',route=>route.fulfill({status:200,contentType:'video/mp4',headers:{'Cache-Control':'no-store'},body:Buffer.from(clip.base64,'base64')}));
 await page.route('**'+exams+'/exams',route=>json(route,{enrollmentId:'enrolled',curriculumVersionId:'version-one',exams:[exam],practicals:[],learningOnly:true}));
 await page.route('**'+exams+'/exams/exam-one/attempts',route=>{state.writes.push(route.request().postDataJSON());if(state.hold){state.pending=route;return}return json(route,attempt)});
 await page.route('**'+exams+'/attempts/attempt-one/submit',route=>{state.writes.push(route.request().postDataJSON());return json(route,state.deny?{}:{id:'attempt-one',status:'SUBMITTED',percent:50,passed:false,learningOnly:true},state.deny?403:200)});
 await page.route('**/api/v1/training/academy/live/configuration',route=>json(route,{configured:false,operationallyAuthorized:false,connectionState:'NOT_CONNECTED',officialConnectionVerified:false}));
 await page.route('**/api/v1/training/academy/live/enrollments/enrolled/sessions',route=>json(route,{enrollmentId:'enrolled',sessions:[{id:'class-one',trainingSessionId:'session-one',topic:'Synthetic online session',startsAt:'2030-12-12T10:00:00.000Z',endsAt:'2030-12-12T11:00:00.000Z',timezone:'Asia/Riyadh',state:'PROVISIONED',canJoin:true,canManage:false,attendance:[{eventType:'JOIN',occurredAt:'2030-12-12T10:00:00.000Z'}]}]}));
 await page.route('**/api/v1/training/academy/live/classes/class-one/join',route=>json(route,{url:state.unsafeJoin?'https://zoom.us.attacker.invalid/j/123':'https://example.zoom.us/j/123',expiresAt:null,provider:'ZOOM',providerControlsAdmission:true,urlExpiryEnforcedByProvider:false}));
 await page.goto('/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>Boolean(window.HydrolandTraining&&window.HydrolandAcademyLearning&&window.HydrolandPublicUI));
 await page.evaluate(async()=>{const auth=window.HydrolandAuth;auth.acceptSession({accessToken:'academy-access',refreshToken:'academy-refresh'},auth.beginAuthAttempt());await window.HydrolandProfile?.load();await window.HydrolandTraining.reload('student');window.HydrolandWorkspaceUI?.show(document.querySelector('.hl-training'))});
 await page.locator('[data-academy-open="enrolled"]').click();const panel=page.locator('[data-academy-private]');await expect(panel.locator('[data-exam-start]')).toBeVisible();
 return {state,panel};
}
test('current learner accepts exam rules and submits accepted snapshot; server grade preserves practical progress',async({page})=>{
 await page.setViewportSize({width:320,height:820});const {state,panel}=await install(page);await page.evaluate(()=>window.HydrolandI18n.setLocale('en'));
 await expect(panel.getByRole('button',{name:'Start exam'})).toBeDisabled();await panel.locator('[data-exam-confirm]').check();await panel.locator('[data-exam-start]').evaluate(button=>{button.click();button.click()});
 await expect(panel.locator('[data-academy-question]')).toContainText('<img src=x onerror=alert(1)> PRIVATE QUESTION');await expect(panel.locator('img')).toHaveCount(0);expect(state.writes).toHaveLength(1);expect(state.writes[0].expectedContentHash).toBe(hash);
 await panel.getByLabel('First option',{exact:true}).check();await panel.locator('[name=reviewed]').check();await panel.locator('[data-exam-submit]').click();
 await expect(panel.locator('[data-academy-exam-result]')).toContainText('50%');await expect(panel.locator('[data-academy-exam-result]')).toContainText('Not passed');await expect(panel.locator('[data-academy-question]')).toHaveCount(0);expect(state.writes[1]).toMatchObject({expectedExamHash:hash,answers:[{questionId:'question-one',optionId:'option-a'}]});await expect(page.locator('[data-training-progress]')).toHaveText('25%');
 expect(await panel.evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);
});
test('private video is fetched as authenticated bytes and revoked on workspace navigation',async({page})=>{
 await page.setViewportSize({width:390,height:844});const {panel}=await install(page);
 await page.evaluate(()=>{const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);window.academyUrls={created:0,revoked:0};URL.createObjectURL=blob=>{window.academyUrls.created++;return create(blob)};URL.revokeObjectURL=url=>{window.academyUrls.revoked++;return revoke(url)}});
 await panel.locator('[data-academy-lesson]').click();await panel.locator('[data-academy-media]').click();await expect(panel.locator('video')).toHaveAttribute('src',/^blob:/);expect(await page.evaluate(()=>window.academyUrls.created)).toBe(1);expect(await panel.evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);await page.evaluate(()=>window.HydrolandWorkspaceUI.show(document.getElementById('hl-diver-dashboard')));expect(await page.evaluate(()=>window.academyUrls.revoked)).toBe(1);await expect(panel).toHaveCount(0);
});
test('Zoom display is honest about provider connection and rejects deceptive hosts',async({page})=>{
 const {state,panel}=await install(page);await page.evaluate(()=>window.HydrolandI18n.setLocale('en'));const live=panel.locator('[data-learning-live]');await expect(live).toContainText('Zoom connection is incomplete');await live.locator('[data-live-join]').click();await expect(live.locator('[data-live-link] a')).toHaveAttribute('href','https://example.zoom.us/j/123');await expect(live).toContainText('Admission is controlled by Zoom');expect(await page.evaluate(()=>Object.values({...localStorage}).some(value=>value.includes('example.zoom.us')))).toBe(false);
 state.unsafeJoin=true;await live.locator('[data-live-join]').click();await expect(panel.locator('[data-live-link] a')).toHaveCount(0);await expect(panel.locator('[data-academy-learning] [role=alert]')).toBeVisible();
});
test('denied submission clears private questions, and a late attempt cannot survive workspace navigation',async({page})=>{
 const {state,panel}=await install(page);state.deny=true;await panel.locator('[data-exam-confirm]').check();await panel.locator('[data-exam-start]').click();await panel.getByLabel('First option',{exact:true}).check();await panel.locator('[name=reviewed]').check();await panel.locator('[data-exam-submit]').click();await expect(panel.locator('[data-academy-question]')).toHaveCount(0);await expect(panel.locator('[data-academy-exam-result]')).toHaveCount(0);
 state.hold=true;await page.locator('[data-academy-open="enrolled"]').click();await panel.locator('[data-exam-confirm]').check();await panel.locator('[data-exam-start]').click();await expect.poll(()=>Boolean(state.pending)).toBe(true);await page.evaluate(()=>window.HydrolandWorkspaceUI.show(document.getElementById('hl-diver-dashboard')));await json(state.pending,attempt);await expect(panel).toHaveCount(0);await expect(page.getByText(attempt.questions[0].prompt,{exact:true})).toHaveCount(0);
});
