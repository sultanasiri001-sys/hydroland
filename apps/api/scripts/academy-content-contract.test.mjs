import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AcademyContentError, academyHash, academyCurriculumHash, academyLessonHash, parseAcademyAcknowledgement, parseAcademyCurriculumDraft } from '../src/governance/academy-content-contract.ts';

const now = new Date('2026-11-29T00:00:00.000Z');
const pdf = Buffer.from('%PDF-1.7\nSynthetic fixture; not an approved training document.\n%%EOF\n');
const fixture = () => ({title:'Synthetic curriculum',rightsReference:'TEST_ONLY_NOT_LICENSED_CONTENT',rightsValidUntil:'2027-11-29T00:00:00.000Z',lessons:[{title:'First',text:'Plain text'},{title:'Second',pdfBase64:pdf.toString('base64')}]});
const parse = value => parseAcademyCurriculumDraft(value, now);
test('ordered immutable text and PDF hashes; no credentials or completion state', () => {
  const draft = parse(fixture());
  assert.deepEqual(draft.lessons.map(x=>x.sequence),[1,2]);
  assert.equal(draft.lessons[1].pdfHash,academyHash(pdf));
  assert.equal(draft.lessons[1].contentHash,academyLessonHash(draft.lessons[1]));
  assert.equal(draft.contentHash,academyCurriculumHash(draft));
  assert.equal(parse(fixture()).contentHash,draft.contentHash);
  assert.notEqual(parse({...fixture(),lessons:[...fixture().lessons].reverse()}).contentHash,draft.contentHash);
  assert.notEqual(parse({...fixture(),rightsReference:'Different reference'}).contentHash,draft.contentHash);
  assert.notEqual(parse({...fixture(),lessons:[{title:'First',text:'Different'},fixture().lessons[1]]}).contentHash,draft.contentHash);
});
test('rights expiry and precise field set are fail closed', () => {
  for(const input of [{...fixture(),rightsValidUntil:now.toISOString()},{...fixture(),rightsValidUntil:'2027-11-29'},
    {...fixture(),rightsReference:' '},{...fixture(),approved:true},{...fixture(),lessons:[]},
    {...fixture(),lessons:Array(21).fill({title:'Test',text:'Test'})},
    {...fixture(),lessons:[{title:'Test',text:'Test',status:'COMPETENT'}]}]) assert.throws(()=>parse(input),AcademyContentError);
});
test('PDF rejects wrong signature, noncanonical base64, missing EOF and size over budget', () => {
  const payloads = [Buffer.from('not PDF').toString('base64'),pdf.toString('base64')+'\n',Buffer.from('%PDF-1.7\nnot complete').toString('base64'),
    Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(2*1024*1024),Buffer.from('%%EOF')]).toString('base64')];
  for(const pdfBase64 of payloads) assert.throws(()=>parse({...fixture(),lessons:[{title:'Bad',pdfBase64}]}),AcademyContentError);
  assert.throws(()=>parse({...fixture(),lessons:[{title:'Empty'}]}),AcademyContentError);
});
test('aggregate PDF budget cannot be bypassed with many individually valid documents', () => {
  const bytes=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(1800000,65),Buffer.from('\n%%EOF')]);
  const row={title:'Synthetic',pdfBase64:bytes.toString('base64')};
  assert.throws(()=>parse({...fixture(),lessons:[row,row,row,row]}),AcademyContentError);
});
test('acknowledgement only accepts exact content digest and explicit consent, not skill or attendance', () => {
  const hash=parse(fixture()).lessons[0].contentHash;
  assert.equal(parseAcademyAcknowledgement({expectedContentHash:hash,acknowledged:true}),hash);
  for(const input of [{expectedContentHash:hash,acknowledged:false},{expectedContentHash:'bad',acknowledged:true},{expectedContentHash:hash,acknowledged:true,status:'COMPLETED'},{expectedContentHash:hash,acknowledged:true,progressPercent:100}]) assert.throws(()=>parseAcademyAcknowledgement(input),AcademyContentError);
});
test('private media and reviewed catalog policies bind exact immutable curriculum hashes',()=>{
 const mediaAssetId='be66b527-5042-40f6-8e79-b09c6bb2b565',mediaHash=academyHash('synthetic private media');
 const draft=parse({...fixture(),lessons:[{title:'Private clip',mediaAssetId,mediaHash}]});
 assert.equal(draft.lessons[0].mediaHash,mediaHash);
 assert.notEqual(draft.lessons[0].contentHash,academyLessonHash({...draft.lessons[0],mediaHash:academyHash('another clip')}));
 const bound={...draft,catalogCourseId:'b4a3ddc6-2adc-4a55-9a44-953bfbc65adf',catalogHash:academyHash('reviewed policy')};
 assert.notEqual(academyCurriculumHash(bound),draft.contentHash);
 assert.notEqual(academyCurriculumHash(bound),academyCurriculumHash({...bound,catalogHash:academyHash('changed policy')}));
 for(const lesson of [{title:'Incomplete',mediaAssetId},{title:'Incomplete',mediaHash},{title:'Malformed',mediaAssetId:'------------------------------------',mediaHash},{title:'Malformed',mediaAssetId,mediaHash:'bad'}])assert.throws(()=>parse({...fixture(),lessons:[lesson]}),AcademyContentError);
 // Adding nullable media columns must preserve hashes of already published text/PDF.
 const legacy={sequence:1,title:'Legacy lesson',text:'Existing text',pdfHash:null};
 assert.equal(academyLessonHash(legacy),academyLessonHash({...legacy,mediaAssetId:null,mediaHash:null}));
 assert.equal(academyCurriculumHash({...draft,catalogCourseId:null,catalogHash:null}),draft.contentHash);
});
