import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';

const source=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
const origin='https://web.example';
const shellUrl=origin+'/index.html';
const response=(body,status=200,url='')=>{
  const result=new Response(body,{status});
  if(url)Object.defineProperty(result,'url',{value:url});
  return result;
};

function fixture({status=503,networkError=false,entries=[],denialEntries=[],cacheUnavailable=false,writeFails=false,foreignEntry=null}={}){
  const cache=new Map(entries);
  const denials=new Map(denialEntries);
  const state={status,networkError,cacheUnavailable,writeFails,denialWriteFailures:0,deleteFails:false,beforeWrite:null};
  let handlers;
  const observations={fetches:[],lookups:[],denialLookups:[],writes:[],denialWrites:[],opened:[],deleted:[],globalMatches:0,lifetimes:[]};
  const clone=value=>{
    if(!value)return value;
    const result=value.clone();
    if(value.url)Object.defineProperty(result,'url',{value:value.url});
    return result;
  };
  const key=value=>typeof value==='string'?value:value.url;
  function restart(){
    handlers={};
    const context=vm.createContext({URL,Response,self:{
    registration:{scope:origin+'/'},
    addEventListener:(name,handler)=>{handlers[name]=handler;},
  },fetch:async request=>{
    observations.fetches.push(request);
    if(state.networkError)throw new TypeError('Synthetic network loss');
    return response('network '+state.status,state.status);
  },caches:{
    // A cache from another feature is deliberately not the public UI fallback.
    match:async()=>{observations.globalMatches++;return clone(foreignEntry);},
    open:async name=>{
      observations.opened.push(name);
      if(state.cacheUnavailable)throw new Error('Synthetic storage failure');
      const isDenial=name==='hydroland-ui-denials-v1';
      const values=isDenial?denials:cache;
      return {
        match:async request=>{
          (isDenial?observations.denialLookups:observations.lookups).push(key(request));
          return clone(values.get(key(request)));
        },
        put:async(request,value)=>{
          await state.beforeWrite?.({name,url:key(request)});
          if(state.writeFails||(isDenial&&state.denialWriteFailures-->0))throw new Error('Synthetic cache quota failure');
          (isDenial?observations.denialWrites:observations.writes).push(key(request));
          values.set(key(request),clone(value));
        },
        delete:async request=>{
          if(state.deleteFails)throw new Error('Synthetic cache deletion failure');
          return values.delete(key(request));
        },
      };
    },
    delete:async name=>{
      observations.deleted.push(name);
      if(state.deleteFails)throw new Error('Synthetic cache deletion failure');
      (name==='hydroland-ui-denials-v1'?denials:cache).clear();
      return true;
    },
  }});
    vm.runInContext(source,context,{filename:'apps/web/public/sw.js'});
  }
  restart();
  async function request({url=origin+'/',mode='navigate',method='GET'}={}){
    let handled=false;let promise;
    handlers.fetch({request:{url,mode,method},respondWith:value=>{handled=true;promise=value;},
      waitUntil:value=>observations.lifetimes.push(value)});
    const result=handled?await promise:null;
    await Promise.all(observations.lifetimes);
    return {handled,response:result};
  }
  return {request,observations,cache,denials,state,restart};
}

for(const status of [502,503,504])test(`cached public navigation survives HTTP ${status}`,async()=>{
  const f=fixture({status,entries:[[origin+'/',response('cached public shell')]]});
  const {response:result}=await f.request();
  assert.equal(result.status,200);assert.equal(await result.text(),'cached public shell');
  assert.deepEqual(f.observations.writes,[]);
  assert.equal(f.observations.globalMatches,0);
});

test('a navigation without an exact cached URL can use the cached public entrypoint',async()=>{
  const f=fixture({entries:[[shellUrl,response('public entrypoint')]]});
  const {response:result}=await f.request({url:origin+'/portal/center?tab=calendar'});
  assert.equal(result.status,200);assert.equal(await result.text(),'public entrypoint');
  assert.deepEqual(f.observations.lookups,[origin+'/portal/center?tab=calendar',shellUrl]);
});

