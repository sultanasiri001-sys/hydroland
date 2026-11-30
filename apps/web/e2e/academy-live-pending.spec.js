import {test,expect} from '@playwright/test';
import path from 'node:path';
const source=path.resolve(__dirname,'../src');
async function setup(page,pending){
 await page.route('**/isolated-academy-live-pending',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"></head><body><main><section id="private-progress"></section></main></body></html>'}));
 await page.goto('/isolated-academy-live-pending');
 await page.evaluate(pending=>{
  window.liveWrites=[];
  window.HydrolandAuth={isAuthenticated:()=>true,authorizedFetch:async(path,options={})=>{
   if(options.method==='POST')window.liveWrites.push({path,body:options.body});
   const body=path.endsWith('/progress')?{enrollmentId:'enrolled',lessonProgress:{acknowledged:1,total:1},exams:[],practicals:[]}:path.endsWith('/configuration')?{configured:true,operationallyAuthorized:true}:path.endsWith('/sessions')?{enrollmentId:'enrolled',sessions:[{id:'class-one',trainingSessionId:'session-one',topic:'Existing current online session',startsAt:'2030-12-12T10:00:00.000Z',endsAt:'2030-12-12T11:00:00.000Z',state:'PLANNED',revision:1,timezone:'UTC',canManage:true,canJoin:false,pendingOperationState:pending?'RESERVED':null,reconciliationRequired:pending,attendance:[]}]}:{};
   return {ok:true,json:async()=>body};
  }};
 },pending);
 await page.addScriptTag({path:path.join(source,'hydroland-i18n.js')});await page.addScriptTag({path:path.join(source,'hydroland-academy-learning.js')});
 await page.evaluate(()=>{window.HydrolandAcademyLearning.mountProfessional(document.getElementById('private-progress'),{enrollmentId:'enrolled',current:()=>true});window.HydrolandI18n.setLocale('en')});
 await expect(page.locator('[data-live-session]')).toContainText('Existing current online session');
}
test('PLANNED with RESERVED provider operation requires administrator reconciliation and exposes no retry action',async({page})=>{
 await setup(page,true);await expect(page.locator('[data-live-reconciliation]')).toContainText('administrator review and provider reconciliation');await expect(page.locator('[data-live-operation]')).toHaveCount(0);await expect(page.locator('[data-live-plan]')).toHaveCount(0);expect(await page.evaluate(()=>window.liveWrites)).toEqual([]);
});
test('fresh PLANNED source without pending operation retains explicit confirmed provision action',async({page})=>{
 await setup(page,false);await expect(page.locator('[data-live-reconciliation]')).toHaveCount(0);await expect(page.locator('[data-live-operation=provision]')).toBeDisabled();await page.locator('[data-live-confirm]').check();await expect(page.locator('[data-live-operation=provision]')).toBeEnabled();expect(await page.evaluate(()=>window.liveWrites)).toEqual([]);
});
