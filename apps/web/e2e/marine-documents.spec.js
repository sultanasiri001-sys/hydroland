import {test,expect} from '@playwright/test';
import {openWorkspaceSwitcher} from './portal-test-helpers.js';

const json=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});

test('boat operator registers marine asset and license attachment, center forwards it, Marine Operations recommends it and platform verifies it',async({page})=>{
  const profile={id:'marine-e2e',email:'marine@hydroland.test',status:'ACTIVE',roleAssignments:[{id:'boat-role',role:'BOAT_OWNER',status:'ACTIVE'},{id:'center-role',role:'DIVE_CENTER',status:'ACTIVE'},{id:'admin-role',role:'ADMIN',status:'ACTIVE'}],person:{firstName:'Marine',lastName:'E2E',phone:null,professional:null}};
  const membership={id:'membership-e2e',organizationId:'org-marine-e2e',accountId:profile.id,role:'OWNER',status:'ACTIVE',organization:{id:'org-marine-e2e',displayName:'مشغل بحري تجريبي',kind:'MARINE_OPERATOR',status:'ACTIVE'}};
  const state={assets:[],pending:[],decision:null,overviewCalls:0,uploadedPayload:null,ownerAccess:0,adminAccess:0};
  const requireAuth=request=>request.headers().authorization==='Bearer marine-e2e-access';
  const assetSummary=()=>{const asset=state.assets[0];if(!asset)return null;const {documents,...summary}=asset;return summary};
  await page.route(/\/api\/v1\/me$/,route=>requireAuth(route.request())?json(route,profile):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/credentials$/,route=>requireAuth(route.request())?json(route,[]):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/me\/diver-profile$/,route=>requireAuth(route.request())?json(route,{profile:null,equipment:[]}):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/organizations\/mine$/,route=>requireAuth(route.request())?json(route,[membership]):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/marine-operations\/overview\/mine$/,route=>{if(!requireAuth(route.request()))return json(route,{message:'Unauthorized'},401);state.overviewCalls++;return json(route,{generatedAt:new Date().toISOString(),metrics:{activeAssets:state.assets.filter(asset=>asset.status==='ACTIVE').length,scheduledTrips:0,openMaintenance:0,confirmedBookings:0}})});
  await page.route(/\/api\/v1\/marine-operations\/assets\/mine$/,route=>requireAuth(route.request())?json(route,state.assets):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/marine-operations\/assets$/,route=>{
    if(!requireAuth(route.request()))return json(route,{message:'Unauthorized'},401);
    const body=route.request().postDataJSON();expect(body.hullNumber).toBe('SA-QA-HULL-2026-01');const asset={id:'asset-marine-e2e',organizationId:body.organizationId,name:body.name,assetType:body.assetType,registrationNumber:body.registrationNumber||null,hullNumber:body.hullNumber||null,passengerCapacity:body.passengerCapacity||null,status:'ACTIVE',documents:[],maintenance:[],updatedAt:new Date().toISOString()};state.assets=[asset];return json(route,asset,201);
  });
  await page.route(/\/api\/v1\/marine-operations\/assets\/asset-marine-e2e\/documents$/,route=>{
    if(!requireAuth(route.request()))return json(route,{message:'Unauthorized'},401);
    const body=route.request().postDataJSON();state.uploadedPayload=body;const doc={id:'marine-doc-e2e',marineAssetId:'asset-marine-e2e',documentType:body.documentType,referenceNumber:body.referenceNumber||null,expiresAt:body.expiresAt?new Date(body.expiresAt).toISOString():null,originalName:body.originalName,hasFile:Boolean(body.base64),status:'PENDING',reviewRevision:'a'.repeat(64),verifiedAt:null,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};state.assets[0].documents=[doc];state.pending=[doc];return json(route,{...doc,marineAsset:assetSummary()},201);
  });
  await page.route(/\/api\/v1\/marine-operations\/review-centers$/,route=>json(route,[{id:'center-e2e',displayName:'مركز الاختبار'}]));
  await page.route(/\/api\/v1\/marine-operations\/assets\/asset-marine-e2e\/review-center$/,route=>{
    expect(route.request().postDataJSON().centerId).toBe('center-e2e');
    state.assets[0].reviewCenterId='center-e2e';return json(route,{reviewCenterId:'center-e2e'});
  });
  await page.route(/\/api\/v1\/marine-operations\/center\/documents\/pending$/,route=>json(route,state.pending.filter(d=>d.status==='PENDING').map(d=>({...d,marineAsset:assetSummary()}))));
  await page.route(/\/api\/v1\/marine-operations\/center\/documents\/marine-doc-e2e\/decision$/,route=>{
    const doc=state.pending[0];expect(route.request().postDataJSON().outcome).toBe('FORWARD');
    doc.status='OPERATIONS_PENDING';doc.reviewRevision='a'.repeat(64);return json(route,doc);
  });
  await page.route(/\/api\/v1\/marine-operations\/operations\/capability$/,route=>json(route,{canRecommend:true}));
  await page.route(/\/api\/v1\/marine-operations\/operations\/documents\/pending$/,route=>json(route,state.pending.filter(d=>d.status==='OPERATIONS_PENDING').map(d=>({...d,marineAsset:assetSummary()}))));
  await page.route(/\/api\/v1\/marine-operations\/operations\/documents\/marine-doc-e2e\/decision$/,route=>{
    expect(route.request().postDataJSON()).toMatchObject({outcome:'RECOMMEND',note:'Reviewed current file'});
    state.pending[0].status='PLATFORM_PENDING';state.pending[0].reviewRevision='b'.repeat(64);return json(route,state.pending[0]);
  });
  await page.route(/\/api\/v1\/marine-operations\/admin\/documents\/pending$/,route=>requireAuth(route.request())?json(route,state.pending.filter(doc=>doc.status==='PLATFORM_PENDING').map(doc=>({...doc,marineAsset:assetSummary()}))):json(route,{message:'Unauthorized'},401));
  await page.route(/\/api\/v1\/marine-operations\/assets\/asset-marine-e2e\/documents\/marine-doc-e2e\/access$/,route=>{state.ownerAccess++;return json(route,{url:'about:blank#marine-owner-document'})});
  await page.route(/\/api\/v1\/marine-operations\/admin\/documents\/marine-doc-e2e\/access$/,route=>{state.adminAccess++;return json(route,{url:'about:blank#marine-review-document'})});
  await page.route(/\/api\/v1\/marine-operations\/admin\/documents\/marine-doc-e2e\/decision$/,route=>{
    if(!requireAuth(route.request()))return json(route,{message:'Unauthorized'},401);
    state.decision=route.request().postDataJSON();const doc=state.pending[0];doc.status=state.decision.outcome;doc.verifiedAt=state.decision.outcome==='VERIFIED'?new Date().toISOString():null;state.pending=[];state.assets[0].documents=[doc];return json(route,{...doc,marineAsset:assetSummary()});
  });

  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.HydrolandAuth&&window.HydrolandProfile&&window.HydrolandMarineDocuments));
  await page.evaluate(async()=>{sessionStorage.setItem('hl-access-token','marine-e2e-access');sessionStorage.setItem('hl-refresh-token','marine-e2e-refresh');window.HydrolandAuth.syncAuthUi();document.dispatchEvent(new CustomEvent('hydroland:auth-changed'));await window.HydrolandProfile.load()});
  await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="boat"]').click();
  const panel=page.locator('#hl-marine-documents');
  const dashboard=page.locator('.hl-role-dashboard[data-role="boat"]');
  await expect(dashboard.locator('.hl-role-tile b').nth(0)).toHaveText('0');

  await dashboard.locator('[data-action-label="المستندات والتراخيص"]').click();
  await expect(panel).toBeVisible();
  await page.evaluate(()=>{document.getElementById('hl-marine-documents').hidden=true});
  await dashboard.locator('.hl-portal-nav-item[data-portal-label="المستندات والتراخيص"]').click();
  await expect(panel).toBeVisible();
  await page.evaluate(()=>window.HydrolandMarineDocuments.refresh());
  const assetForm=panel.locator('[data-marine-asset-form]');await assetForm.locator('[name="name"]').fill('قارب القحمة');await assetForm.locator('[name="assetType"]').selectOption('DIVE_BOAT');await assetForm.locator('[name="registrationNumber"]').fill('QA-2026-01');await assetForm.getByLabel('رقم الهيكل',{exact:true}).fill('SA-QA-HULL-2026-01');await assetForm.locator('[name="passengerCapacity"]').fill('10');await assetForm.locator('button[type="submit"]').click();
  await expect.poll(()=>state.assets.length).toBe(1);await expect(panel.locator('[data-marine-asset="asset-marine-e2e"]')).toContainText('قارب القحمة');await expect(dashboard.locator('.hl-role-tile b').nth(0)).toHaveText('1');
  await expect(panel.locator('[data-marine-hull]')).toHaveText('رقم الهيكل: SA-QA-HULL-2026-01');
  const binding=panel.locator('[data-center-binding]');await binding.locator('select').selectOption('center-e2e');await binding.locator('button').click();await expect(binding).toHaveCount(0);
  const slots=panel.locator('[data-marine-asset="asset-marine-e2e"] [data-document-slot]');
  const slot=type=>panel.locator('[data-marine-asset="asset-marine-e2e"] [data-document-slot="'+type+'"]');
  await expect(slots).toHaveCount(6);
  await expect(slots.locator('[data-document-state="missing"]')).toHaveCount(6);
  const registration=slot('REGISTRATION');
  await registration.getByText('رفع الوثيقة',{exact:true}).click();
  const docForm=registration.locator('[data-marine-doc-form]');
  await expect(docForm.locator('[name="documentType"]')).toHaveValue('REGISTRATION');
  await docForm.locator('[name="referenceNumber"]').fill('REG-7788');await docForm.locator('[name="expiresAt"]').fill('2099-09-25');const png=Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),Buffer.from('marine-e2e')]);await docForm.locator('input[type="file"]').setInputFiles({name:'registration.png',mimeType:'image/png',buffer:png});await docForm.locator('button[type="submit"]').click();await expect.poll(()=>state.uploadedPayload?.originalName).toBe('registration.png');expect(Buffer.from(state.uploadedPayload.base64,'base64').equals(png)).toBe(true);expect(state.uploadedPayload.documentType).toBe('REGISTRATION');
  await expect.poll(()=>state.pending.length).toBe(1);await expect(registration.locator('[data-document-state="pending"]')).toHaveText('تحت الإجراء');await expect(panel.locator('[data-marine-asset="asset-marine-e2e"]')).toContainText('بانتظار تدقيق المركز');await panel.getByRole('button',{name:'عرض الملف'}).click();await expect.poll(()=>state.ownerAccess).toBe(1);

  await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="center"]').click();const center=page.locator('.hl-role-dashboard[data-role="center"]');await center.getByRole('button',{name:'وثائق الأصول البحرية'}).click();await expect(panel).toBeVisible();await expect(panel.locator('[data-marine-asset="asset-marine-e2e"]')).toContainText('قارب القحمة');
  await panel.locator('[data-marine-decision="FORWARD"]').click();await expect.poll(()=>state.pending[0]?.status).toBe('OPERATIONS_PENDING');
  await page.locator('[data-portal-profile]:visible, #profile-open:visible').first().click();
  await page.locator('[data-open-marine-recommendations]').click();
  const ops=panel.locator('[data-marine-doc="marine-doc-e2e"]');
  await expect(ops).toContainText('بانتظار توصية العمليات البحرية');
  await expect(ops).toContainText('رقم الهيكل: SA-QA-HULL-2026-01');
  await ops.locator('[data-review-note]').fill('Reviewed current file');
  await ops.locator('[data-marine-decision="RECOMMEND"]').click();
  await expect.poll(()=>state.pending[0]?.status).toBe('PLATFORM_PENDING');
  await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="admin"]').click();
  await page.locator('.hl-role-dashboard .hl-portal-nav-item[data-portal-label="الوساطة البحرية"]').click();
  await expect(panel).toBeVisible();const review=panel.locator('[data-marine-doc="marine-doc-e2e"]');await expect(review).toContainText('REG-7788');await review.getByRole('button',{name:'عرض الملف'}).click();await expect.poll(()=>state.adminAccess).toBe(1);await review.locator('[data-marine-decision="VERIFIED"]').click();
  await expect.poll(()=>state.decision?.outcome).toBe('VERIFIED');expect(state.decision.expectedRevision).toBe('b'.repeat(64));await expect(panel).toContainText('لا توجد وثائق بحرية بانتظار المراجعة');
  // Reopen the owner's workspace with existing records, including an ongoing renewal.
  const approved=state.assets[0].documents[0];
  const example=(type,id,overrides)=>({...approved,documentType:type,id,...overrides});
  state.assets[0].documents=[
    example('REGISTRATION','renewal',{status:'PLATFORM_PENDING'}),
    approved,
    example('NAVIGATION_LICENSE','expired',{expiresAt:'2001-01-01T00:00:00Z'}),
    example('OPERATING_LICENSE','legacy',{hasFile:false,status:'PENDING',originalName:null}),
    example('SAFETY_CERTIFICATE','returned',{status:'RETURNED',reviewNote:'Replace page 2'}),
    example('COMMUNICATIONS_LICENSE','nodate',{expiresAt:null})
  ];
  await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="boat"]').click();
  await dashboard.locator('[data-action-label="المستندات والتراخيص"]').click();
  await expect(registration.locator('[data-document-state="complete"]')).toHaveText('مكتمل');
  await expect(registration).toContainText('بانتظار الإدارة العليا');
  await expect(slot('NAVIGATION_LICENSE').locator('[data-document-state="expired"]')).toHaveText('منتهي');
  await expect(slot('OPERATING_LICENSE').locator('[data-document-state="incomplete"]')).toHaveText('المرفق ناقص');
  await expect(slot('OPERATING_LICENSE').locator('[data-correct-doc="legacy"]')).toHaveCount(1);
  await expect(slot('OPERATING_LICENSE').locator('[data-marine-doc-form]')).toHaveCount(0);
  await expect(slot('SAFETY_CERTIFICATE')).toContainText('Replace page 2');
  await expect(slot('PERIODIC_INSPECTION').locator('[data-document-state="missing"]')).toHaveText('لم يُرفع');
  await expect(slot('COMMUNICATIONS_LICENSE').locator('[data-document-state="complete"]')).toHaveText('مكتمل');
});

