'use strict';
self.CHANG_SCOPE=new URL('./',self.location.href).pathname;
importScripts('assets/local-store.js');
const CACHE='chang-offline-4.7:'+self.CHANG_SCOPE;
const STATIC=['offline.html','assets/offline.css','assets/offline.js','assets/local-store.js','assets/offline-sync.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('chang-offline-')&&k.endsWith(':'+self.CHANG_SCOPE)&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url),base=new URL('./',self.location.href);if(url.origin!==base.origin)return;
 if(e.request.method==='POST'&&url.pathname===base.pathname+'share-target.php'){
 e.respondWith((async()=>{try{const form=await e.request.formData(),files=form.getAll('files').filter(f=>f instanceof Blob&&f.size);if(files.length>5||files.some(f=>f.size>10485760)||files.reduce((sum,f)=>sum+f.size,0)>20971520)throw Error('size');const title=String(form.get('title')||'').slice(0,250),text=String(form.get('text')||'').slice(0,300000),url=String(form.get('url')||'').slice(0,4000);const inbox=await ChangLocal.all('inbox');for(const entry of inbox)if(Date.now()-entry.created>86400000)await ChangLocal.remove('inbox',entry.key);if(inbox.filter(i=>Date.now()-i.created<86400000).length>=10)throw Error('full');const key=crypto.randomUUID();await ChangLocal.put('inbox',{key,created:Date.now(),title,text,url,files});return Response.redirect(new URL('index.php?incoming='+key,base).href,303);}catch{return Response.redirect(new URL('index.php?share_error=1',base).href,303);}})());return;}
 if(e.request.method!=='GET')return;
 const relative=url.pathname.slice(base.pathname.length);
 if(STATIC.includes(relative))e.respondWith(caches.open(CACHE).then(c=>c.match(new URL(relative,base).href)).then(r=>r||fetch(e.request)));
 else if(e.request.mode==='navigate'&&(relative===''||relative==='index.php'))e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match(new URL('offline.html',base).href))));
});
