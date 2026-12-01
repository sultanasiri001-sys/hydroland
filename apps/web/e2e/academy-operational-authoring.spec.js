import {test,expect} from '@playwright/test';
import path from 'node:path';
const source=path.resolve(__dirname,'../src/hydroland-academy-admin.js');
async function setup(page,{localize=false}={}){
 await page.route('**/isolated-operational-authoring',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"></head><body><main id="main"></main></body></html>'}));await page.goto('/isolated-operational-authoring');
 await page.evaluate(()=>{const profile={agencyCode:'NEW_NAVIGATION',programCode:'SURFACE_NAV',level:'Foundation',edition:'2030-A',sources:[{authority:'AGENCY',reference:'Synthetic navigation source',edition:'2030-A',locator:'Synthetic section 2'}],requirements:{minimumAge:18,minimumCompletedSessions:1,minimumOpenWaterDives:0,minimumOpenWaterMinutes:0,instructorCredentialTitles:['Navigation instructor'],prerequisites:[{issuer:'NEW_NAVIGATION',title:'Navigation entry'}],requiredSkillCodes:['NAV_ORIENTATION','NAV_ROUTE'],requiredFormCodes:['ENTRY_CONSENT'],supervision:[{environment:'ONLINE',minimumAge:18,maximumAge:120,studentsPerInstructor:6,maximumDepthMetres:0}]}};
  window.operationalTest={allow:true,account:'author',writes:[],profiles:[],nodes:[{id:'domain',kind:'DOMAIN',code:'NAV_DOMAIN',title:'Navigation',state:'PUBLISHED',draftState:'PUBLISHED',revision:1},{id:'agency',parentId:'domain',kind:'AGENCY',code:'NEW_NAVIGATION',title:'New agency',state:'PUBLISHED',draftState:'PUBLISHED',revision:1},{id:'course',parentId:'agency',kind:'COURSE',code:'SURFACE_NAV',courseCode:'SURFACE_NAV',centerOrganizationId:'center',title:'New navigation course',state:'DRAFT',draftState:'DRAFT',revision:1,definition:{}}],profile};
  window.HydrolandPortalAccess={getCurrentRole:()=> 'admin',roleAllowed:()=>window.operationalTest.allow,authorizeRole:async()=>window.operationalTest.allow};window.HydrolandAuth={isAuthenticated:()=>true,getSessionVersion:()=>1,authorizedFetch:async(url,options={})=>{const s=window.operationalTest;let value={},status=200;const body=options.body?JSON.parse(options.body):null;if(body)s.writes.push({url,body,account:s.account});
   if(url==='/training/academy/admin/catalog'&&!body)value={nodes:s.nodes};else if(url==='/training/academy/admin/catalog'&&options.method==='POST'){value={id:'course-created',...body,state:'DRAFT',draftState:'DRAFT',revision:1};s.nodes.push(value);}else if(url==='/training/academy/admin/centers')value={centers:[{id:'center',displayName:'Synthetic center'}]};else if(url==='/training/academy/admin/offers')value={offers:[]};else if(url==='/training/standards'&&!body)value={profiles:s.profiles};else if(url==='/training/standards'&&body){value={id:'source-new',state:'REVIEW',updatedAt:'2030-01-01T00:00:00.000Z',contentHash:'a'.repeat(64),profile:body.profile,author:s.account};s.profiles.push(value);}else if(url==='/training/standards/source-new/decision'){const row=s.profiles[0];if(row.author===s.account){status=403;value={message:'Independent source reviewer required'};}else{row.state='APPROVED';row.approval={validUntil:body.validUntil};row.updatedAt='2030-01-02T00:00:00.000Z';value=row;}}else if(url==='/training/academy/admin/catalog/course'&&options.method==='PATCH'){s.nodes[2]={...s.nodes[2],...body,revision:2};value=s.nodes[2];}return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});}};
  window.HydrolandWorkspaceUI={show:target=>document.dispatchEvent(new CustomEvent('hydroland:workspace-selected',{detail:{target}}))};
 });await page.addStyleTag({content:'*{box-sizing:border-box}'});await page.addStyleTag({path:path.resolve(__dirname,'../src/hydroland-academy-admin.css')});if(localize)await page.addScriptTag({path:path.resolve(__dirname,'../src/hydroland-i18n.js')});await page.addScriptTag({path:source});await page.evaluate(()=>window.HydrolandAcademyAdmin.open('admin',{tab:'standards'}));await expect(page.locator('[data-academy-form="operational-standard"]')).toBeVisible();
}
async function draft(page,{submit=true}={}){const form=page.locator('[data-academy-form="operational-standard"]');await form.locator('[name=agencyCode]').selectOption('NEW_NAVIGATION');for(const [name,value]of Object.entries({programCode:'SURFACE_NAV',level:'Foundation',edition:'2030-A',minimumAge:'18',minimumCompletedSessions:'1',instructorCredentialTitles:'Navigation instructor',requiredSkillCodes:'NAV_ORIENTATION\nNAV_ROUTE',requiredFormCodes:'ENTRY_CONSENT',reason:'Synthetic source authoring'}))await form.locator('[name="'+name+'"]').fill(value);const source=form.locator('[data-standard-source]');await source.locator('[name=sourceReference]').fill('Synthetic navigation source');await source.locator('[name=sourceEdition]').fill('2030-A');await source.locator('[name=sourceLocator]').fill('Synthetic section 2');const prerequisite=form.locator('[data-academy-credential]');await prerequisite.locator('[name=credentialIssuer]').fill('NEW_NAVIGATION');await prerequisite.locator('[name=credentialTitle]').fill('Navigation entry');const band=form.locator('[data-standard-supervision]');await band.locator('[name=standardEnvironment]').selectOption('ONLINE');await band.locator('[name=bandMinimumAge]').fill('18');await band.locator('[name=bandMaximumAge]').fill('120');await band.locator('[name=studentsPerInstructor]').fill('6');await expect(band.locator('[name=maximumDepthMetres]')).toBeDisabled();if(!submit)return form;await form.getByRole('button',{name:'إنشاء إصدار معيار',exact:true}).click();await expect(page.locator('[data-academy-standard="source-new"]')).toBeVisible();}
test('structured nonwater source versions retain real source references and omit depth before independent approval and exact catalog policy pin',async({page})=>{
 await setup(page);await draft(page);const first=await page.evaluate(()=>window.operationalTest.writes[0]);expect(first.body.profile.requirements.supervision).toEqual([{environment:'ONLINE',minimumAge:18,maximumAge:120,studentsPerInstructor:6}]);expect(first.body.profile.requirements.requiredSkillCodes).toEqual(['NAV_ORIENTATION','NAV_ROUTE']);expect(first.body.profile.sources[0]).toMatchObject({authority:'AGENCY',reference:'Synthetic navigation source'});
 await page.evaluate(()=>window.operationalTest.account='reviewer');const decision=page.locator('[data-academy-standard="source-new"] [data-academy-form="standard-decision"]');await decision.locator('[name=approvalReference]').fill('Synthetic independent source review');await decision.locator('[name=validUntil]').fill('2032-01-01T00:00');await decision.locator('[name=reviewed]').check();await decision.getByRole('button',{name:'اعتماد إصدار المصدر',exact:true}).click();await expect(page.locator('[data-academy-standard="source-new"]')).toContainText('معتمد');await page.locator('[data-academy-tab="catalog"]').click();await page.locator('[data-academy-node="course"] [data-academy-action="edit-node"]').click();const course=page.locator('[data-academy-form="catalog"]');await course.locator('summary').click();await course.locator('[name=operationalProfileId]').selectOption('source-new');await expect(course.locator('[data-operational-profile-summary]')).toContainText('NAV_ORIENTATION');await course.getByRole('button',{name:'حفظ إصدار جديد',exact:true}).click();const command=await page.evaluate(()=>window.operationalTest.writes.find(row=>row.url==='/training/academy/admin/catalog/course'));expect(command.body.definition).toMatchObject({operationalProfileId:'source-new',operationalProfileHash:'a'.repeat(64)});
});
test('an author cannot approve their own native source and a copied edition keeps line lists and source references',async({page})=>{
 await setup(page);await draft(page);await page.locator('[data-academy-action="standard-copy"]').click();const form=page.locator('[data-academy-form="operational-standard"]');await expect(form.locator('[name=requiredSkillCodes]')).toHaveValue('NAV_ORIENTATION\nNAV_ROUTE');await expect(form.locator('[name=sourceReference]')).toHaveValue('Synthetic navigation source');await expect(form.locator('[name=maximumDepthMetres]')).toBeDisabled();const decision=page.locator('[data-academy-form="standard-decision"]');await decision.locator('[name=approvalReference]').fill('Synthetic self review denied');await decision.locator('[name=validUntil]').fill('2032-01-01T00:00');await decision.locator('[name=reviewed]').check();await decision.getByRole('button',{name:'اعتماد إصدار المصدر',exact:true}).click();await expect(page.locator('#hl-academy-management')).toHaveCount(0);expect(await page.evaluate(()=>window.operationalTest.profiles[0].state)).toBe('REVIEW');
});
test('course exam requirements preserve exact keys and current policy across edited versions; clearing returns to formative behavior',async({page})=>{
 await setup(page);await page.evaluate(()=>{window.operationalTest.nodes[2].definition={minimumAge:18,passingPercent:82,maximumAttempts:2,timeLimitMinutes:17,practicalRequirements:['NAV_ROUTE'],requiredExamKeys:['Navigation.Theory','safety:final-1']};});await page.locator('[data-academy-tab="catalog"]').click();await page.locator('[data-academy-node="course"] [data-academy-action="edit-node"]').click();let form=page.locator('[data-academy-form="catalog"]');await form.locator('summary').click();await expect(form.locator('[name=requiredExamKeys]')).toHaveValue('Navigation.Theory\nsafety:final-1');await expect(form.locator('[name=requiredExamKeys]')).toHaveAttribute('aria-describedby','hl-academy-required-exams-help');await expect(form.locator('#hl-academy-required-exams-help')).toContainText('بقية الاختبارات للتقييم التعليمي');await form.locator('[name=title]').fill('Reviewed requirements next version');await form.getByRole('button',{name:'حفظ إصدار جديد',exact:true}).click();let commands=await page.evaluate(()=>window.operationalTest.writes.filter(row=>row.url==='/training/academy/admin/catalog/course'));expect(commands).toHaveLength(1);expect(commands[0].body.definition).toMatchObject({minimumAge:18,passingPercent:82,maximumAttempts:2,timeLimitMinutes:17,practicalRequirements:['NAV_ROUTE'],requiredExamKeys:['Navigation.Theory','safety:final-1']});await page.locator('[data-academy-node="course"] [data-academy-action="edit-node"]').click();form=page.locator('[data-academy-form="catalog"]');await form.locator('summary').click();await expect(form.locator('[name=requiredExamKeys]')).toHaveValue('Navigation.Theory\nsafety:final-1');await form.locator('[name=requiredExamKeys]').fill('');await form.getByRole('button',{name:'حفظ إصدار جديد',exact:true}).click();commands=await page.evaluate(()=>window.operationalTest.writes.filter(row=>row.url==='/training/academy/admin/catalog/course'));expect(commands).toHaveLength(2);expect(commands[1].body.definition).not.toHaveProperty('requiredExamKeys');expect(commands[1].body.definition).toMatchObject({minimumAge:18,passingPercent:82,practicalRequirements:['NAV_ROUTE']});
});
for(const [name,value]of [['duplicate','nav.final\n nav.final'],['invalid logical key','navigation final'],['too many keys',Array.from({length:21},(_,i)=>'nav.'+i).join('\n')],['oversized key','n'.repeat(81)]])test('course required exams reject '+name+' without a policy write',async({page})=>{await setup(page);await page.locator('[data-academy-tab="catalog"]').click();await page.locator('[data-academy-node="course"] [data-academy-action="edit-node"]').click();const form=page.locator('[data-academy-form="catalog"]');await form.locator('summary').click();await form.locator('[name=requiredExamKeys]').fill(value);await form.getByRole('button',{name:'حفظ إصدار جديد',exact:true}).click();await expect(page.locator('[data-academy-feedback]')).toContainText('20 رمز اختبار فريدًا');expect(await page.evaluate(()=>window.operationalTest.writes.filter(row=>row.url==='/training/academy/admin/catalog/course'))).toHaveLength(0);await expect(form.locator('[name=requiredExamKeys]')).toHaveValue(value);});

