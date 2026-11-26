/* Deliberately selected, plaintext device copies. No credentials stored. */
'use strict';
self.ChangLocal=(()=>{
 const scope=new URL('../',typeof document==='undefined'?self.location.href:document.currentScript.src).pathname;
 // Worker lives one level above assets; pass identical explicit scope there.
 function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open('chang-local-3:'+ (self.CHANG_SCOPE||scope),1);r.onupgradeneeded=()=>{r.result.createObjectStore('notes',{keyPath:'key'});r.result.createObjectStore('inbox',{keyPath:'key'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 async function run(store,mode,fn){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(store,mode);let result;const r=fn(tx.objectStore(store));if(r)r.onsuccess=()=>{result=r.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Local storage not available.'));});}finally{db.close();}}
 return {get:(store,key)=>run(store,'readonly',s=>s.get(key)),all:store=>run(store,'readonly',s=>s.getAll()),put:(store,value)=>run(store,'readwrite',s=>s.put(value)),remove:(store,key)=>run(store,'readwrite',s=>s.delete(key)),clear:store=>run(store,'readwrite',s=>s.clear())};
})();
