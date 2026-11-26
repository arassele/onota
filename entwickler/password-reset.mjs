import fs from 'fs';
// Testet „Passwort vergessen“ gegen einen lokalen PHP-Testserver (Port 8765) mit Wegwerf-SQLite.
// PHP mit -d sendmail_path=<Skript, das stdin als STORAGE/mail-*.eml ablegt> starten.
// Eigene frische Instanz mit Benutzern anna@example.test / ben@example.test (siehe TESTS.txt).
// Aufruf: node entwickler/password-reset.mjs <Testordner mit storage/> [http://127.0.0.1:PORT]
const S=process.argv[2], B=(process.argv[3]||'http://127.0.0.1:8765')+'/api.php';
let cookie='',csrf='';const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
async function call(action,data,method){const h={'Content-Type':'application/json','X-CSRF-Token':csrf,Cookie:cookie};const r=await fetch(B+'?action='+action,{method:method||(data?'POST':'GET'),headers:h,body:data?JSON.stringify(data):undefined});const sc=r.headers.get('set-cookie');if(sc)cookie=sc.split(';')[0];const j=await r.json();if(j.csrf)csrf=j.csrf;return {s:r.status,j};}
const mails=()=>fs.readdirSync(S+'/storage').filter(f=>f.endsWith('.eml')).sort();
await call('me');
let r=await call('request_reset',undefined,'GET'); ok(r.s===405,'GET abgelehnt');
r=await call('request_reset',{email:'kein@example.test'}); const generic=r.j.message; ok(r.s===200&&mails().length===0,'Unbekannte Adresse: gleiche Antwort, keine Mail');
r=await call('request_reset',{email:'kaputt'}); ok(r.s===400,'Ungültige Adresse abgelehnt');
r=await call('request_reset',{email:'Anna@Example.test'}); ok(r.s===200&&r.j.message===generic,'Bekannte Adresse: identische Antwort');
ok(mails().length===1,'Genau eine Mail versendet');
const eml=fs.readFileSync(S+'/storage/'+mails()[0],'utf8'); const token=(eml.match(/join\.html#([a-f0-9]{64})/)||[])[1];
ok(!!token&&/To: anna@example.test/.test(eml)&&/From: Onota <chang@example.test>/.test(eml),'Mail enthält Link, Empfänger, Absender');
ok(!/[\r\n](Bcc|Cc):/i.test(eml),'Keine zusätzlichen Empfänger');
// login before reset ok, keep session to check invalidation
r=await call('login',{email:'anna@example.test',password:'altespasswort123'}); ok(r.s===200,'Altes Passwort vor Reset gültig');
const annaCookie=cookie; await call('me');
cookie='';csrf='';await call('me');
r=await call('redeem_link',{token:'0'.repeat(64),password:'neuespasswort123'}); ok(r.s===400,'Falscher Token abgelehnt');
r=await call('redeem_link',{token,password:'kurz'}); ok(r.s===400,'Zu kurzes Passwort abgelehnt');
r=await call('redeem_link',{token,password:'neuespasswort123'}); ok(r.s===200,'Token eingelöst');
r=await call('redeem_link',{token,password:'nochmalpasswort1'}); ok(r.s===400,'Token nur einmal verwendbar');
const keep=cookie; cookie=annaCookie; r=await call('list'); ok(r.s===401,'Alte Sitzung ungültig nach Reset'); cookie=keep;
r=await call('login',{email:'anna@example.test',password:'altespasswort123'}); ok(r.s===401,'Altes Passwort ungültig');
r=await call('login',{email:'anna@example.test',password:'neuespasswort123'}); ok(r.s===200,'Neues Passwort gültig');
// second request invalidates first
cookie='';csrf='';await call('me');
await call('request_reset',{email:'ben@example.test'}); await call('request_reset',{email:'ben@example.test'});
const bm=mails().slice(-2).map(f=>fs.readFileSync(S+'/storage/'+f,'utf8').match(/#([a-f0-9]{64})/)[1]);
r=await call('redeem_link',{token:bm[0],password:'benneu123456789'}); ok(r.s===400,'Älterer Link durch neuen ungültig');
r=await call('redeem_link',{token:bm[1],password:'benneu123456789'}); ok(r.s===200,'Neuester Link gültig');
// rate limit per IP (5/15min) – already used 5 requests
r=await call('request_reset',{email:'ben@example.test'}); ok(r.s===429,'Ratenlimit greift');
