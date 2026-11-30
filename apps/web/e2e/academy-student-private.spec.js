import {test,expect} from '@playwright/test';
const json=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
const root='/api/v1/training/academy/mine/enrollments/enrolled';
const hash='a'.repeat(64);
const lesson={id:'lesson-one',sequence:1,title:'Synthetic lesson',contentHash:hash,hasPdf:true};
async function install(page){
 const state={receipt:null,allow:true,reads:0,writes:[],pending:null,hold:false};
 const account={id:'academy-student',email:'academy-student@example.invalid',status:'ACTIVE',person:{firstName:'Synthetic',lastName:'Student'},roleAssignments:[{role:'DIVER',status:'ACTIVE'}]};
 await page.route('**/api/v1/**',route=>json(route,[]));
 await page.route(/\/api\/v1\/me$/,route=>json(route,account));
 await page.route('**/api/v1/auth/google/config',route=>json(route,{enabled:false}));
 await page.route('**/api/v1/training/mine/enrollments',route=>json(route,[{id:'enrolled',courseCode:'INTERNAL-TEST',storeCourseOfferId:'offer-one',status:'ACTIVE',record:{progressPercent:25}},{id:'suspended',courseCode:'SUSPENDED-TEST',storeCourseOfferId:'offer-one',status:'SUSPENDED'}]));
 await page.route('**'+root,route=>state.allow?json(route,{enrollmentId:'enrolled',curriculumVersionId:'version-one',title:'Synthetic curriculum',version:1,lessons:[{...lesson,acknowledgedAt:state.receipt}]}):json(route,{message:'Denied'},403));
 await page.route('**'+root+'/lessons/lesson-one',route=>{state.reads++;if(state.hold){state.pending=route;return}return state.allow?json(route,{...lesson,text:'<img src=x onerror=alert(1)> synthetic private text'}):json(route,{},403)});
 await page.route('**'+root+'/lessons/lesson-one/acknowledgement',route=>{
  state.writes.push(route.request().postDataJSON());if(!state.allow)return json(route,{},403);
  state.receipt='2026-11-29T00:00:00.000Z';return json(route,{enrollmentId:'enrolled',lessonId:'lesson-one',contentHash:hash,acknowledgedAt:state.receipt},201);
 });
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>Boolean(window.HydrolandAuth&&window.HydrolandTraining&&window.HydrolandI18n&&window.HydrolandPublicUI));
 await page.evaluate(async()=>{const auth=window.HydrolandAuth;auth.acceptSession({accessToken:'academy-access',refreshToken:'academy-refresh'},auth.beginAuthAttempt());await window.HydrolandProfile?.load();await window.HydrolandTraining.reload('student');window.HydrolandWorkspaceUI?.show(document.querySelector('.hl-training'))});
 const open=page.locator('[data-academy-open="enrolled"]');
 await expect(open).toHaveCount(1);await expect(page.locator('[data-academy-open="suspended"]')).toHaveCount(0);
 return {state,open,panel:page.locator('[data-academy-private]')};
}
test('academy student reads exact revision and acknowledges without changing skill progress',async({page})=>{
 const {state,open,panel}=await install(page);await open.click();
 await expect(panel).toContainText('Synthetic curriculum');
 await page.evaluate(()=>window.HydrolandI18n.setLocale('en'));
 await expect(panel.getByRole('button',{name:'Open lesson'})).toBeVisible();
 await panel.locator('[data-academy-lesson]').click();
 await expect(panel.locator('[data-academy-text]')).toContainText('<img src=x onerror=alert(1)>');
 await expect(panel.locator('img')).toHaveCount(0);
 await expect(panel).toContainText('does not issue a certificate');
 await panel.locator('[data-academy-ack]').click();
 await expect(panel).toContainText('Reading acknowledged');
 expect(state.writes).toEqual([{acknowledged:true,expectedContentHash:hash}]);
 await expect(page.locator('[data-training-progress]')).toHaveText('13%');
 await page.evaluate(()=>window.HydrolandI18n.setLocale('ar'));
 await expect(panel).toContainText('تم تسجيل إقرار القراءة');
 await panel.locator('[data-academy-close]').click();await expect(panel).toHaveCount(0);
});
test('academy clears private view on denial and discards delayed lesson after portal change',async({page})=>{
 const {state,open,panel}=await install(page);
 await open.click();await expect(panel.locator('[data-academy-lesson]')).toBeVisible();
 state.allow=false;await panel.locator('[data-academy-lesson]').click();await expect(panel.locator('[role="alert"]')).toBeVisible();await expect(panel.locator('[data-academy-text]')).toHaveCount(0);
 state.allow=true;state.hold=true;await open.click();await panel.locator('[data-academy-lesson]').click();await expect.poll(()=>Boolean(state.pending)).toBe(true);
 await page.evaluate(()=>document.dispatchEvent(new CustomEvent('hydroland:portal-cleared')));
 await json(state.pending,{...lesson,text:'LATE_PRIVATE_LESSON'});
 await expect(panel).toHaveCount(0);await expect(page.getByText('LATE_PRIVATE_LESSON')).toHaveCount(0);expect(state.writes).toHaveLength(0);
});
test('academy preserves training selection and erases a delayed private lesson when another workspace opens',async({page})=>{
 const {state,open,panel}=await install(page);await open.click();await expect(panel.locator('[data-academy-lesson]')).toBeVisible();
 await page.evaluate(()=>window.HydrolandWorkspaceUI.show(document.querySelector('.hl-training')));await expect(panel).toHaveCount(1);
 state.hold=true;await panel.locator('[data-academy-lesson]').click();await expect.poll(()=>Boolean(state.pending)).toBe(true);
 await page.evaluate(()=>window.HydrolandWorkspaceUI.show(document.getElementById('hl-diver-dashboard')));await expect(panel).toHaveCount(0);await json(state.pending,{...lesson,text:'LATE_AFTER_WORKSPACE_NAVIGATION'});await expect(page.getByText('LATE_AFTER_WORKSPACE_NAVIGATION')).toHaveCount(0);expect(state.writes).toHaveLength(0);
});
