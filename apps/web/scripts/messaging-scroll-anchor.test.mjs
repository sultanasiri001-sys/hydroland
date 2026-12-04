import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { test } from 'node:test';

const source=await readFile(new URL('../src/hydroland-messages.js',import.meta.url),'utf8');
const start=source.indexOf('  const readMessageAnchor='),end=source.indexOf('  const renderConversation=',start);
assert(start>0&&end>start);
const {readMessageAnchor,restoreMessageAnchor}=vm.runInNewContext(source.slice(start,end)+';({readMessageAnchor,restoreMessageAnchor});');
const fixture=()=>{
  const stream={scrollTop:90,scrollHeight:500,getBoundingClientRect:()=>({top:40,bottom:240}),querySelectorAll:()=>stream.messages};
  stream.messages=[['older',10],['visible',70],['next',140]].map(([id,offset])=>({dataset:{messageId:id},offset,getBoundingClientRect(){const top=40+this.offset-stream.scrollTop;return{top,bottom:top+50}}}));
  return stream;
};
test('captures the first partially visible message by stable identity',()=>{
  const anchor=readMessageAnchor(fixture());assert.equal(anchor.id,'visible');assert.equal(anchor.top,20);
});
for(const currentTop of [0,350])test(`restores the viewport anchor after prepend with current scrollTop ${currentTop}`,()=>{
  const stream=fixture(),anchor=readMessageAnchor(stream),oldTop=stream.scrollTop,oldHeight=stream.scrollHeight;
  stream.messages.forEach(message=>message.offset+=300);stream.scrollHeight+=300;stream.scrollTop=currentTop;
  restoreMessageAnchor(stream,anchor,oldTop,oldHeight);
  assert.equal(stream.scrollTop,390);assert.equal(stream.messages[1].getBoundingClientRect().top,anchor.top);
});
test('history-button removal and unequal new rows preserve the visible message, not a guessed page size',()=>{
  const stream=fixture(),anchor=readMessageAnchor(stream),oldTop=stream.scrollTop,oldHeight=stream.scrollHeight;
  stream.messages.forEach(message=>message.offset+=32);stream.scrollHeight+=79;stream.scrollTop=0;
  restoreMessageAnchor(stream,anchor,oldTop,oldHeight);
  assert.equal(stream.scrollTop,122);assert.equal(stream.messages[1].getBoundingClientRect().top,anchor.top);
});
test('missing anchor falls back to the previous stream offset and height delta',()=>{
  const stream=fixture();stream.scrollHeight=700;restoreMessageAnchor(stream,{id:'removed',top:20},90,500);assert.equal(stream.scrollTop,290);
  stream.messages=[];assert.equal(readMessageAnchor(stream),null);
});
test('the dialog layout declares bounded rows and one explicit thread scroll container',async()=>{
  const css=await readFile(new URL('../src/hydroland-messages.css',import.meta.url),'utf8');
  assert.match(css,/\.hl-messages-dialog\{[^}]*overflow:hidden/);
  assert.match(css,/\.hl-messages-shell\{[^}]*grid-template-rows:minmax\(0,1fr\)/);
  assert.match(css,/\.hl-message-pane\{[^}]*grid-template-rows:auto minmax\(0,1fr\) auto;[^}]*min-height:0;[^}]*overflow:hidden/);
  assert.match(css,/\.hl-message-stream\{[^}]*min-height:0;overflow:auto;overflow-anchor:none/);
  assert.match(css,/@media\(max-width:760px\)[\s\S]*grid-template-rows:auto minmax\(0,1fr\)/);
  assert.doesNotMatch(css,/min-height:50vh/);
});

test('list cache invalidation uses the last authorized response in the active session',async()=>{
  const start=source.indexOf('  async function requestConversationList()');
  const end=source.indexOf('  const load=',start);
  assert(start>0&&end>start);
  for(const [newStatus,newFirst,switchSession,clear] of [
    [503,true,false,true],[503,false,false,true],[200,true,false,false],
    [200,false,false,true],[503,true,true,false]
  ]){
    const state={session:1,listRevision:0,lastAuthorizedListRevision:0,conversations:['selected']};
    const replies=[];
    let cleared=0;
    const list=vm.runInNewContext(source.slice(start,end)+';requestConversationList',{
      state,auth:()=>({isAuthenticated:()=>true}),resetConversation:()=>{cleared++},
      rememberWithdrawals:()=>{},redactKnownWithdrawals:()=>{},
      updateMessageIndicators:()=>{},request:()=>new Promise((resolve,reject)=>replies.push(status=>{
        if(status===200)resolve([]);
        else reject(Object.assign(new Error('request failed'),{status}));
      }))
    });
    const older=list().catch(()=>{}),newer=list().catch(()=>{});
    if(switchSession)state.session++;
    if(newFirst){replies[1](newStatus);await newer;replies[0](403);await older}
    else{replies[0](403);await older;replies[1](newStatus);await newer}
    assert.equal(cleared,Number(clear));
    assert.equal(state.conversations.length,clear?0:1);
  }
});