test('a cached public asset can recover without substituting the HTML entrypoint',async()=>{
  const url=origin+'/app.js';
  const f=fixture({entries:[[url,response('cached application code')],[shellUrl,response('public entrypoint')]]});
  const {response:result}=await f.request({url,mode:'cors'});
  assert.equal(await result.text(),'cached application code');
  assert.deepEqual(f.observations.lookups,[url]);
});

for(const status of [502,503,504])test(`an uncached asset preserves HTTP ${status} and never receives HTML`,async()=>{
  const f=fixture({status,entries:[[shellUrl,response('public entrypoint')]]});
  const {response:result}=await f.request({url:origin+'/missing.js',mode:'cors'});
  assert.equal(result.status,status);assert.equal(await result.text(),'network '+status);
  assert.deepEqual(f.observations.lookups,[origin+'/missing.js']);
});

for(const status of [401,403,404,500])test(`HTTP ${status} is never replaced by a cached success`,async()=>{
  const f=fixture({status,entries:[[origin+'/',response('cached public shell')],[shellUrl,response('public entrypoint')]]});
  const {response:result}=await f.request();
  assert.equal(result.status,status);assert.equal(await result.text(),'network '+status);
  assert.deepEqual(f.observations.lookups,[]);assert.deepEqual(f.observations.writes,[]);
  if(status!==500){
    assert.equal(f.denials.get(origin+'/').status,status);
    assert.equal(await f.denials.get(origin+'/').text(),'','Do not persist an error/private response body');
  }
});

for(const status of [401,403,404])for(const networkError of [false,true])for(const mode of ['navigate','same-origin']){
  test(`known HTTP ${status} blocks ${networkError?'network-loss':'503'} fallback after worker restart (${mode})`,async()=>{
    const url=origin+(mode==='navigate'?'/withdrawn-page':'/withdrawn.svg');
    const f=fixture({status:200,entries:[[shellUrl,response('public entrypoint')],[origin+'/allowed.css',response('allowed public style')]]});
    assert.equal((await f.request({url,mode})).response.status,200);
    f.state.status=status;
    assert.equal((await f.request({url,mode})).response.status,status);
    assert.equal(f.denials.get(url).status,status);
    assert.equal(await f.denials.get(url).clone().text(),'');
    f.state.status=503;f.state.networkError=networkError;
    assert.equal((await f.request({url,mode})).response.status,networkError?0:503);
    f.restart();
    assert.equal((await f.request({url,mode})).response.status,networkError?0:503);
    assert.equal(await (await f.request({url:origin+'/allowed.css',mode:'same-origin'})).response.text(),'allowed public style');

    f.state.status=200;f.state.networkError=false;
    assert.equal((await f.request({url,mode})).response.status,200);
    assert.equal(f.denials.has(url),false,'A persisted fresh success clears the denial');
    f.restart();
    f.state.status=503;f.state.networkError=networkError;
    assert.equal(await (await f.request({url,mode})).response.text(),'network 200');
  });
}

test('a known denied entrypoint cannot supply a different navigation fallback after restart',async()=>{
  const f=fixture({status:403,entries:[[shellUrl,response('previous shell')]]});
  assert.equal((await f.request({url:shellUrl})).response.status,403);
  f.restart();f.state.status=503;
  assert.equal((await f.request({url:origin+'/new-page'})).response.status,503);
});

test('failed denial persistence frees only the UI cache and preserves existing denial records',async()=>{
  const previous=origin+'/previously-withdrawn';
  const url=origin+'/withdrawn';
  const f=fixture({status:403,entries:[[url,response('old public page')],[shellUrl,response('old shell')]],
    denialEntries:[[previous,response('',404)]]});
  f.state.denialWriteFailures=1;
  assert.equal((await f.request({url})).response.status,403);
  assert.deepEqual(f.observations.deleted,['hydroland-ui-v2']);
  assert.equal(f.denials.get(previous).status,404);
  assert.equal(f.denials.get(url).status,403);
  f.restart();f.state.status=503;
  assert.equal((await f.request({url})).response.status,503);
  assert.equal((await f.request({url:previous})).response.status,503);
});

