// Native PostgreSQL queue/locks and the real email adapter, with loopback-only
// synthetic transport. No real recipient, provider, invoice or financial event.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';

const url = new URL(process.env.DATABASE_URL || 'postgresql://missing');
assert(process.env.NODE_ENV === 'test' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)
  && url.pathname === '/commerce_notice_test', 'Requires disposable loopback commerce_notice_test');
const require = createRequire(import.meta.url);
const { DatabaseService } = require('../dist/database/database.service.js');
const { CustomerNoticeEmailWorker } = require('../dist/integrations/customer-notice-email.worker.js');
const { EmailDeliveryService, ReportEmailError } = require('../dist/integrations/email-delivery.service.js');
const { IntegrationService } = require('../dist/integrations/integration.service.js');
const { AccountInvoicesService } = require('../dist/payments/account-invoices.service.js');
const { PDFDocument } = require('pdf-lib');
const db = new DatabaseService(), requests = [], releases = [];
let rejectNext = false, holdNext;
const provider = createServer(async (req, res) => {
  assert.equal(req.url, '/emails');
  let raw = ''; for await (const chunk of req) raw += chunk;
  requests.push({ key: req.headers['idempotency-key'], body: JSON.parse(raw) });
  if (holdNext) { const held = holdNext; holdNext = null; held.entered(); await held.wait; }
  if (rejectNext) { rejectNext = false; res.writeHead(503); res.end('{}'); return; }
  res.end(JSON.stringify({ id: randomUUID() }));
});
provider.listen(0, '127.0.0.1'); await once(provider, 'listening');
Object.assign(process.env, { HYDROLAND_INTEGRATION_EMAIL_STATUS:'SANDBOX', HYDROLAND_EMAIL_PROVIDER:'RESEND',
  RESEND_API_BASE_URL:'http://127.0.0.1:' + provider.address().port, RESEND_API_KEY:'synthetic-loopback-only',
  HYDROLAND_EMAIL_FROM:'Synthetic <sender@example.invalid>', HYDROLAND_PUBLIC_WEB_ORIGIN:'https://web.example.invalid',
  HYDROLAND_CUSTOMER_EMAIL_MONTHLY_CAP_HALALAS:'10000', HYDROLAND_CUSTOMER_EMAIL_MAX_ATTEMPT_HALALAS:'2' });
delete process.env.HYDROLAND_EMAIL_TEST_RECIPIENT;
const audit = { record:async()=>{}, recordProviderState:async()=>{} };
const email = new EmailDeliveryService(new IntegrationService(audit), audit);
const worker = () => new CustomerNoticeEmailWorker(db, email);
const invoices = new AccountInvoicesService(db);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const budget = async () => (await db.customerNoticeEmailBudget.aggregate({ _sum:{reservedHalalas:true} }))._sum.reservedHalalas || 0;
const fixtureAccount = () => db.account.create({ data:{email:randomUUID()+'@example.invalid',passwordHash:'fixture',
  status:'ACTIVE',emailVerifiedAt:new Date(),person:{create:{firstName:'Synthetic',lastName:'Invoice'}}} });