test('No-Code course creation authors exact required exam keys with Arabic and English formative guidance',async({page})=>{await setup(page,{localize:true});await page.locator('[data-academy-tab="catalog"]').click();const form=page.locator('[data-academy-form="catalog"]');await expect(form.locator('[name=requiredExamKeys]')).toBeHidden();await expect(form.locator('[name=requiredExamKeys]')).toBeDisabled();await form.locator('[name=kind]').selectOption('COURSE');await form.locator('[name=parentId]').selectOption('agency');await form.locator('[name=centerOrganizationId]').selectOption('center');await form.locator('[name=code]').fill('NEW_COURSE');await form.locator('[name=title]').fill('New maritime course');await form.locator('summary').click();await page.evaluate(()=>window.HydrolandI18n.setLocale('en'));await expect(form.getByLabel('Required exam keys for completion and certificate review, one per line')).toBeVisible();await expect(form.locator('#hl-academy-required-exams-help')).toContainText('Other exams remain formative');await form.locator('[name=requiredExamKeys]').fill('Navigation.Theory\nsafety:final-1');await page.evaluate(()=>window.HydrolandI18n.setLocale('ar'));await expect(form.locator('[name=requiredExamKeys]')).toHaveValue('Navigation.Theory\nsafety:final-1');await form.getByRole('button',{name:'إنشاء عنصر',exact:true}).click();await expect(page.locator('[data-academy-node="course-created"]')).toContainText('New maritime course');const command=await page.evaluate(()=>window.operationalTest.writes.find(row=>row.url==='/training/academy/admin/catalog'));expect(command.body.definition.requiredExamKeys).toEqual(['Navigation.Theory','safety:final-1']);});


