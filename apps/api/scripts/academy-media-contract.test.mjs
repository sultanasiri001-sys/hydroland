import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import { ACADEMY_MEDIA_LIMIT, parseAcademyMediaUpload } from '../src/governance/academy-media-contract.ts';

const clip=JSON.parse(await readFile(new URL('../../web/e2e/fixtures/academy-synthetic-clip.json',import.meta.url),'utf8'));
const pdf=await PDFDocument.create();pdf.addPage();
const pdfBytes=Buffer.from(await pdf.save({useObjectStreams:false}));
const input=(bytes=pdfBytes,mimeType='application/pdf')=>({requestId:randomUUID(),centerOrganizationId:randomUUID(),catalogAgencyId:randomUUID(),title:'Synthetic rights test',originalName:mimeType==='video/mp4'?'synthetic.mp4':'synthetic.pdf',mimeType,base64:bytes.toString('base64'),rightsReference:'SYNTHETIC_TEST_ONLY_NO_CONTENT_LICENSE',rightsValidUntil:new Date(Date.now()+86400000).toISOString()});
const reject=value=>assert.rejects(parseAcademyMediaUpload(value),error=>error.getStatus?.()===400);

test('private upload preserves exact PDF and playable synthetic MP4 bytes and agency scope',async()=>{
  for(const [bytes,type]of [[pdfBytes,'application/pdf'],[Buffer.from(clip.base64,'base64'),'video/mp4']]){
    const source=input(bytes,type),result=await parseAcademyMediaUpload(source);
    assert.equal(result.catalogAgencyId,source.catalogAgencyId);assert.equal(result.byteSize,bytes.length);
    assert.deepEqual(Buffer.from(result.bytes),bytes);
    assert.equal(result.contentHash,createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(createHash('sha256').update(Buffer.from(clip.base64,'base64')).digest('hex'),clip.sha256);
});
test('strict private upload contract rejects injected approval state, missing agency and ambiguous bytes',async()=>{
  await reject({...input(),state:'PUBLISHED'});await reject({...input(),reviewed:true});
  await reject({...input(),catalogAgencyId:undefined});
  await reject({...input(),base64:pdfBytes.toString('base64')+'\n'});
  await reject({...input(),base64:'!!!!'.repeat(20)});
  await reject({...input(),base64:Buffer.alloc(ACADEMY_MEDIA_LIMIT+1).toString('base64')});
});
test('private media rejects active PDF content and MIME spoofing before review',async()=>{
  const active=await PDFDocument.create();active.addPage();
  active.catalog.set(PDFName.of('OpenAction'),active.context.obj({S:'JavaScript',JS:PDFString.of('app.alert(1)')}));
  await reject(input(Buffer.from(await active.save({useObjectStreams:false}))));
  const compressed=await PDFDocument.create();compressed.addPage();
  compressed.context.register(compressed.context.obj({S:'JavaScript',JS:PDFString.of('app.alert(1)')}));
  await reject(input(Buffer.from(await compressed.save({useObjectStreams:true}))));
  await reject(input(Buffer.from(clip.base64,'base64'),'application/pdf'));
  await reject(input(pdfBytes,'video/mp4'));
  await reject(input(pdfBytes,'video/webm'));
  await reject({...input(),mimeType:'text/html'});
});
test('rights expiry and safe download names cannot be omitted or bypassed',async()=>{
  for(const rightsValidUntil of [null,'2020-01-01T00:00:00.000Z','2030-01-01','bad-date'])await reject({...input(),rightsValidUntil});
  for(const originalName of ['../book.pdf','folder\\book.pdf','book\r\nX-Injected: true.pdf'])await reject({...input(),originalName});
  await reject({...input(),rightsReference:''});
});