const due = fixture => db.customerNoticeEmail.update({where:{id:fixture.mail.id},data:{nextAttemptAt:new Date(0)}});
const row = fixture => db.customerNoticeEmail.findUniqueOrThrow({where:{id:fixture.mail.id}});
const suppressWaiting = () => db.customerNoticeEmail.updateMany({where:{state:{in:['PENDING','INVOICE_PENDING','WAITING_DOCUMENT','WAITING_INVOICE']}},data:{state:'SUPPRESSED'}});
let groups = 0;
const pass = message => { groups++; console.log('PASS invoice original: '+message); };
const within = promise => Promise.race([promise,new Promise((_,reject)=>{
  const timer=setTimeout(()=>reject(Error('Synthetic concurrency boundary was not reached')),10000);timer.unref();
})]);
try {
  await suppressWaiting();
  const buyer = await fixtureAccount(), other = await fixtureAccount(), seller = await fixtureAccount();
  const organization = await db.organization.create({data:{ownerId:seller.id,displayName:'Synthetic original supplier',kind:'DIVE_CENTER',status:'ACTIVE'}});
  await db.organizationMember.create({data:{organizationId:organization.id,accountId:seller.id,status:'ACTIVE',role:'OWNER'}});
  await db.roleAssignment.create({data:{accountId:seller.id,role:'DIVE_CENTER',status:'ACTIVE'}});
  const product = await db.storeProduct.create({data:{organizationId:organization.id,sku:randomUUID(),nameAr:'Synthetic item',priceMinor:500}});
  async function fixture({ document=true, status='ISSUED' }={}) {
    const number='SYNTHETIC-'+randomUUID(), pdf=await PDFDocument.create();
    pdf.addPage().drawText(number); const bytes=Buffer.from(await pdf.save());
    const order=await db.storeOrder.create({data:{accountId:buyer.id,totalMinor:500,
      items:{create:{productId:product.id,quantity:1,unitPriceMinor:500,contractSnapshot:{issuer:{organizationId:organization.id}}}}}});
    const payment=await db.storePayment.create({data:{orderId:order.id,accountId:buyer.id,amountMinor:500,idempotencyKey:randomUUID()}});
    const native=await db.storeInvoice.create({data:{paymentId:payment.id,number,status}});
    const key={sourceType:'STORE_ORDER',sourceId:order.id};
    if(document)await invoices.attach(seller.id,key,number,{buffer:bytes,mimetype:'application/pdf'});
    const mail=await db.customerNoticeEmail.findFirstOrThrow({where:{sourceType:key.sourceType,sourceId:key.sourceId}});
    return { key, native, mail, bytes, number };
  }

  const missing=await fixture({document:false}), initialBudget=await budget();
  assert.equal(missing.mail.state,'INVOICE_PENDING','The migration must route new invoices away from legacy PENDING workers');
  const legacyCandidates=await db.$queryRaw`SELECT id FROM "CustomerNoticeEmail" WHERE state='PENDING' AND id=${missing.mail.id}`;
  assert.equal(legacyCandidates.length,0);
  await worker().poll(); await due(missing); await worker().poll();
  const waiting=await row(missing); assert.equal(waiting.state,'WAITING_DOCUMENT');
  assert.equal(waiting.firstAttemptAt,null); assert.equal(waiting.invoiceDocumentSha256,null);
  assert.equal(await budget(),initialBudget); assert.equal(requests.length,0);
  assert.equal(await db.accountInvoiceDocument.count({where:missing.key}),0,'No replacement PDF is fabricated');
  pass('original absent stays explicit and retryable without provider traffic, fabricated document or budget reservation');

  await invoices.attach(seller.id,missing.key,missing.number,{buffer:missing.bytes,mimetype:'application/pdf'});
  await due(missing); await Promise.all([worker().poll(),worker().poll()]);
  const delivered=requests.at(-1); assert.equal(requests.length,1);
  assert.deepEqual(delivered.body.to,[buyer.email]); assert.equal(delivered.body.attachments.length,1);
  assert.equal(delivered.body.attachments[0].filename,'invoice.pdf');
  assert.equal(delivered.body.attachments[0].content_type,'application/pdf');
  assert.deepEqual(Buffer.from(delivered.body.attachments[0].content,'base64'),missing.bytes);
  assert.deepEqual(await invoices.download(buyer.id,missing.key),missing.bytes);
  assert.equal((await row(missing)).invoiceDocumentSha256,hash(missing.bytes));
  assert.equal((await row(missing)).state,'PROVIDER_ACCEPTED');
  assert.equal(delivered.key,'hydroland-customer/'+missing.mail.id);
  await invoices.attach(seller.id,missing.key,missing.number,{buffer:missing.bytes,mimetype:'application/pdf'});
  await worker().poll(); assert.equal(requests.length,1);
  assert.equal(await db.customerNoticeEmail.count({where:{sourceType:missing.key.sourceType,sourceId:missing.key.sourceId}}),1);
  pass('late original resumes exactly once; recipient, source, decoded bytes, digest and durable notice identity match');

  const retry=await fixture(), beforeRetry=await budget(); rejectNext=true;
  await worker().poll(); const first=requests.at(-1), firstAttempt=(await row(retry)).firstAttemptAt;
  assert.equal((await row(retry)).state,'INVOICE_PENDING');
  await due(retry); await Promise.all([worker().poll(),worker().poll()]);
  assert.deepEqual(requests.at(-1),first); assert.equal((await row(retry)).state,'PROVIDER_ACCEPTED');
  assert.equal((await row(retry)).firstAttemptAt.getTime(),firstAttempt.getTime());
  assert.equal(await budget(),beforeRetry+4); const afterRetry=requests.length;
  await worker().poll(); assert.equal(requests.length,afterRetry);
  pass('transport retry preserves the exact PDF/body/key across concurrent workers and reserves only actual attempts');

  const changed=await fixture(); rejectNext=true; await worker().poll();
  const changedBudget=await budget(), changedSends=requests.length;
  const replacement=Buffer.concat([changed.bytes,Buffer.from('\n% changed synthetic original')]);
  await db.accountInvoiceDocument.update({where:{sourceType_sourceId:changed.key},data:{content:replacement,sha256:hash(replacement)}});
  await due(changed); await worker().poll();
  assert.equal((await row(changed)).state,'REVIEW_REQUIRED'); assert.equal((await row(changed)).invoiceDocumentSha256,hash(changed.bytes));
  assert.equal(requests.length,changedSends); assert.equal(await budget(),changedBudget);
  pass('changed valid original after an uncertain attempt is blocked without changing the frozen body or reserving again');

  const corruptions=[
    ['hash',f=>({sha256:'0'.repeat(64)})],
    ['seller',f=>({sellerId:randomUUID()})],
    ['buyer organization',f=>({buyerOrganizationId:randomUUID()})],
    ['native number',f=>({number:'WRONG-'+randomUUID()})],
    ['invalid PDF',f=>{const content=Buffer.from('not a PDF');return {content,sha256:hash(content)};}],
    ['oversized PDF',f=>{const content=Buffer.concat([Buffer.from('%PDF-'),Buffer.alloc(5_000_000)]);return {content,sha256:hash(content)};}]
  ];
  const invalidStart=requests.length, invalidBudget=await budget();
  for(const [name,change] of corruptions){
    const invalid=await fixture();
    await db.accountInvoiceDocument.update({where:{sourceType_sourceId:invalid.key},data:change(invalid)});
    await worker().poll(); assert.equal((await row(invalid)).state,'REVIEW_REQUIRED',name);
    assert.equal((await row(invalid)).firstAttemptAt,null,name);
  }
  assert.equal(requests.length,invalidStart);assert.equal(await budget(),invalidBudget);
  pass('hash, seller, buyer organization, native number, PDF signature and size mismatches all fail before spending or transport');

  const foreign=await fixture(), foreignSends=requests.length, foreignBudget=await budget();
  await db.customerNoticeEmail.update({where:{id:foreign.mail.id},data:{accountId:other.id}});
  await worker().poll(); assert.equal((await row(foreign)).state,'SUPPRESSED');
  assert.equal(requests.length,foreignSends); assert.equal(await budget(),foreignBudget);
  await assert.rejects(()=>invoices.download(other.id,foreign.key),error=>error.getStatus()===404);
  pass('a foreign buyer cannot obtain the original by a modified outbox recipient or the native download route');

  const voided=await fixture(), draft=await fixture({status:'DRAFT'}), draftBudget=await budget(), draftSends=requests.length;
  await db.storeInvoice.update({where:{id:voided.native.id},data:{status:'VOID'}});
  await worker().poll(); assert.equal((await row(voided)).state,'SUPPRESSED');
  assert.equal((await row(draft)).state,'WAITING_INVOICE'); assert.equal((await row(draft)).firstAttemptAt,null);
  assert.equal(requests.length,draftSends); assert.equal(await budget(),draftBudget);
  await db.storeInvoice.update({where:{id:draft.native.id},data:{status:'PAID'}}); await due(draft); await worker().poll();
  assert.equal((await row(draft)).state,'PROVIDER_ACCEPTED'); assert.equal(requests.length,draftSends+1);
  assert.deepEqual(Buffer.from(requests.at(-1).body.attachments[0].content,'base64'),draft.bytes);
  pass('void invoices are suppressed and drafts wait without budget; native issuance resumes the same original and notice');

  const legacy=await fixture(), legacyAt=new Date(Date.now()-60_000), legacySends=requests.length, legacyBudget=await budget();
  await db.customerNoticeEmail.update({where:{id:legacy.mail.id},data:{firstAttemptAt:legacyAt,recipientHash:hash(buyer.email)}});
  await worker().poll(); assert.equal((await row(legacy)).state,'REVIEW_REQUIRED');
  assert.equal((await row(legacy)).firstAttemptAt.getTime(),legacyAt.getTime()); assert.equal((await row(legacy)).invoiceDocumentSha256,null);
  assert.equal(requests.length,legacySends); assert.equal(await budget(),legacyBudget);
  pass('pre-upgrade link-only attempt keeps its original identity for review and cannot replay with a changed PDF payload');

  const expired=await fixture(), expiredBudget=await budget(), expiredSends=requests.length;
  await db.customerNoticeEmail.update({where:{id:expired.mail.id},data:{firstAttemptAt:new Date(Date.now()-24*60*60_000),
    recipientHash:hash(buyer.email),invoiceDocumentSha256:hash(expired.bytes)}});
  await worker().poll(); assert.equal((await row(expired)).state,'REVIEW_REQUIRED');
  assert.equal(requests.length,expiredSends); assert.equal(await budget(),expiredBudget);
  pass('the existing provider-key age limit still prevents an expired duplicate submission');

  const changedRecipient=await fixture(); rejectNext=true; await worker().poll();
  const recipientSends=requests.length, recipientBudget=await budget(), oldEmail=buyer.email;
  await db.account.update({where:{id:buyer.id},data:{email:randomUUID()+'@example.invalid'}});
  await due(changedRecipient); await worker().poll(); assert.equal((await row(changedRecipient)).state,'REVIEW_REQUIRED');
  assert.equal(requests.length,recipientSends);assert.equal(await budget(),recipientBudget);
  await db.account.update({where:{id:buyer.id},data:{email:oldEmail}});
  pass('recipient changes after an uncertain attempt require review without leaking the original to a new address');

  const locked=await fixture(); let entered, release;
  const enteredPromise=new Promise(resolve=>{entered=resolve;}), wait=new Promise(resolve=>{release=resolve;});
  releases.push(release); holdNext={entered,wait};
  const sending=worker().poll(); await within(enteredPromise); let voidCommitted=false;
  const voiding=db.storeInvoice.update({where:{id:locked.native.id},data:{status:'VOID'}}).then(()=>{voidCommitted=true;});
  await new Promise(resolve=>setTimeout(resolve,40)); assert.equal(voidCommitted,false);
  release(); await sending; await voiding;
  assert.equal((await row(locked)).state,'PROVIDER_ACCEPTED');
  assert.deepEqual(Buffer.from(requests.at(-1).body.attachments[0].content,'base64'),locked.bytes);
  pass('the original attachment and native invoice stay locked through the checked transport; concurrent void serializes afterward');

  const boundarySends=requests.length;
  const input={id:randomUUID(),to:buyer.email,event:'INVOICE_ISSUED',sourceType:'STORE_ORDER',sourceId:missing.key.sourceId};
  await assert.rejects(()=>email.sendCustomerNotice(input),error=>error instanceof ReportEmailError&&error.disposition==='PERMANENT');
  await assert.rejects(()=>email.sendCustomerNotice({...input,invoiceDocument:{bytes:missing.bytes,sha256:'0'.repeat(64)}}),error=>error instanceof ReportEmailError);
  await assert.rejects(()=>email.sendCustomerNotice({...input,event:'BOOKING_CONFIRMED',invoiceDocument:{bytes:missing.bytes,sha256:hash(missing.bytes)}}),error=>error instanceof ReportEmailError);
  assert.equal(requests.length,boundarySends);
  pass('the transport itself refuses a missing or corrupt invoice attachment and never attaches invoice data to booking mail');

  console.log(`PASS ${groups} native PostgreSQL/loopback invoice attachment groups; zero real provider requests, messages or production writes.`);
} finally {
  for(const release of releases)release();
  await db.$disconnect(); provider.closeAllConnections(); await new Promise(resolve=>provider.close(resolve));
}
