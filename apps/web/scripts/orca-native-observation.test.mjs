import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativePresentationBarrier,createNativeStartupBarrier,nativeControlInterruption,processedDocumentLoad} from '../a11y/orca-native-observation.mjs';

// Genuine diagnostic excerpts, run 44487597490 / artifact 14512555777.
// This regression replays event ordering; it does not claim a new native run.
const fixture=readFileSync(new URL('../a11y/fixtures/orca-46.1-startup-5c62ee0.txt',import.meta.url),'utf8');
const document={title:'HYDROLAND | هيدرولاند',uri:'http://127.0.0.1:4173/'};
const loadStart=fixture.indexOf('vvvvv PROCESS OBJECT EVENT document:load-complete');
const sayAllStart=fixture.indexOf('08:38:59.920870 - WEB SAY ALL:');
const initialControl=fixture.slice(0,loadStart);
const completedLoad=fixture.slice(loadStart,sayAllStart);

test('recognizes the genuinely processed document with its exact native URI and title',()=>{
  const proof=processedDocumentLoad(fixture,document);
  assert.ok(proof);
  assert.match(proof.event,/08:38:59\.839641/);
  assert.match(proof.attributes,/http:\/\/127\.0\.0\.1:4173\//);
  assert.ok(proof.endOffset>loadStart);
});

test('a queued or incomplete native event is insufficient',()=>{
  const queued="EVENT MANAGER: Queueing document:load-complete for [document web: '"+document.title+"']";
  assert.equal(processedDocumentLoad(queued,document),null);
  assert.equal(processedDocumentLoad(completedLoad.replace('^^^^^ PROCESS OBJECT EVENT document:load-complete ^^^^^',''),document),null);
  assert.equal(processedDocumentLoad(completedLoad.replace('Processing document:load-complete: script for event is active','event was ignored'),document),null);
});

test('another title, URI or document cannot satisfy the page boundary',()=>{
  assert.equal(processedDocumentLoad(fixture,{...document,title:'about:blank'}),null);
  assert.equal(processedDocumentLoad(fixture,{...document,uri:'http://127.0.0.1:4173/other'}),null);
  assert.equal(processedDocumentLoad(fixture.replaceAll("'URI': 'http://127.0.0.1:4173/'","'URI': 'https://example.invalid/'"),document),null);
  assert.equal(processedDocumentLoad(fixture,{title:'',uri:document.uri}),null);
});

test('fresh failing run proves the old Control_L occurred before the native load boundary',()=>{
  assert.ok(nativeControlInterruption(initialControl));
  assert.equal(processedDocumentLoad(initialControl,document),null);
  const observe=createNativeStartupBarrier(document);
  assert.equal(observe(initialControl,0),null);
  assert.equal(observe(initialControl,15_000),null);
  assert.equal(observe(initialControl+completedLoad,15_001),null);
});

test('asynchronous Say All after completed loading resets the stable presentation queue',()=>{
  const observe=createNativeStartupBarrier(document);
  const beforeSayAll=fixture.slice(0,sayAllStart);
  assert.equal(observe(beforeSayAll,0),null);
  assert.equal(observe(beforeSayAll,599),null);
  assert.equal(observe(fixture,600),null);
  assert.equal(observe(fixture,1199),null);
  const ready=observe(fixture,1200);
  assert.ok(ready);
  assert.equal(ready.stableForMs,600);
  assert.ok(ready.lastPresentationOffset>ready.endOffset);
});

test('interruption requires a complete native Control_L event that interrupted presentation',()=>{
  assert.match(nativeControlInterruption(initialControl).interruption,/08:38:59\.155861/);
  assert.equal(nativeControlInterruption(initialControl.replace('DEFAULT: Interrupting presentation','DEFAULT: Presenting keyboard event')),null);
  assert.equal(nativeControlInterruption(initialControl.replaceAll('Control_L','Control_R')),null);
  assert.equal(nativeControlInterruption(initialControl.split('^^^^^ PROCESS ATSPI_KEY_PRESSED_EVENT')[0]),null);
  assert.equal(nativeControlInterruption('Control_L'),null);
});

test('partial native blocks cannot borrow completion from another event',()=>{
  const partial=completedLoad.split('^^^^^ PROCESS OBJECT EVENT')[0];
  const foreign=completedLoad.replaceAll(document.uri,'https://example.invalid/');
  assert.equal(processedDocumentLoad(partial+foreign,document),null);
  assert.ok(processedDocumentLoad(foreign+completedLoad,document));
});

// Genuine ordered excerpts from the failed organization transition:
// run 47434966290, artifact 15894633917. Replay is not native acceptance.
const portal=readFileSync(new URL('../a11y/fixtures/orca-46.1-portal-d5dd9418.txt',import.meta.url),'utf8');
const controlEnd=portal.indexOf('\n',portal.indexOf("^^^^^ PROCESS ATSPI_KEY_PRESSED_EVENT: 'Control_L'"))+1;
const interruptedPortal=portal.slice(0,controlEnd);
const nested=readFileSync(new URL('../a11y/fixtures/orca-46.1-nested-d5dd9418.txt',import.meta.url),'utf8');

test('portal presentation arriving after an authentic interruption resets native readiness',()=>{
  assert.ok(nativeControlInterruption(interruptedPortal));
  assert.match(portal.slice(controlEnd),/22:09:08\.333068 - SPEECH DISPATCHER: Speaking 'تم تحديث الجهات والمدفوعات/);
  const observe=createNativePresentationBarrier();
  assert.equal(observe(interruptedPortal,0),null);
  assert.equal(observe(interruptedPortal,599),null);
  assert.equal(observe(portal,600),null);
  assert.equal(observe(portal,1199),null);
  const ready=observe(portal,1200);
  assert.equal(ready.stableForMs,600);
  assert.ok(ready.lastPresentationOffset>controlEnd);
  assert.ok(ready.lastProcessedEventOffset>controlEnd);
});

test('completed native object events also restart the presentation settling boundary',()=>{
  const end=portal.lastIndexOf('^^^^^ PROCESS OBJECT EVENT');
  assert.ok(end>controlEnd);
  const observe=createNativePresentationBarrier();
  assert.equal(observe(portal.slice(0,end),0),null);
  assert.equal(observe(portal,600),null);
  assert.equal(observe(portal,1199),null);
  assert.equal(observe(portal,1200).stableForMs,600);
});

test('empty diagnostics or an unfinished native event cannot establish readiness',()=>{
  const observe=createNativePresentationBarrier();
  assert.equal(observe('',0),null);
  assert.equal(observe('DOM visible',15_000),null);
  const pending=interruptedPortal+fixture.slice(loadStart,loadStart+fixture.slice(loadStart).indexOf('^^^^^ PROCESS OBJECT EVENT'));
  assert.equal(observe(pending,15_001),null);
  assert.equal(observe(pending,30_001),null);
  assert.equal(observe(portal,30_002),null);
  assert.equal(observe(portal,30_602).stableForMs,600);
});

test('a completed nested Tab event cannot close the real outer text event',()=>{
  const innerEnd=nested.indexOf('\n',nested.indexOf("^^^^^ PROCESS ATSPI_KEY_PRESSED_EVENT: 'Tab'"))+1;
  const prefix=nested.slice(0,innerEnd);
  assert.match(prefix,/vvvvv PROCESS OBJECT EVENT object:text-changed:insert/);
  assert.doesNotMatch(prefix,/\^{5} PROCESS OBJECT EVENT object:text-changed:insert/);
  const observe=createNativePresentationBarrier();
  assert.equal(observe(prefix,0),null);
  assert.equal(observe(prefix,600),null);
  assert.equal(observe(prefix,15_000),null);
  assert.equal(observe(nested,15_001),null);
  assert.equal(observe(nested,15_601).stableForMs,600);
});

test('a native outer event requires its matching completion identity',()=>{
  const mismatched=nested.replace('^^^^^ PROCESS OBJECT EVENT object:text-changed:insert','^^^^^ PROCESS OBJECT EVENT object:state-changed:focused');
  const observe=createNativePresentationBarrier();
  assert.equal(observe(mismatched,0),null);
  assert.equal(observe(mismatched,15_000),null);
  assert.equal(observe(nested,15_001),null);
  assert.equal(observe(nested,15_601).stableForMs,600);
});

test('the actual native Doing SayAll marker restarts presentation settling',()=>{
  const marker=nested.split('\n').find(line=>line.includes('22:07:10.264633 - WEB: Doing SayAll'));
  assert.ok(marker);
  const observe=createNativePresentationBarrier();
  assert.equal(observe(interruptedPortal,0),null);
  const withSayAll=interruptedPortal+marker+'\n';
  assert.equal(observe(withSayAll,600),null);
  assert.equal(observe(withSayAll,1199),null);
  assert.equal(observe(withSayAll,1200).stableForMs,600);
});