test('storage write and deletion failure cannot restore a known denial in the running worker',async()=>{
  const url=origin+'/withdrawn';
  const f=fixture({status:403,entries:[[url,response('old page')],[shellUrl,response('old shell')]]});
  f.state.writeFails=true;f.state.deleteFails=true;
  assert.equal((await f.request({url})).response.status,403);
  f.state.status=503;
  assert.equal((await f.request({url})).response.status,503);
  f.state.networkError=true;
  assert.equal((await f.request({url})).response.status,0);
  f.state.writeFails=false;f.state.deleteFails=false;f.state.networkError=false;f.state.status=200;
  assert.equal((await f.request({url})).response.status,200);
  f.state.status=503;
  assert.equal((await f.request({url})).response.status,200);
});

test('an earlier slow cache write cannot overwrite a later known denial',async()=>{
  let enter,release;
  const entered=new Promise(resolve=>{enter=resolve;});
  const hold=new Promise(resolve=>{release=resolve;});
  const url=origin+'/withdrawn';
  const f=fixture({status:200,entries:[[shellUrl,response('old shell')]]});
  f.state.beforeWrite=async({name})=>{if(name==='hydroland-ui-v2'){enter();await hold;}};
  const healthy=f.request({url});
  await entered;
  f.state.status=403;
  const denied=f.request({url});
  release();
  assert.equal((await healthy).response.status,200);
  assert.equal((await denied).response.status,403);
  f.restart();f.state.status=503;
  assert.equal((await f.request({url})).response.status,503);
});

test('an uncached navigation preserves a transient HTTP failure',async()=>{
  const f=fixture();
  const {response:result}=await f.request();
  assert.equal(result.status,503);assert.equal(await result.text(),'network 503');
});

test('cached error responses and foreign-origin responses are not valid public fallbacks',async()=>{
  const f=fixture({entries:[[origin+'/',response('foreign data',200,'https://other.example/private')],[shellUrl,response('cached failure',503)]]});
  const {response:result}=await f.request();
  assert.equal(result.status,503);assert.equal(await result.text(),'network 503');
});

test('another feature cache cannot supply a fallback',async()=>{
  const f=fixture({foreignEntry:response('data from a separate cache')});
  const {response:result}=await f.request();
  assert.equal(result.status,503);assert.equal(f.observations.globalMatches,0);
});

test('network loss still recovers the cached public shell',async()=>{
  const f=fixture({networkError:true,entries:[[shellUrl,response('public entrypoint')]]});
  const {response:result}=await f.request();
  assert.equal(result.status,200);assert.equal(await result.text(),'public entrypoint');
});

test('network loss without a valid cache remains a network error',async()=>{
  const f=fixture({networkError:true});
  const {response:result}=await f.request();
  assert.equal(result.type,'error');assert.equal(result.status,0);
});

test('unavailable cache storage preserves the original HTTP failure',async()=>{
  const f=fixture({cacheUnavailable:true});
  const {response:result}=await f.request();
  assert.equal(result.status,503);assert.equal(await result.text(),'network 503');
});

test('a healthy network response replaces old cached content and extends event lifetime',async()=>{
  const f=fixture({status:200,entries:[[origin+'/',response('old public shell')]]});
  const {response:result}=await f.request();
  assert.equal(await result.text(),'network 200');
  assert.equal(await f.cache.get(origin+'/').text(),'network 200');
  assert.deepEqual(f.observations.writes,[origin+'/']);assert.equal(f.observations.lifetimes.length,1);
});

test('cache write failure does not change a healthy network response',async()=>{
  const f=fixture({status:200,writeFails:true});
  const {response:result}=await f.request();
  assert.equal(result.status,200);assert.equal(await result.text(),'network 200');
  assert.equal(f.observations.lifetimes.length,1);
});

for(const request of [
  {url:origin+'/api/v1/health/ready'},
  {url:'https://api.example/api/v1/private'},
  {url:origin+'/',method:'POST'},
])test(`excluded request is untouched: ${request.method||'GET'} ${request.url}`,async()=>{
  const f=fixture({entries:[[shellUrl,response('public entrypoint')]]});
  const result=await f.request(request);
  assert.equal(result.handled,false);assert.equal(result.response,null);
  assert.deepEqual(f.observations.fetches,[]);assert.deepEqual(f.observations.opened,[]);
});
