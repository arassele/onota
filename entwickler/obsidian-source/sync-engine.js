'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const fields=n=>({title:n.title,content:n.content,tags:(n.tags||'').split(',').map(t=>t.trim()).filter(Boolean).join(','),due_at:n.due_at||'',checklist:n.checklist||[],deleted:!!n.deleted});
const equal=(a,b)=>JSON.stringify(fields(a))===JSON.stringify(fields(b));
class SyncEngine {
 constructor(io,state){this.io=io;this.state=state;state.records??={};state.pending??={};}
 async save(){await this.io.save(this.state);}
 async conflict(id,local,remote,reason){const r=this.state.records[id]??={path:local?.path||null};r.conflict={reason,server:clone(remote),time:new Date().toISOString()};await this.save();await this.io.conflict(id,local,remote,reason);}
 async deliver(id,remote,local){const r=this.state.records[id]??={};
  // Persist acknowledgement BEFORE touching the vault. A failed local write can be recovered.
  r.delivery={remote:clone(remote),expected:local?local.raw:null,path:local?.path||r.path||null};await this.save();await this.finishDelivery(id);
 }
 async finishDelivery(id){const r=this.state.records[id],d=r.delivery;if(!d)return;const path=await this.io.write(d.path,d.expected,d.remote);if(!path){const local=d.path?await this.io.read(d.path):null;await this.conflict(id,local,d.remote,'Datei während der Übertragung geändert.');delete r.delivery;await this.save();return;}
  r.path=path;r.base=fields(d.remote);r.version=d.remote.version;delete r.delivery;delete r.outbox;delete r.conflict;await this.save();
 }
 async send(id,local,payload){const r=this.state.records[id];if(!r.outbox){r.outbox={...clone(payload),id:Number(id),version:r.version,request_id:this.io.uuid()};await this.save();}
  const sent=clone(r.outbox);try{const response=await this.io.push(sent);const current=await this.io.find(Number(id));
   // Newer edits made during the HTTP request remain local; only advance the baseline.
   if(current&&!equal(current.note,sent)){r.base=fields(response.note);r.version=response.note.version;delete r.outbox;await this.save();return;}
   delete r.outbox;await this.deliver(id,response.note,current||local);
  }catch(e){if(e.conflict){delete r.outbox;await this.conflict(id,await this.io.find(Number(id)),e.server,'Chang und Obsidian wurden gleichzeitig geändert.');}else throw e;}
 }
 async run(){
  const identity=await this.io.identity(),binding=[identity.server,identity.user_id,identity.book_id].join(':');
  if(identity.protocol!==1)throw Error('Nicht unterstützte Chang-Schnittstelle.');
  if(this.state.binding&&this.state.binding!==binding)throw Error('Server, Konto oder Notizbuch passt nicht zu diesem Sync-Stand. Für eine andere Verbindung einen neuen Vault verwenden.');
  this.state.binding=binding;this.io.binding=binding;await this.save();
  let files=await this.io.scan();const seen=new Set();for(const f of files){if(f.server&&f.server!==binding)throw Error('Fremde Chang-Zuordnung in '+f.path+'. Datei aus dem Sync-Ordner verschieben.');if(f.id){if(seen.has(f.id))throw Error('Doppelte chang_id '+f.id+'. Kopie aus dem Sync-Ordner verschieben.');seen.add(f.id);}}
  // Recover in-flight creates before discovering new documents.
  for(const [key,p]of Object.entries(this.state.pending)){const response=await this.io.push(p.request);const remote=response.note;this.state.records[remote.id]??={path:p.path,base:fields(remote),version:remote.version};const current=await this.io.read(p.path);
   if(current&&current.id===remote.id){delete this.state.pending[key];await this.save();continue;}
   if(current&&current.raw!==p.raw){const patched=await this.io.adopt(p.path,current.raw,remote.id);if(!patched)throw Error('Datei verändert; später erneut synchronisieren.');this.state.records[remote.id].path=p.path;delete this.state.pending[key];await this.save();continue;}
   await this.deliver(remote.id,remote,current);delete this.state.pending[key];await this.save();
  }
  for(const id of Object.keys(this.state.records)){if(this.state.records[id].delivery)await this.finishDelivery(id);}
  files=await this.io.scan();const locals=new Map(files.filter(f=>f.id).map(f=>[f.id,f]));const manifest=await this.io.list();const remoteIds=new Set(manifest.map(n=>n.id));
  for(const m of manifest){const id=m.id;let local=locals.get(id),r=this.state.records[id];if(r?.conflict){if(!r.conflict.server){r.conflict.server=await this.io.get(id);await this.save();}continue;}
   if(!r){const remote=await this.io.get(id);if(local&&!equal(local.note,remote)){await this.conflict(id,local,remote,'Kein gemeinsamer Ausgangsstand vorhanden.');continue;}await this.deliver(id,remote,local);continue;}
   if(r.outbox){await this.send(id,local,r.outbox);continue;}
   if(!local){const remote=await this.io.get(id);await this.deliver(id,remote,null);continue;}
   r.path=local.path;const changed=!equal(local.note,r.base),remoteChanged=m.version!==r.version;
   if(changed&&remoteChanged){const remote=await this.io.get(id);if(equal(local.note,remote))await this.deliver(id,remote,local);else await this.conflict(id,local,remote,'Chang und Obsidian wurden gleichzeitig geändert.');}
   else if(changed)await this.send(id,local,local.note);
   else if(remoteChanged)await this.deliver(id,await this.io.get(id),local);
  }
  // A missing remote ID may have been moved out of the notebook: never recreate it silently.
  for(const [id,r]of Object.entries(this.state.records))if(!remoteIds.has(Number(id))&&!r.conflict){r.conflict={reason:'Notiz nicht mehr im verbundenen Notizbuch. Lokale Datei bleibt erhalten.',server:null};await this.save();}
  files=await this.io.scan();for(const local of files){if(local.id)continue;if(Object.values(this.state.records).some(r=>r.path===local.path))continue;if(Object.values(this.state.pending).some(p=>p.path===local.path))continue;const key=this.io.uuid();this.state.pending[key]={path:local.path,raw:local.raw,request:{...fields(local.note),id:0,version:0,request_id:key}};await this.save();const response=await this.io.push(this.state.pending[key].request);const now=await this.io.read(local.path);const remote=response.note;this.state.records[remote.id]={path:local.path,base:fields(remote),version:remote.version};await this.save();if(now&&now.raw!==local.raw){if(!await this.io.adopt(local.path,now.raw,remote.id))throw Error('Datei verändert; später erneut synchronisieren.');}else await this.deliver(remote.id,remote,now);delete this.state.pending[key];await this.save();}
  return {notes:manifest.length,conflicts:Object.values(this.state.records).filter(r=>r.conflict).length};
 }
 async resolve(id,choice){const r=this.state.records[id];if(!r?.conflict)throw Error('Kein offener Konflikt.');const remote=await this.io.get(Number(id)),local=await this.io.find(Number(id));if(choice==='server'){await this.io.conflict(id,local,remote,'Lokale Fassung vor Übernahme der Serverfassung gesichert.');await this.deliver(id,remote,local);}
  else if(choice==='local'){if(!local)throw Error('Lokale Datei fehlt.');await this.io.conflict(id,local,remote,'Serverfassung vor Übernahme der lokalen Fassung gesichert.');r.version=remote.version;r.base=fields(remote);delete r.conflict;await this.save();await this.send(id,local,local.note);}
 }
}
module.exports={SyncEngine,fields,equal};
