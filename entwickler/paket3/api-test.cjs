const {request}=require('playwright');const fs=require('fs');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const B='http://127.0.0.1:8790';const api=await request.newContext({baseURL:B});
let me=await (await api.get('/api.php?action=me')).json();
await api.post('/api.php?action=login',{headers:{'X-CSRF-Token':me.csrf},data:{email:'a@example.test',password:'Testpasswort-123!'}});
me=await (await api.get('/api.php?action=me')).json();const H={'X-CSRF-Token':me.csrf};
const post=async(a,d)=>{const r=await api.post('/api.php?action='+a,{headers:H,data:d||{}});return {s:r.status(),j:await r.json().catch(()=>({}))}};
await post('save_mail_senders',{addresses:''});
// Notiz
let r=await post('create',{title:'P3 API'});const nid=r.j.id;
// Bild hochladen
const png=fs.readFileSync((process.env.ONOTA_ROOT||__dirname)+'/public/assets/icon192.png');
let up=await api.post('/api.php?action=upload',{headers:H,multipart:{note_id:String(nid),file:{name:'bild.png',mimeType:'image/png',buffer:png}}});const uj=await up.json();
ok(up.status()===200&&uj.id>0&&uj.mime==='image/png','Upload liefert id und mime ('+uj.id+')');
let dl=await api.get('/api.php?action=download&id='+uj.id+'&inline=1');
ok(dl.status()===200&&dl.headers()['content-type']==='image/png'&&/inline/.test(dl.headers()['content-disposition'])&&/default-src 'none'/.test(dl.headers()['content-security-policy']||''),'Inline-Bild: Content-Type, inline, CSP');
dl=await api.get('/api.php?action=download&id='+uj.id);ok(dl.headers()['content-type']==='application/octet-stream','Ohne inline weiterhin als Download');
// Text-Anhang darf nie inline kommen
let up2=await api.post('/api.php?action=upload',{headers:H,multipart:{note_id:String(nid),file:{name:'a.txt',mimeType:'text/plain',buffer:Buffer.from('hallo')}}});const u2=await up2.json();
dl=await api.get('/api.php?action=download&id='+u2.id+'&inline=1');ok(dl.headers()['content-type']==='application/octet-stream','Nicht-Bilder werden auch mit inline=1 nur als Download geliefert');
// Link-Vorschau
const fx=encodeURIComponent(B+'/lp-fixture.html');
let lp=await api.get('/api.php?action=link_preview&url='+fx);let j=await lp.json();
ok(lp.status()===200&&j.title==='Fixture Page – Elephants'&&j.description.startsWith('Ethical')&&j.site==='Fixture Site','Link-Vorschau: Titel, Beschreibung, Seitenname');
ok(/^api\.php\?action=link_image&k=[a-f0-9]{40}$/.test(j.image),'Link-Vorschau: Bild zwischengespeichert');
const img=await api.get('/'+j.image);ok(img.status()===200&&img.headers()['content-type']==='image/png'&&/default-src 'none'/.test(img.headers()['content-security-policy']||''),'Vorschaubild wird sicher ausgeliefert');
let lp2=await (await api.get('/api.php?action=link_preview&url='+fx)).json();ok(lp2.image===j.image,'Zweiter Aufruf kommt aus dem Zwischenspeicher');
ok((await api.get('/api.php?action=link_image&k='+'0'.repeat(40))).status()===404,'Unbekanntes Vorschaubild: 404');
ok((await api.get('/api.php?action=link_preview&url=ftp://x.y')).status()===400,'Nur http/https erlaubt');
ok((await api.get('/api.php?action=link_preview&url='+encodeURIComponent('http://127.0.0.1:8790/nope-404.html'))).status()===200,'Nicht erreichbare Seite: leere Vorschau statt Fehler');
// Liste liefert Aufgabenzähler
await post('save',{id:nid,version:(await (await api.get('/api.php?action=get&id='+nid)).json()).note.version,title:'P3 API',content:'- [ ] a\n- [x] b\n- [x] c',tags:'',notebook_id:(await (await api.get('/api.php?action=get&id='+nid)).json()).note.notebook_id,checklist:[]});
const lst=(await (await api.get('/api.php?action=list&q=P3%20API')).json()).notes.find(n=>n.id==nid);
ok(Math.round(lst.todo_open)===1&&Math.round(lst.todo_done)===2,'Liste: offene/erledigte Aufgaben gezählt ('+lst.todo_open+'/'+lst.todo_done+')');
// Einstellung: E-Mail ohne Code
r=await post('save_preferences',{mail_nocode:true,auto_backup:false,rules:[]});ok(r.s===400,'E-Mail ohne Code verlangt zuerst eine Absenderliste');
await post('save_mail_senders',{addresses:'ich@example.org'});
r=await post('save_preferences',{mail_nocode:true,auto_backup:false,rules:[]});ok(r.s===200,'Option speicherbar mit Absenderliste');
const fs2=await (await api.get('/api.php?action=feature_settings')).json();ok(fs2.mail_nocode===true&&fs2.mail_require_auth===true,'Einstellung wird geliefert (Prüfung standardmäßig an)');
await post('save_preferences',{mail_nocode:false,auto_backup:false,rules:[]});
await post('save',{id:nid,version:(await (await api.get('/api.php?action=get&id='+nid)).json()).note.version,title:'P3 API',content:'x',tags:'',notebook_id:1,deleted:true,checklist:[]});
await api.dispose();})().catch(e=>{console.error(e);process.exit(1)});
