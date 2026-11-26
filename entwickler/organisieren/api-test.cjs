const {request}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const B='http://127.0.0.1:8790';const api=await request.newContext({baseURL:B});
let me=await (await api.get('/api.php?action=me')).json();
await api.post('/api.php?action=login',{headers:{'X-CSRF-Token':me.csrf},data:{email:'a@example.test',password:'Testpasswort-123!'}});
me=await (await api.get('/api.php?action=me')).json();const H={'X-CSRF-Token':me.csrf};
const post=async(a,d)=>{const r=await api.post('/api.php?action='+a,{headers:H,data:d||{}});return {s:r.status(),j:await r.json().catch(()=>({}))}};
const get=async q=>({s:(await api.get('/api.php?'+q)).status(),j:await (await api.get('/api.php?'+q)).json().catch(()=>({}))});
// Notizbuch anlegen mit Farbe, ändern, löschen
let r=await post('notebook',{name:'Farbtest',color:'teal'});ok(r.s===200&&r.j.id,'Notizbuch mit Farbe anlegen');const bid=r.j.id;
let nb=(await get('action=notebooks')).j.notebooks.find(b=>b.id==bid);ok(nb&&nb.color==='teal'&&nb.note_count===0,'Farbe und Anzahl in der Liste');
r=await post('notebook_update',{id:bid,name:'Farbtest 2',color:'peach'});nb=(await get('action=notebooks')).j.notebooks.find(b=>b.id==bid);ok(nb.name==='Farbtest 2'&&nb.color==='peach','Umbenennen und Farbe ändern');
r=await post('notebook_update',{id:bid,color:'neon'});ok(r.s===400,'Ungültige Farbe wird abgelehnt');
// Notiz mit Erinnerung in dem Notizbuch
r=await post('create',{title:'Mit Erinnerung',notebook_id:bid});const nid=r.j.id;let n=(await get('action=get&id='+nid)).j.note;
const due=new Date(Date.now()+3600e3).toISOString();
r=await post('save',{id:nid,version:n.version,title:'Mit Erinnerung',content:'- [ ] a\n- [x] b',tags:'',notebook_id:bid,due_at:due,checklist:[]});ok(r.s===200,'Notiz mit Erinnerung speichern');
n=(await get('action=get&id='+nid)).j.note;ok(n.due_at===due&&Number(n.due_done)===0,'Erinnerung offen');
r=await post('reminder_done',{id:nid,done:true});ok(r.s===200,'Erinnerung erledigt setzen');
n=(await get('action=get&id='+nid)).j.note;ok(Number(n.due_done)===1,'Erledigt gespeichert');
// Speichern ohne due_done behält erledigt, neue Fälligkeit setzt zurück
r=await post('save',{id:nid,version:n.version,title:'Mit Erinnerung',content:'- [ ] a\n- [x] b',tags:'',notebook_id:bid,due_at:due,checklist:[]});n=(await get('action=get&id='+nid)).j.note;
ok(Number(n.due_done)===1,'Speichern mit gleicher Fälligkeit behält „erledigt“');
const due2=new Date(Date.now()+7200e3).toISOString();r=await post('save',{id:nid,version:n.version,title:'Mit Erinnerung',content:'x',tags:'',notebook_id:bid,due_at:due2,checklist:[]});n=(await get('action=get&id='+nid)).j.note;
ok(Number(n.due_done)===0,'Neue Fälligkeit setzt „erledigt“ zurück');
await post('save',{id:nid,version:n.version,title:'Mit Erinnerung',content:'- [ ] a\n- [x] b',tags:'',notebook_id:bid,due_at:due2,checklist:[]});
// Erinnerungsliste
r=await get('action=reminders');ok(r.j.reminders.some(x=>x.id==nid),'Erinnerungsliste enthält die Notiz');
const day0=new Date();day0.setUTCHours(0,0,0,0);
r=await get('action=reminders&from='+encodeURIComponent(new Date(Date.now()+1000).toISOString())+'&to='+encodeURIComponent(new Date(Date.now()+86400e3).toISOString()));ok(r.j.reminders.some(x=>x.id==nid),'Zeitraum-Filter');
r=await get('action=reminders&from='+encodeURIComponent(new Date(Date.now()+10*86400e3).toISOString()));ok(!r.j.reminders.some(x=>x.id==nid),'Außerhalb des Zeitraums nicht enthalten');
// Liste mit Feldern, Filtern und Sortierung
r=await get('action=list&book='+bid);const row=r.j.notes[0];ok(row&&row.due_at===due2&&'due_done' in row,'Liste liefert due_at/due_done');
r=await get('action=list&reminder=open');ok(r.s===200&&r.j.notes.some(x=>x.id==nid),'Filter: Erinnerung offen');
r=await get('action=list&reminder=done');ok(!r.j.notes.some(x=>x.id==nid),'Filter: Erinnerung erledigt');
r=await get('action=list&reminder=none');ok(!r.j.notes.some(x=>x.id==nid),'Filter: ohne Erinnerung');
r=await get('action=list&todo=open&book='+bid);ok(r.j.notes.some(x=>x.id==nid),'Filter: offene Aufgaben');
for(const s of ['updated','recent','created','title','due']){r=await get('action=list&sort='+s);ok(r.s===200&&r.j.notes.length>0,'Sortierung '+s);}
r=await get('action=list&sort=evil');ok(r.s===400,'Ungültige Sortierung wird abgelehnt');
r=await get('action=list&reminder=today');ok(r.s===400,'today ohne Zeitraum wird abgelehnt');
// Dashboard
r=await get('action=dashboard');const d=r.j;ok(d.counts&&d.counts.notes>0&&Array.isArray(d.notebooks)&&d.recent.length>0,'Dashboard liefert Zahlen, Notizbücher, Zuletzt');
ok(d.counts.reminders>=1&&d.counts.open_todos>=1&&d.todos.some(x=>x.id==nid&&x.open===1&&x.done===1),'Dashboard: Erinnerungen und offene Aufgaben');
ok(d.due.some(x=>x.id==nid),'Dashboard: nächste Fälligkeiten');
// Löschen: mit Notizen braucht Ziel
r=await post('notebook_delete',{id:bid});ok(r.s===400,'Löschen mit Notizen verlangt ein Zielnotizbuch');
const other=(await get('action=notebooks')).j.notebooks.find(b=>b.id!=bid&&b.role==='owner').id;
r=await post('notebook_delete',{id:bid,target:bid});ok(r.s===400,'Ziel darf nicht das gleiche Notizbuch sein');
r=await post('notebook_delete',{id:bid,target:other});ok(r.s===200&&r.j.moved>=1,'Notizbuch löschen, Notizen verschoben ('+r.j.moved+')');
n=(await get('action=get&id='+nid)).j.note;ok(Number(n.notebook_id)===Number(other),'Notiz liegt jetzt im Zielnotizbuch');
ok(!(await get('action=notebooks')).j.notebooks.some(b=>b.id==bid),'Notizbuch ist weg');
// leeres Notizbuch direkt löschen
r=await post('notebook',{name:'Leer'});const e=r.j.id;r=await post('notebook_delete',{id:e});ok(r.s===200,'Leeres Notizbuch ohne Ziel löschen');
// Aufräumen
await post('save',{id:nid,version:n.version,title:'Mit Erinnerung',content:'x',tags:'',notebook_id:other,deleted:true,due_at:'',checklist:[]});
await api.dispose();})().catch(e=>{console.error(e);process.exit(1)});
