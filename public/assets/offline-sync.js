'use strict';
// Outbox payload stays immutable until an acknowledgement, even after a lost response.
self.ChangSync={async send(record,call,persist){
 if(record.conflict)return record;
 if(!record.outbox){if(!record.dirty)return record;record.outbox={...structuredClone(record.draft),id:record.note.id,version:record.note.version,request_id:crypto.randomUUID()};await persist(record);}
 const sent=structuredClone(record.outbox);
 try{const r=await call('sync_note',sent);record.note={...record.note,...sent,version:r.version};record.outbox=null;record.dirty=JSON.stringify(record.draft)!==JSON.stringify(ChangSync.fields(sent));record.error='';await persist(record);return record;}
 catch(e){if(e.data?.conflict){record.conflict=e.data.server;record.error=e.message;await persist(record);}throw e;}
 },fields:n=>({title:n.title,content:n.content,tags:n.tags,due_at:n.due_at||'',checklist:structuredClone(n.checklist||[])})};