test('boat owner registers an existing crew account as an unapproved draft without invoking document upload',async({page})=>{
  const profile={id:'boat-crew-owner',email:'owner@hydroland.test',status:'ACTIVE',roleAssignments:[{id:'boat-crew-role',role:'BOAT_OWNER',status:'ACTIVE'}],person:{firstName:'Boat',lastName:'Owner',phone:null,professional:null}};
  const membership={id:'boat-crew-member',organizationId:'boat-crew-org',accountId:profile.id,role:'OWNER',status:'ACTIVE',organization:{id:'boat-crew-org',displayName:'مشغل قوارب تجريبي',kind:'MARINE_OPERATOR',status:'ACTIVE'}};
  const boat={id:'boat-crew-asset',organizationId:membership.organizationId,name:'قارب طاقم تجريبي',assetType:'DIVE_BOAT',status:'DRAFT',documents:[],maintenance:[],updatedAt:new Date().toISOString()};
  const crew=[];let registered=0,documentUploads=0,crewPdfUploads=0,corrected=0,removed=0;
  await page.route(/\/api\/v1\/me$/,route=>json(route,profile));
  await page.route(/\/api\/v1\/credentials$/,route=>json(route,[]));
  await page.route(/\/api\/v1\/me\/diver-profile$/,route=>json(route,{profile:null,equipment:[]}));
  await page.route(/\/api\/v1\/organizations\/mine$/,route=>json(route,[membership]));
  await page.route(/\/api\/v1\/marine-operations\/review-centers$/,route=>json(route,[]));
  await page.route(/\/api\/v1\/marine-operations\/overview\/mine$/,route=>json(route,{generatedAt:new Date().toISOString(),metrics:{activeAssets:0,scheduledTrips:0,openMaintenance:0,confirmedBookings:0}}));
  await page.route(/\/api\/v1\/marine-operations\/assets\/mine$/,route=>json(route,[boat]));
  await page.route(/\/api\/v1\/marine-operations\/assets\/boat-crew-asset\/crew$/,route=>{
    if(route.request().method()==='GET')return json(route,crew);
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({email:'crew@example.invalid',duty:'CAPTAIN'});
    registered++;const row={id:'crew-draft-one',marineAssetId:boat.id,duty:'CAPTAIN',status:'DRAFT',revision:1,operationalReady:false,documents:[]};
    crew.push(row);return json(route,row,201);
  });
  await page.route(/\/api\/v1\/marine-operations\/assets\/boat-crew-asset\/crew\/crew-draft-one$/,route=>{
    expect(route.request().method()).toBe('PATCH');
    expect(route.request().postDataJSON()).toEqual({duty:'ENGINEER',expectedRevision:1});
    corrected++;Object.assign(crew[0],{duty:'ENGINEER',revision:2,status:'DRAFT'});return json(route,{id:crew[0].id,duty:'ENGINEER',revision:2,status:'DRAFT',operationalReady:false});
  });
  await page.route(/\/api\/v1\/marine-operations\/assets\/boat-crew-asset\/crew\/crew-draft-one\/remove$/,route=>{
    expect(route.request().method()).toBe('POST');expect(route.request().postDataJSON()).toEqual({expectedRevision:2});
    removed++;Object.assign(crew[0],{revision:3,status:'REMOVED'});return json(route,{id:crew[0].id,revision:3,status:'REMOVED',operationalReady:false,preservedHistory:true});
  });
  await page.route(/\/api\/v1\/marine-operations\/assets\/boat-crew-asset\/documents$/,route=>{
    documentUploads++;return json(route,{message:'unexpected document upload'},400);
  });
  await page.route(/\/api\/v1\/marine-operations\/assets\/boat-crew-asset\/crew\/crew-draft-one\/documents$/,route=>{
    expect(route.request().method()).toBe('POST');
    const data=route.request().postDataJSON();
    expect(data.documentType).toBe('CREW_LICENSE');
    expect(data.mimeType).toBe('application/pdf');
    expect(Buffer.from(data.base64,'base64').toString('utf8').startsWith('%PDF-1.4')).toBe(true);
    crewPdfUploads++;
    const saved={id:'crew-license-e2e',documentType:data.documentType,referenceNumber:data.referenceNumber||null,
      originalName:data.originalName,mimeType:data.mimeType,status:'PENDING',hasFile:true};
    crew[0].documents.push(saved);return json(route,saved,201);
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.HydrolandAuth&&window.HydrolandProfile&&window.HydrolandMarineDocuments));
  await page.evaluate(async()=>{sessionStorage.setItem('hl-access-token','boat-crew-access');sessionStorage.setItem('hl-refresh-token','boat-crew-refresh');window.HydrolandAuth.syncAuthUi();document.dispatchEvent(new CustomEvent('hydroland:auth-changed'));await window.HydrolandProfile.load()});
  await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="boat"]').click();
  await page.locator('.hl-role-dashboard[data-role="boat"] [data-action-label="المستندات والتراخيص"]').click();
  const crewCard=page.locator('#hl-marine-documents [data-boat-crew="boat-crew-asset"]');
  await expect(crewCard).toContainText('طاقم القارب');
  await crewCard.locator('[name="email"]').fill('crew@example.invalid');
  await crewCard.locator('[name="duty"]').selectOption('CAPTAIN');
  await crewCard.getByRole('button',{name:'إضافة عضو طاقم'}).click();
  await expect.poll(()=>registered).toBe(1);
  await expect(crewCard).toContainText('DRAFT');
  await expect(crewCard).toContainText('مسودّة فقط');
  expect(documentUploads).toBe(0);
  expect(crew[0].operationalReady).toBe(false);
  for(const type of ['CREW_LICENSE','QUALIFICATION','CONTRACT']){
    await expect(crewCard.locator('[data-crew-doc-slot="'+type+'"]')).toBeVisible();
  }
  const license=crewCard.locator('[data-crew-doc-slot="CREW_LICENSE"]');
  await license.locator('summary').click();
  await license.locator('input[type="file"]').setInputFiles({name:'captain.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nsynthetic private fixture')});
  await license.locator('[name="referenceNumber"]').fill('CREW-QA-01');
  await license.getByRole('button',{name:'رفع ملف الطاقم'}).click();
  await expect.poll(()=>crewPdfUploads).toBe(1);
  await expect(license).toContainText('captain.pdf');
  expect(crew[0].status).toBe('DRAFT');
  expect(crew[0].operationalReady).toBe(false);
  expect(documentUploads).toBe(0);
  await crewCard.locator('[data-crew-correct] select[name="duty"]').selectOption('ENGINEER');
  await crewCard.getByRole('button',{name:'حفظ التعديل'}).click();
  await expect.poll(()=>corrected).toBe(1);
  await expect(crewCard).toContainText('ENGINEER');
  page.once('dialog',dialog=>dialog.dismiss());
  await crewCard.getByRole('button',{name:'إزالة عضو الطاقم'}).click();
  expect(removed).toBe(0);
  page.once('dialog',dialog=>dialog.accept());
  await crewCard.getByRole('button',{name:'إزالة عضو الطاقم'}).click();
  await expect.poll(()=>removed).toBe(1);
  await expect(crewCard).toContainText('REMOVED');
  await expect(crewCard).toContainText('captain.pdf');
  await expect(crewCard.locator('[data-crew-correct]')).toHaveCount(0);
  expect(crew[0].operationalReady).toBe(false);
});


