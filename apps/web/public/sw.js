const CACHE='hydroland-ui-v2';
const DENIAL_CACHE='hydroland-ui-denials-v1';
const scope=new URL(self.registration.scope);
const asset=path=>new URL(path,scope).toString();
const ASSETS=['./','./index.html','./styles.css','./app.js','./manifest.webmanifest'].map(asset);
const TRANSIENT_STATUSES=new Set([502,503,504]);
const DENIAL_STATUSES=new Set([401,403,404]);
const deniedUrls=new Set();
const unpersistedDenials=new Set();
const cacheWrites=new Map();

function rememberPublicResponse(request,response){
  const key=request.url;
  const denied=DENIAL_STATUSES.has(response.status);
  if(denied)deniedUrls.add(key);
  // Retain only the public denial status, never an error or private body.
  const copy=denied?new Response(null,{status:response.status}):response.clone();
  const pending=cacheWrites.get(key)||Promise.resolve();
  const write=pending.then(async()=>{
    if(denied){
      try{
        const cache=await caches.open(DENIAL_CACHE);
        await cache.put(request,copy);
        unpersistedDenials.delete(key);
      }catch{
        // Free space without erasing other durable denial records. If storage
        // still fails, retain the in-memory block and disable cached recovery.
        unpersistedDenials.add(key);
        try{
          await caches.delete(CACHE);
          const cache=await caches.open(DENIAL_CACHE);
          await cache.put(request,new Response(null,{status:response.status}));
          unpersistedDenials.delete(key);
        }catch{}
      }
      return;
    }
    try{
      const cache=await caches.open(CACHE);
      await cache.put(request,copy);
      const denials=await caches.open(DENIAL_CACHE);
      await denials.delete(request);
      unpersistedDenials.delete(key);
      if(cacheWrites.get(key)===write)deniedUrls.delete(key);
    }catch{}
  }).finally(()=>{
    if(cacheWrites.get(key)===write)cacheWrites.delete(key);
  });
  cacheWrites.set(key,write);
  return write;
}

const usableCachedResponse=response=>{
  if(!response?.ok)return false;
  return !response.url||new URL(response.url).origin===scope.origin;
};

async function cachedPublicResponse(request){
  try{
    await cacheWrites.get(request.url);
    if(deniedUrls.has(request.url)||unpersistedDenials.size)return null;
    const denials=await caches.open(DENIAL_CACHE);
    if(await denials.match(request))return null;
    // Only use this worker's public UI cache, never another feature's cache.
    const cache=await caches.open(CACHE);
    const match=await cache.match(request);
    if(deniedUrls.has(request.url)||unpersistedDenials.size)return null;
    if(usableCachedResponse(match))return match;
    if(request.mode==='navigate'){
      const shellUrl=asset('./index.html');
      await cacheWrites.get(shellUrl);
      if(deniedUrls.has(shellUrl)||await denials.match(shellUrl))return null;
      const shell=await cache.match(shellUrl);
      if(deniedUrls.has(request.url)||deniedUrls.has(shellUrl)||unpersistedDenials.size)return null;
      if(usableCachedResponse(shell))return shell;
    }
  }catch{
    // Cache storage can be unavailable. Preserve the real network outcome.
  }
  return null;
}

self.addEventListener('install',event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});

self.addEventListener('activate',event=>{
  event.waitUntil(Promise.all([
    caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE&&key!==DENIAL_CACHE).map(key=>caches.delete(key)))),
    self.clients.claim(),
  ]));
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==scope.origin||url.pathname.includes('/api/'))return;
  event.respondWith(
    fetch(request).then(async response=>{
      if(response.ok){
        event.waitUntil(rememberPublicResponse(request,response));
      }else if(DENIAL_STATUSES.has(response.status)){
        const remembered=rememberPublicResponse(request,response);
        event.waitUntil(remembered);
        await remembered;
      }else if(TRANSIENT_STATUSES.has(response.status)){
        // HTTP failures do not reject fetch. Recover an already cached public
        // page or asset without hiding denial, missing content or uncached errors.
        return await cachedPublicResponse(request)||response;
      }
      return response;
    }).catch(async()=>{
      return await cachedPublicResponse(request)||Response.error();
    })
  );
});