function historyReader(requestThread){
  const policyStart=source.indexOf('  const withdrawnMessages='),policyEnd=source.indexOf('  const request=',policyStart);
  const readerStart=source.indexOf('  async function revalidateLoadedHistory('),readerEnd=source.indexOf('  async function loadOlder()',readerStart);
  assert(policyStart>0&&policyEnd>policyStart&&readerStart>0&&readerEnd>readerStart);
  return vm.runInNewContext(source.slice(policyStart,policyEnd)+source.slice(readerStart,readerEnd)+';({revalidateLoadedHistory,rememberWithdrawals,redactMessage})',{requestThread});
}
test('loaded-history revalidation includes the newest anchor and stays bounded despite a newer-message burst',async()=>{
  const all=Array.from({length:1001},(_,i)=>({id:'m'+(i+1),body:'message '+(i+1)}));
  const cached=all.slice(1,401),calls=[];
  const {revalidateLoadedHistory}=historyReader(async path=>{
    calls.push(path);const query=new URL(path,'https://example.invalid').searchParams;
    const through=query.get('through'),cursor=through||query.get('before');
    const end=all.findIndex(row=>row.id===cursor)+(through?1:0),start=Math.max(0,end-200);
    return {messages:all.slice(start,end),hasMore:start>0,olderCursor:start>0?all[start].id:null};
  });
  const result=await revalidateLoadedHistory({id:'thread'},cached,()=>true,1);
  assert.equal(result.messages.map(row=>row.id).join(','),cached.map(row=>row.id).join(','));
  assert.equal(result.olderCursor,'m2');assert.equal(result.hasMore,true);assert.equal(calls.length,2);
  assert.match(calls[0],/through=m401$/);assert.match(calls[1],/before=m202$/);
});
for(const failure of ['missing-anchor','non-progress','missing-oldest'])test('unverifiable history is discarded instead of retaining cached content: '+failure,async()=>{
  const cached=[{id:'first',body:'old private body'},{id:'last'}];let calls=0;
  const {revalidateLoadedHistory}=historyReader(async()=>{
    calls++;
    if(failure==='missing-anchor')throw Object.assign(new Error('Invalid cursor'),{status:400});
    return {messages:[{id:'last'}],hasMore:failure==='non-progress',olderCursor:'last'};
  });
  await assert.rejects(()=>revalidateLoadedHistory({id:'thread'},cached,()=>true,1),/HISTORY_CHANGED/);
  assert.ok(calls<=2);
});
test('revalidation checks its current authority after each response and preserves transient error classification',async()=>{
  const cached=[{id:'first'},{id:'last'}];let current=true;
  const reader=historyReader(async()=>{current=false;return{messages:cached,hasMore:false,olderCursor:null}});
  await assert.rejects(()=>reader.revalidateLoadedHistory({id:'thread'},cached,()=>current,1),/HISTORY_SUPERSEDED/);
  const transient=historyReader(async()=>{throw Object.assign(new Error('temporary'),{status:503})});
  await assert.rejects(()=>transient.revalidateLoadedHistory({id:'thread'},cached,()=>true,1),error=>error.status===503);
});
test('observed withdrawal redacts text and audio even when a stale payload arrives afterward',()=>{
  const {rememberWithdrawals,redactMessage}=historyReader(async()=>{});
  rememberWithdrawals([{id:'withdrawn',withdrawnAt:'2026-12-04T00:00:00Z'}]);
  const result=redactMessage({id:'withdrawn',kind:'VOICE',body:'old body',mediaUrl:'blob:old-private-audio',privateAudio:true,durationSec:1});
  assert.equal(result.body,null);assert.equal(result.mediaUrl,null);assert.equal(result.privateAudio,false);assert.equal(result.durationSec,null);
  assert.equal(result.kind,'TEXT');assert.equal(result.withdrawnAt,'2026-12-04T00:00:00Z');
});