test('owner submission and center-review UI stages with mocked roles do not grant operational activation',async({page})=>{
  // UI-only mock: a single browser account switches roles; backend center reviewer
  // independence must be tested separately with distinct people and real PostgreSQL.
  const profile={id:'review-e2e',email:'owner@hydroland.test',status:'ACTIVE',roleAssignments:[{id:'review-boat-role',role:'BOAT_OWNER',status:'ACTIVE'},{id:'review-center-role',role:'DIVE_CENTER',status:'ACTIVE'}],person:{firstName:'Reviewer',lastName:'E2E',phone:null,professional:null}};
  const operator={id:'review-operator',organizationId:'review-operator-org',accountId:profile.id,role:'OWNER',status:'ACTIVE',organization:{id:'review-operator-org',displayName:'المشغل التجريبي',kind:'MARINE_OPERATOR',status:'ACTIVE'}};
  const center={id:'review-center',organizationId:'review-center-org',accountId:profile.id,role:'OWNER',status:'ACTIVE',organization:{id:'review-center-org',displayName:'المركز التجريبي',kind:'DIVE_CENTER',status:'ACTIVE'}};
  const boat={id:'review-boat',organizationId:operator.organizationId,name:'قارب المراجعة',status:'DRAFT',assetType:'DIVE_BOAT',reviewCenterId:center.organizationId,documents:[],maintenance:[]};
  const member={id:'review-crew',marineAssetId:boat.id,duty:'CAPTAIN',status:'DRAFT',revision:4,operationalReady:false,memberName:'قائد تجريبي',
    documents:['CREW_LICENSE','QUALIFICATION','CONTRACT'].map((documentType,index)=>({id:'pdf-'+index,documentType,originalName:'source-'+index+'.pdf',hasFile:true,status:'PENDING'}))};
  let submitted=0,forwarded=0,recommended=0,rejected=0;
  await page.route(/\/api\/v1\/me$/,route=>json(route,profile));
  await page.route(/\/api\/v1\/credentials$/,route=>json(route,[]));
  await page.route(/\/api\/v1\/me\/diver-profile$/,route=>json(route,{profile:null,equipment:[]}));
  await page.route(/\/api\/v1\/organizations\/mine$/,route=>json(route,[operator,center]));
  await page.route(/\/api\/v1\/marine-operations\/review-centers$/,route=>json(route,[{id:center.organizationId,displayName:center.organization.displayName}]));
  await page.route(/\/api\/v1\/marine-operations\/overview\/mine$/,route=>json(route,{generatedAt:new Date().toISOString(),metrics:{activeAssets:0,scheduledTrips:0,openMaintenance:0,confirmedBookings:0}}));
  await page.route(/\/api\/v1\/marine-operations\/assets\/mine$/,route=>json(route,[boat]));
  await page.route(/\/api\/v1\/marine-operations\/assets\/review-boat\/crew$/,route=>json(route,[member]));
  await page.route(/\/api\/v1\/marine-operations\/assets\/review-boat\/crew\/review-crew\/submit$/,route=>{
    expect(route.request().postDataJSON()).toEqual({expectedRevision:4});
    submitted++;member.status='CENTER_PENDING';member.revision=5;
    return json(route,{id:member.id,status:member.status,revision:member.revision,operationalReady:false},201);
  });
  await page.route(/\/api\/v1\/marine-operations\/center\/documents\/pending$/,route=>json(route,[]));
  await page.route(/\/api\/v1\/marine-operations\/center\/crew\/pending$/,route=>json(route,member.status==='CENTER_PENDING'?
    [{id:member.id,status:member.status,revision:member.revision,memberName:member.memberName,duty:member.duty,boatName:boat.name,
      documents:member.documents}]:[]));
  await page.route(/\/api\/v1\/marine-operations\/center\/crew\/review-crew\/decision$/,route=>{
    expect(route.request().postDataJSON()).toMatchObject({outcome:'FORWARD',expectedRevision:5,note:'Three PDFs reviewed'});
    forwarded++;member.status='OPERATIONS_PENDING';member.revision=6;
    return json(route,{id:member.id,status:member.status,revision:6,operationalReady:false},201);
  });
  await page.route(/\/api\/v1\/marine-operations\/operations\/documents\/pending$/,route=>json(route,[]));
  await page.route(/\/api\/v1\/marine-operations\/admin\/documents\/pending$/,route=>json(route,[]));
  await page.route(/\/api\/v1\/marine-operations\/operations\/crew\/pending$/,route=>json(route,member.status==='OPERATIONS_PENDING'?
    [{id:member.id,status:member.status,revision:member.revision,memberName:member.memberName,duty:member.duty,boatName:boat.name,documents:member.documents}]:[]));
  await page.route(/\/api\/v1\/marine-operations\/operations\/crew\/review-crew\/decision$/,route=>{
    expect(route.request().postDataJSON()).toMatchObject({outcome:'RECOMMEND',expectedRevision:6,note:'Recommend independent review'});
    recommended++;member.status='PLATFORM_PENDING';member.revision=7;
    return json(route,{id:member.id,status:member.status,revision:member.revision,operationalReady:false},201);
  });
  await page.route(/\/api\/v1\/marine-operations\/admin\/crew\/pending$/,route=>json(route,member.status==='PLATFORM_PENDING'?
    [{id:member.id,status:member.status,revision:member.revision,memberName:member.memberName,duty:member.duty,boatName:boat.name,documents:member.documents}]:[]));
  await page.route(/\/api\/v1\/marine-operations\/admin\/crew\/review-crew\/decision$/,route=>{
    const body=route.request().postDataJSON();
    if(body.outcome==='APPROVE')return json(route,{message:'F02_ROLE_SPECIFIC_QUALIFICATION_GATE_NOT_ACCEPTED'},409);
    expect(body).toMatchObject({outcome:'REJECT',expectedRevision:7,note:'Evidence not sufficient for final approval'});
    rejected++;member.status='REJECTED';member.revision=8;
    return json(route,{id:member.id,status:member.status,revision:member.revision,operationalReady:false},201);
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.HydrolandAuth&&window.HydrolandProfile&&window.HydrolandMarineDocuments));
  await page.evaluate(async()=>{sessionStorage.setItem('hl-access-token','review-access');sessionStorage.setItem('hl-refresh-token','review-refresh');window.HydrolandAuth.syncAuthUi();document.dispatchEvent(new CustomEvent('hydroland:auth-changed'));await window.HydrolandProfile.load()});
  await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="boat"]').click();
  await page.locator('.hl-role-dashboard[data-role="boat"] [data-action-label="المستندات والتراخيص"]').click();
  const card=page.locator('#hl-marine-documents [data-crew-member-card="review-crew"]');
  await expect(card.getByRole('button',{name:'إرسال الطاقم للمراجعة'})).toBeEnabled();
  await card.getByRole('button',{name:'إرسال الطاقم للمراجعة'}).click();
  await expect.poll(()=>submitted).toBe(1);
  await expect(card).toContainText('CENTER_PENDING');
  await openWorkspaceSwitcher(page);await page.locator('#role-dialog [data-role="center"]').click();
  await page.locator('.hl-role-dashboard[data-role="center"]').getByRole('button',{name:'وثائق الأصول البحرية'}).click();
  const queue=page.locator('[data-center-crew-review] [data-center-crew-member="review-crew"]');
  await expect(queue).toContainText('قائد تجريبي');
  await expect(queue).toContainText('source-0.pdf');
  await queue.locator('[data-center-crew-note]').fill('Three PDFs reviewed');
  await queue.getByRole('button',{name:'الموافقة الأولية والإحالة'}).click();
  await expect.poll(()=>forwarded).toBe(1);
  await expect(queue).toHaveCount(0);
  expect(member.status).toBe('OPERATIONS_PENDING');
  expect(member.operationalReady).toBe(false);
  // UI-only role simulation; actual reviewer independence is a separate HTTP/DB gate.
  await page.evaluate(()=>window.HydrolandMarineDocuments.open('operations'));
  const ops=page.locator('[data-stage-crew-review] [data-stage-crew-member="review-crew"]');
  await expect(ops).toContainText('قائد تجريبي');
  await ops.locator('[data-stage-crew-note]').fill('Recommend independent review');
  await ops.getByRole('button',{name:'إحالة للإدارة العليا'}).click();
  await expect.poll(()=>recommended).toBe(1);
  await page.evaluate(()=>window.HydrolandMarineDocuments.open('admin'));
  const admin=page.locator('[data-stage-crew-review] [data-stage-crew-member="review-crew"]');
  await expect(admin).toContainText('قائد تجريبي');
  // The production gate rejects premature administrative approval.
  await admin.locator('[data-stage-crew-note]').fill('Evidence not sufficient for final approval');
  await admin.getByRole('button',{name:'رفض طلب الطاقم'}).click();
  await expect.poll(()=>rejected).toBe(1);
  await expect(admin).toHaveCount(0);
  expect(member.status).toBe('REJECTED');
  expect(member.operationalReady).toBe(false);
});