// Isolated UI contract: author a generic source; this does not adopt agency standards.
async function authorDivePolicy(page) {
 const form=await draft(page,{submit:false});
 await form.locator('[name=programCode]').fill('SYNTH_WATER');
 await form.locator('[name=standardEnvironment]').selectOption('OPEN_WATER');
 await form.locator('[name=maximumDepthMetres]').fill('30');
 await form.getByLabel('يتضمن البرنامج سياسة تدرج غوص').check();
 for(const [name,value]of Object.entries({diveTimeZone:'UTC',qualificationMinimumDepth:'3',qualificationMinimumPercent:'61',maximumDivesPerDay:'3',maximumDivesAfterConfined:'2',minimumOpenWaterMinutes:'37'}))await form.locator('[name="'+name+'"]').fill(value);
 await form.locator('[name=depthFractionComparison]').selectOption('MORE_THAN');
 await form.locator('[name=useSubmergedSeconds]').check();
 await form.locator('[name=minimumSubmergedSeconds]').fill('420');
 await form.locator('[name=useBreathedGas]').check();
 await form.locator('[name=minimumBreathedGasLitres]').fill('850.5');
 let dive=form.locator('[data-dive-qualifying]').first();
 await dive.locator('[name=qualifyingMaximumDepth]').fill('12');
 await dive.locator('[name=qualifyingRequiredSkills]').fill('NAV_ORIENTATION');
 await form.locator('[data-academy-action=dive-qualifying-add]').click();
 dive=form.locator('[data-dive-qualifying]').nth(1);
 await dive.locator('[name=qualifyingMaximumDepth]').fill('17');
 await dive.locator('[name=qualifyingRequiredSkills]').fill('NAV_ROUTE');
 await form.locator('[data-academy-action=dive-experience-add]').click();
 const experience=form.locator('[data-dive-experience]');
 await experience.locator('[name=experienceAfterDive]').fill('1');
 await experience.locator('[name=experienceMaximumDepth]').fill('11');
 await form.locator('[data-academy-action=dive-day-depth-add]').click();
 const cap=form.locator('[data-dive-day-depth]');
 await cap.locator('[name=dayDiveNumber]').fill('2');
 await cap.locator('[name=dayMaximumDepth]').fill('14');
 return form;
}
const authoredDivePolicy={schemaVersion:2,timeZone:'UTC',qualification:{minimumDepthMetres:3,minimumPercentAtDepth:61,depthFractionComparison:'MORE_THAN',alternatives:[{metric:'SUBMERGED_SECONDS',minimum:420},{metric:'BREATHED_GAS_LITRES',minimum:850.5}]},qualifyingDives:[{number:1,maximumDepthMetres:12,requiredSkillCodesBeforeDive:['NAV_ORIENTATION']},{number:2,maximumDepthMetres:17,requiredSkillCodesBeforeDive:['NAV_ROUTE']}],experienceLimits:[{afterQualifyingDive:1,maximumDepthMetres:11}],dayLimits:{maximumDives:3,afterConfinedWaterMaximumDives:2,depthLimits:[{diveOfDay:2,maximumDepthMetres:14}]}};
test('No-Code source authors every V2 diving rule with localized guidance and an additional total bottom-time condition',async({page},testInfo)=>{
 await page.setViewportSize({width:1440,height:1000});await setup(page,{localize:true});const form=await authorDivePolicy(page);
 await expect(form.locator('[name=minimumOpenWaterMinutes]')).toHaveAttribute('aria-describedby','hl-academy-bottom-time-help');
 await form.locator('[data-dive-policy-fields]').screenshot({path:testInfo.outputPath('synthetic-ui-policy-ar-desktop.png')});
 await page.evaluate(()=>window.HydrolandI18n.setLocale('en'));
 await expect(form.getByLabel('Required total bottom time in minutes')).toHaveValue('37');
 await expect(form.locator('#hl-academy-bottom-time-help')).toContainText('does not replace each dive');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await form.locator('[data-dive-policy-fields]').screenshot({path:testInfo.outputPath('synthetic-ui-policy-en-mobile.png')});
 await page.evaluate(()=>window.HydrolandI18n.setLocale('ar'));
 await form.getByRole('button',{name:'إنشاء إصدار معيار',exact:true}).click();
 const command=await page.evaluate(()=>window.operationalTest.writes.find(row=>row.url==='/training/standards'));
 expect(command.body.profile.diveProgression).toEqual(authoredDivePolicy);
 expect(command.body.profile.requirements).toMatchObject({minimumOpenWaterDives:2,minimumOpenWaterMinutes:37});
 const summary=page.locator('[data-academy-standard="source-new"] [data-standard-summary]');
 await expect(summary).toContainText('إجمالي زمن القاع المطلوب بالدقائق');
 await expect(summary).toContainText('37');
 expect(await page.evaluate(()=>window.operationalTest.profiles[0].state)).toBe('REVIEW');
 await expect(page.locator('[data-academy-form="operational-standard"] [name=diveProgressionEnabled]')).not.toBeChecked();
});
test('copying a diving source retains and edits its rules without mutating the prior version, then renumbers removed dives',async({page})=>{
 await setup(page);let form=await authorDivePolicy(page);
 await form.getByRole('button',{name:'إنشاء إصدار معيار',exact:true}).click();
 await page.locator('[data-academy-action=standard-copy]').click();form=page.locator('[data-academy-form="operational-standard"]');
 await expect(form.locator('[name=diveTimeZone]')).toHaveValue('UTC');
 await expect(form.locator('[name=minimumOpenWaterMinutes]')).toHaveValue('37');
 await expect(form.locator('[name=minimumBreathedGasLitres]')).toHaveValue('850.5');
 await form.locator('[name=edition]').fill('2030-B');
 await form.locator('[name=minimumOpenWaterMinutes]').fill('43');
 await form.locator('[name=useSubmergedSeconds]').uncheck();
 await expect(form.locator('[name=minimumSubmergedSeconds]')).toBeDisabled();
 await form.locator('[data-dive-qualifying]').first().locator('[data-academy-action=dive-qualifying-remove]').click();
 await expect(form.locator('[data-dive-qualifying-number]')).toHaveText('1');
 await form.locator('[data-dive-experience] [data-academy-action=dive-experience-remove]').click();
 await form.locator('[data-dive-day-depth] [data-academy-action=dive-day-depth-remove]').click();
 await form.locator('[name=reason]').fill('Synthetic source edition reviewed');
 await form.getByRole('button',{name:'إنشاء إصدار معيار',exact:true}).click();
 const profiles=await page.evaluate(()=>window.operationalTest.writes.filter(row=>row.url==='/training/standards').map(row=>row.body.profile));
 expect(profiles).toHaveLength(2);expect(profiles[0].diveProgression).toEqual(authoredDivePolicy);expect(profiles[0].requirements.minimumOpenWaterMinutes).toBe(37);
 expect(profiles[1].requirements).toMatchObject({minimumOpenWaterDives:1,minimumOpenWaterMinutes:43});
 expect(profiles[1].diveProgression).toEqual({...authoredDivePolicy,qualification:{...authoredDivePolicy.qualification,alternatives:[{metric:'BREATHED_GAS_LITRES',minimum:850.5}]},qualifyingDives:[{number:1,maximumDepthMetres:17,requiredSkillCodesBeforeDive:['NAV_ROUTE']}],experienceLimits:[],dayLimits:{...authoredDivePolicy.dayLimits,depthLimits:[]}});
});
test('disabling diving policy keeps nonwater defaults and never writes leftover dive rules or bottom-time values',async({page})=>{
 await setup(page);const form=await authorDivePolicy(page);
 await form.locator('[name=diveProgressionEnabled]').uncheck();
 await expect(form.locator('[data-dive-policy-fields]')).toBeHidden();
 await expect(form.locator('[name=minimumOpenWaterMinutes]')).toBeDisabled();
 await form.locator('[name=standardEnvironment]').selectOption('ONLINE');
 await form.getByRole('button',{name:'إنشاء إصدار معيار',exact:true}).click();
 const profile=await page.evaluate(()=>window.operationalTest.writes.find(row=>row.url==='/training/standards').body.profile);
 expect(profile).not.toHaveProperty('diveProgression');expect(profile.requirements).toMatchObject({minimumOpenWaterDives:0,minimumOpenWaterMinutes:0});
});
test('diving source requires an explicit qualification alternative before any source write',async({page})=>{
 await setup(page);const form=await authorDivePolicy(page);
 await form.locator('[name=useSubmergedSeconds]').uncheck();await form.locator('[name=useBreathedGas]').uncheck();
 await form.getByRole('button',{name:'إنشاء إصدار معيار',exact:true}).click();
 await expect(page.locator('[data-academy-feedback]')).toContainText('اختر شرط تأهيل واحدًا على الأقل');
 expect(await page.evaluate(()=>window.operationalTest.writes.filter(row=>row.url==='/training/standards'))).toHaveLength(0);
});
