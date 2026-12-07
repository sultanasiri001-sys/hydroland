import {test,expect} from '@playwright/test';
import {openWorkspaceSwitcher} from './portal-test-helpers.js';

const json=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
async function install(page,locale='ar'){
  const state={writes:[],deny:false,hold:false,assets:[{id:'draft-boat',organizationId:'marine-owner',name:'قارب المسودة',assetType:'DIVE_BOAT',passengerCapacity:8,registrationNumber:'REG-ORIGINAL',hullNumber:'HULL-ORIGINAL',status:'DRAFT',calendarResourceId:null,reviewCenterId:'center',editRevision:'a'.repeat(64),documents:[],maintenance:[]}]};
  await page.setViewportSize({width:390,height:900});
  await page.route('**/api/v1/**',route=>json(route,[]));
  await page.route('**/api/v1/auth/google/config',route=>json(route,{enabled:false}));
  await page.route(/\/api\/v1\/me$/,route=>json(route,{id:'owner',email:'owner@example.invalid',status:'ACTIVE',emailVerifiedAt:'2026-11-01T00:00:00Z',person:{firstName:'مالك',lastName:'اختبار'},roleAssignments:[{role:'BOAT_OWNER',status:'ACTIVE'}]}));
  await page.route(/\/api\/v1\/me\/diver-profile$/,route=>json(route,{profile:null,equipment:[]}));
  await page.route(/\/api\/v1\/organizations\/mine$/,route=>json(route,[{id:'owner-member',organizationId:'marine-owner',accountId:'owner',role:'OWNER',status:'ACTIVE',organization:{id:'marine-owner',kind:'MARINE_OPERATOR',displayName:'مشغل اختباري',status:'ACTIVE'}}]));
  await page.route(/\/api\/v1\/marine-operations\/overview\/mine$/,route=>json(route,{metrics:{activeAssets:0,scheduledTrips:0,openMaintenance:0,confirmedBookings:0}}));
  await page.route(/\/api\/v1\/marine-operations\/assets\/mine$/,route=>json(route,state.assets));
  await page.route(/\/api\/v1\/marine-operations\/review-centers$/,route=>json(route,[]));
  await page.route(/\/api\/v1\/marine-operations\/operations\/capability$/,route=>json(route,{canRecommend:false}));
  await page.route(/\/api\/v1\/marine-operations\/assets\/draft-boat$/,async route=>{
    expect(route.request().method()).toBe('PATCH');expect(route.request().headers().authorization).toBe('Bearer boat-edit-access');
    const body=route.request().postDataJSON();state.writes.push(body);
    if(state.hold)await new Promise(resolve=>{state.release=resolve;});
    if(state.deny)return json(route,{message:'MARINE_ASSET_EDIT_STALE_REVISION'},409);
    Object.assign(state.assets[0],{name:body.name,assetType:body.assetType,passengerCapacity:body.passengerCapacity,editRevision:'b'.repeat(64)});
    return json(route,{id:'draft-boat',activated:false,documentsReturnedForReview:0});
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.HydrolandMarineDocuments&&window.HydrolandProfile));
  await page.evaluate(async locale=>{window.HydrolandI18n.setLocale(locale);window.HydrolandAuth.acceptSession({accessToken:'boat-edit-access',refreshToken:'boat-edit-refresh'},window.HydrolandAuth.beginAuthAttempt());await window.HydrolandProfile.load();},locale);
  await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="boat"]').click();
  await page.locator('.hl-role-dashboard[data-role="boat"] [data-action-label="المستندات والتراخيص"]').click();
  await expect(page.locator('[data-marine-asset="draft-boat"]')).toBeVisible();
  return state;
}

test('Arabic mobile owner edits a draft through the existing boat workspace with explicit review acknowledgement',async({page})=>{
  const state=await install(page),panel=page.locator('#hl-marine-documents');
  await panel.getByText('تعديل بيانات القارب المسودة',{exact:true}).click();
  const form=panel.locator('[data-marine-asset-edit]');
  await form.locator('[name="name"]').fill('قارب معدّل');await form.locator('[name="assetType"]').selectOption('RIB');await form.locator('[name="passengerCapacity"]').fill('6');await form.locator('[name="reason"]').fill('تصحيح بيانات المسودة قبل التدقيق');
  await form.getByRole('button',{name:'حفظ بيانات القارب',exact:true}).click();expect(state.writes).toHaveLength(0);
  await form.locator('[name="confirmed"]').check();await form.getByRole('button',{name:'حفظ بيانات القارب',exact:true}).click();
  await expect(panel.locator('[data-marine-asset="draft-boat"] strong').first()).toHaveText('قارب معدّل');
  expect(state.writes).toEqual([{name:'قارب معدّل',assetType:'RIB',passengerCapacity:6,reason:'تصحيح بيانات المسودة قبل التدقيق',confirmed:true,expectedRevision:'a'.repeat(64)}]);
  await expect(panel).toContainText('HULL-ORIGINAL');await expect(panel).toContainText('REG-ORIGINAL');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  state.assets[0].status='ACTIVE';await page.evaluate(()=>window.HydrolandMarineDocuments.refresh());await expect(form).toHaveCount(0);
});

test('English stale revision never silently saves or submits again',async({page})=>{
  const state=await install(page,'en');state.deny=true;
  const panel=page.locator('#hl-marine-documents');await panel.getByText('Edit draft boat details',{exact:true}).click();
  const form=panel.locator('[data-marine-asset-edit]');await form.locator('[name="name"]').fill('Corrected draft');await form.locator('[name="reason"]').fill('Correct draft before review');await form.locator('[name="confirmed"]').check();
  const dialog=page.waitForEvent('dialog'),saving=form.getByRole('button',{name:'Save boat details',exact:true}).click();const alert=await dialog;expect(alert.message()).toBe('The boat or its documents changed. Refresh and review them before saving again.');await alert.accept();await saving;
  expect(state.writes).toHaveLength(1);await expect(panel.locator('[data-marine-asset="draft-boat"] strong').first()).toHaveText('قارب المسودة');
  state.assets[0].calendarResourceId='already-linked';await page.evaluate(()=>window.HydrolandMarineDocuments.refresh());await expect(form).toHaveCount(0);
});

test('logout discards an in-flight owner edit response and clears the private workspace',async({page})=>{
  const state=await install(page);state.hold=true;
  const panel=page.locator('#hl-marine-documents');await panel.getByText('تعديل بيانات القارب المسودة',{exact:true}).click();
  const form=panel.locator('[data-marine-asset-edit]');await form.locator('[name="name"]').fill('Changed before logout');await form.locator('[name="reason"]').fill('Correct draft before review');await form.locator('[name="confirmed"]').check();await form.getByRole('button',{name:'حفظ بيانات القارب',exact:true}).click();
  await expect.poll(()=>state.writes.length).toBe(1);await page.evaluate(()=>document.dispatchEvent(new CustomEvent('hydroland:session-cleared')));state.release();
  await expect(panel).toBeHidden();await expect(panel.locator('[data-marine-content]')).toBeEmpty();
});
