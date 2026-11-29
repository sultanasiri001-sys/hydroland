'use strict';
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const status = code => error => error.getStatus?.() === code;

module.exports = async ({db,build,requester,foreign}) => {
  const load = path => require(resolve(build,path));
  const {AuditService} = load('audit/audit.service.js');
  const {OrganizationFinancialProfileService} = load('organizations/organization-financial-profile.service.js');
  const {DocumentAuthorizationService} = load('document-forms/document-authorization.service.js');
  const {DocumentAssetService} = load('document-forms/document-asset.service.js');
  const {DocumentBrandingService} = load('document-forms/document-branding.service.js');
  const {DocumentPersistenceController} = load('document-forms/document-persistence.controller.js');
  const authz = new DocumentAuthorizationService(db), assets = new DocumentAssetService(db,authz);
  const profile = new OrganizationFinancialProfileService(db,new AuditService(db)), branding = new DocumentBrandingService(db,authz);
  const controller = new DocumentPersistenceController(null,null,null,null,assets,branding);
  const seller = await db.organization.create({data:{displayName:'Synthetic preview center',legalName:'Synthetic legal seller',kind:'DIVE_CENTER',status:'ACTIVE',ownerId:requester.id}});
  const other = await db.organization.create({data:{displayName:'Other synthetic preview center',kind:'DIVE_CENTER',status:'ACTIVE',ownerId:foreign.id}});
  const member = await db.organizationMember.create({data:{organizationId:seller.id,accountId:requester.id,role:'OWNER',status:'ACTIVE'}});
  await db.organizationMember.create({data:{organizationId:other.id,accountId:foreign.id,role:'OWNER',status:'ACTIVE'}});
  const declaration = {currency:'SAR',taxStatus:'UNDECLARED',registrationStatus:'UNDECLARED',expectedRevision:0};
  const details = {street:'Synthetic street',buildingNumber:'1234',district:'Synthetic district',city:'Synthetic city',postalCode:'12345'};
  const initial = await profile.read(requester.id,seller.id);
  assert.equal(initial.invoiceSeller,undefined); assert.equal(initial.taxStatus,'UNDECLARED');
  const saved = await profile.save(requester.id,seller.id,{...declaration,invoiceSeller:details});
  assert.deepEqual(saved.invoiceSeller,details);
  assert.deepEqual(await profile.read(requester.id,seller.id),saved);
  assert.deepEqual(await profile.save(requester.id,seller.id,{...declaration,invoiceSeller:details}),saved);
  const history = () => db.auditEvent.count({where:{resourceId:seller.id,action:'organization.financial-profile.declared'}});
  assert.equal(await history(),1);
  for (const invoiceSeller of [{vatNumber:'000000000000000'},{buildingNumber:'123'},{postalCode:'1234'},
    {city:'bad\nvalue'},{street:' '},{connected:true},{certificate:'not-accepted'}]) {
    await assert.rejects(async () => profile.save(requester.id,seller.id,{...declaration,expectedRevision:saved.revision,invoiceSeller}),status(400));
  }
  await assert.rejects(async () => profile.save(foreign.id,seller.id,{...declaration,invoiceSeller:details}),status(403));
  await assert.rejects(async () => profile.save(requester.id,seller.id,{...declaration,invoiceSeller:{city:'Changed'}}),status(409));
  const preserved = await profile.save(requester.id,seller.id,{...declaration,expectedRevision:saved.revision,registrationStatus:'IN_PROGRESS'});
  assert.deepEqual(preserved.invoiceSeller,details);
  const cleared = await profile.save(requester.id,seller.id,{...declaration,expectedRevision:preserved.revision,invoiceSeller:null});
  assert.equal(cleared.invoiceSeller,undefined);
  await db.organizationMember.update({where:{id:member.id},data:{role:'OPERATOR'}});
  await assert.rejects(async () => profile.save(requester.id,seller.id,{...declaration,expectedRevision:cleared.revision,invoiceSeller:details}),status(403));
  await db.organizationMember.update({where:{id:member.id},data:{role:'OWNER'}});
  console.log('PASS optional seller fields preserve, clear, validate and require current owner/admin authority');

  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAUAAAAFCAYAAACNbyblAAAAFUlEQVR4nGNkyJ/2nwENMKELUEEQAM9+Ag4W34bAAAAAAElFTkSuQmCC','base64');
  const logo = await assets.uploadLogo(requester.id,seller.id,'image/png',image);
  const foreignLogo = await assets.uploadLogo(foreign.id,other.id,'image/png',image);
  await branding.update(requester.id,seller.id,{logoAssetId:logo.id});
  const counts = () => Promise.all([db.invoice.count(),db.accountInvoiceDocument.count(),db.financeEntry.count(),db.customerNoticeEmail.count()]);
  const before = await counts();
  const preview = await controller.invoiceSeller({auth:{accountId:requester.id}},seller.id);
  assert.equal(preview.organizationId,seller.id); assert.equal(preview.name,seller.legalName);
  assert.equal(preview.logo.mimeType,'image/png'); assert.deepEqual(Buffer.from(preview.logo.base64,'base64'),image);
  assert.equal(preview.vatNumber,undefined);
  await assert.rejects(controller.invoiceSeller({auth:{accountId:foreign.id}},seller.id),status(403));
  await db.organization.update({where:{id:seller.id},data:{documentLogoAssetId:foreignLogo.id}});
  await assert.rejects(controller.invoiceSeller({auth:{accountId:requester.id}},seller.id),status(400));
  await db.organization.update({where:{id:seller.id},data:{documentLogoAssetId:null,legalName:null}});
  const plain = await controller.invoiceSeller({auth:{accountId:requester.id}},seller.id);
  assert.equal(plain.name,seller.displayName); assert.equal(plain.logo,null);
  await db.organizationMember.update({where:{id:member.id},data:{status:'SUSPENDED'}});
  await assert.rejects(controller.invoiceSeller({auth:{accountId:requester.id}},seller.id),status(403));
  assert.deepEqual(await counts(),before);
  console.log('PASS seller preview isolates original logo and membership without invoice, ledger or email creation');
};
