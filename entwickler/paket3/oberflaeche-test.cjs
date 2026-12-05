const {chromium}=require('playwright');const fs=require('fs');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const B='http://127.0.0.1:8790';
(async()=>{const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))errs.push('console '+m.text())});
await p.goto(B);await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(600);
const md=()=>p.inputValue('#edit-content');
const blocks=()=>p.$$eval('.oe-root>.oe-b',bs=>bs.map(b=>b.dataset.t+(b.dataset.ck==='1'?'*':'')));
// ---------- Neue Liste
await p.click('#new-list');await p.waitForSelector('.oe-root');await p.waitForTimeout(700);
ok((await blocks()).join()==='task','„New list“ legt eine Aufgabenliste mit erstem Kästchen an');
await p.keyboard.type('Milch');await p.keyboard.press('Enter');await p.keyboard.type('Brot');await p.keyboard.press('Enter');await p.keyboard.type('Äpfel');
ok((await md())==='- [ ] Milch\n- [ ] Brot\n- [ ] Äpfel','Aufgaben tippen: Enter setzt neue Aufgabe');
await p.fill('#edit-title','Einkauf');
// Abhaken verschiebt nach unten
const box=async i=>{const e=(await p.$$('.oe-b[data-t="task"]'))[i];const r=await e.boundingBox();return r;};
let r0=await box(0);await p.mouse.click(r0.x+12,r0.y+14);await p.waitForTimeout(300);
ok((await md())==='- [ ] Brot\n- [ ] Äpfel\n- [x] Milch','Abgehakt rutscht ans Ende der Liste');
r0=await box(2);await p.mouse.click(r0.x+12,r0.y+14);await p.waitForTimeout(300);
ok((await md())==='- [ ] Brot\n- [ ] Äpfel\n- [ ] Milch','Wieder geöffnet kommt zu den offenen zurück');
await p.evaluate(()=>localStorage.setItem('onota.sortChecked','0'));
r0=await box(0);await p.mouse.click(r0.x+12,r0.y+14);await p.waitForTimeout(300);
ok((await md())==='- [x] Brot\n- [ ] Äpfel\n- [ ] Milch','Mit ausgeschalteter Option bleibt die Reihenfolge');
await p.evaluate(()=>localStorage.removeItem('onota.sortChecked'));
await p.waitForTimeout(2500);
await p.click('[data-filter="all"]');await p.waitForSelector('.note-card');await p.fill('#search','Einkauf');await p.waitForTimeout(800);
ok(await p.$('.note-card .todo-chip')!==null&&(await p.textContent('.note-card .todo-chip')).includes('1/3'),'Karte zeigt Fortschritt „1/3“');
await p.screenshot({path:'p3-list.png'});
await p.fill('#search','');await p.waitForTimeout(500);
// ---------- Bild über „/“
await p.click('#new-note');await p.waitForSelector('.oe-root');await p.waitForTimeout(600);await p.fill('#edit-title','Bilder & Links');
await p.click('.oe-root');await p.keyboard.type('Vorher');await p.keyboard.press('Enter');await p.keyboard.type('/imag');await p.waitForSelector('.oe-menu');await p.waitForTimeout(400);
const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.keyboard.press('Enter')]);
await fc.setFiles((process.env.ONOTA_ROOT||__dirname)+'/public/assets/icon192.png');
await p.waitForSelector('.oe-b[data-t="img"] img',{timeout:8000});await p.waitForTimeout(500);
ok(/!\[icon192\]\(api\.php\?action=download&id=\d+&inline=1\)/.test(await md()),'Bild über „/ Image“ eingefügt, Markdown enthält das Bild');
const loaded=await p.$eval('.oe-b[data-t="img"] img',i=>i.complete&&i.naturalWidth>0);ok(loaded,'Bild wird wirklich angezeigt');
ok((await blocks()).slice(-1)[0]==='p','Nach dem Bild folgt ein leerer Absatz zum Weiterschreiben');
ok(await p.$$eval('#attachments a',a=>a.length)>=1,'Bild erscheint auch in der Anhangsliste');
// Bild einfügen per Zwischenablage
await p.evaluate(async()=>{const r=await fetch('assets/icon512.png');const blob=await r.blob();const f=new File([blob],'eingefuegt.png',{type:'image/png'});const dt=new DataTransfer();dt.items.add(f);document.querySelector('.oe-root').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));});
await p.waitForFunction(()=>document.querySelectorAll('.oe-b[data-t="img"]').length===2,null,{timeout:8000});
ok((await md()).includes('![eingefuegt]('),'Bild aus der Zwischenablage (Strg+V) eingefügt');
// Bild per Ziehen
await p.evaluate(async()=>{const r=await fetch('assets/icon192.png');const blob=await r.blob();const f=new File([blob],'gezogen.png',{type:'image/png'});const dt=new DataTransfer();dt.items.add(f);const t=document.querySelector('.oe-root>.oe-b:last-child');const rc=t.getBoundingClientRect();document.querySelector('.oe-root').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true,clientX:rc.x+10,clientY:rc.y+5}));});
await p.waitForFunction(()=>document.querySelectorAll('.oe-b[data-t="img"]').length===3,null,{timeout:8000});ok(true,'Bild per Ziehen und Ablegen eingefügt');
// Bild markieren und löschen
await p.click('.oe-b[data-t="img"] img');ok(await p.$('.oe-b.oe-sel')!==null,'Klick markiert das Bild');
await p.keyboard.press('Backspace');await p.waitForTimeout(200);ok(await p.$$eval('.oe-b[data-t="img"]',e=>e.length)===2,'Entf/Backspace löscht das markierte Bild');
await p.keyboard.press('Control+z');await p.waitForTimeout(300);ok(await p.$$eval('.oe-b[data-t="img"]',e=>e.length)===3,'Rückgängig bringt das Bild zurück');
await p.hover('.oe-b[data-t="img"] >> nth=0');await p.click('.oe-b[data-t="img"] .oe-rm >> nth=0');await p.waitForTimeout(200);ok(await p.$$eval('.oe-b[data-t="img"]',e=>e.length)===2,'Kreuz-Knopf entfernt das Bild');
// ---------- Link-Karte
await p.evaluate(()=>document.querySelector('.oe-root').scrollIntoView({block:'end'}));await p.waitForTimeout(200);{const rb=await (await p.$('.oe-root')).boundingBox();await p.mouse.click(rb.x+30,Math.min(rb.y+rb.height-14,880));}await p.keyboard.type(B+'/lp-fixture.html');await p.keyboard.press('Enter');
await p.waitForSelector('.oe-b[data-t="link"] .oe-card');await p.waitForFunction(()=>document.querySelector('.oe-b[data-t="link"]').classList.contains('oe-loaded'),null,{timeout:8000});
ok((await p.textContent('.oe-card-title'))==='Fixture Page – Elephants','Webadresse + Enter wird zur Karte mit Titel');
ok((await p.textContent('.oe-card-desc')).startsWith('Ethical')&&(await p.textContent('.oe-card-site'))==='Fixture Site','Karte zeigt Beschreibung und Seitenname');
await p.waitForSelector('.oe-card-img img',{timeout:6000});ok(await p.$eval('.oe-card-img img',i=>i.naturalWidth>0),'Karte zeigt das Vorschaubild');
ok((await md()).trimEnd().endsWith(B+'/lp-fixture.html'),'Markdown bleibt die einfache Webadresse');
await p.screenshot({path:'p3-card.png'});
// Einfügen einer Adresse in leeren Absatz
await p.evaluate(()=>navigator.clipboard.writeText('https://example.org/artikel').catch(()=>{}));
await p.evaluate(()=>document.querySelector('.oe-root').scrollIntoView({block:'end'}));await p.waitForTimeout(200);{const rb=await (await p.$('.oe-root')).boundingBox();await p.mouse.click(rb.x+30,Math.min(rb.y+rb.height-14,880));}
await p.evaluate(()=>{const dt=new DataTransfer();dt.setData('text/plain','https://example.org/artikel');document.querySelector('.oe-root').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));});
await p.waitForTimeout(500);ok(await p.$$eval('.oe-b[data-t="link"]',e=>e.length)===2,'Eingefügte Adresse in leerem Absatz wird Karte');
ok(await p.$$eval('.oe-b[data-t="p"]',e=>e.length)>=1,'… und darunter geht es mit einem Absatz weiter');
// Rundlauf: speichern, neu laden
await p.keyboard.press('Control+s');await p.waitForTimeout(1500);
const saved=await md();await p.reload();await p.waitForSelector('.note-card',{timeout:8000}).catch(async()=>{await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');});
await p.fill('#search','Bilder & Links');await p.waitForTimeout(900);await p.click('.note-card');await p.waitForSelector('.oe-b[data-t="img"] img');await p.waitForTimeout(600);
ok((await md())===saved,'Nach Neuladen identisch (Bilder und Karten bleiben)');
ok(await p.$$eval('.oe-b[data-t="img"]',e=>e.length)===2&&await p.$$eval('.oe-b[data-t="link"]',e=>e.length)===2,'2 Bilder und 2 Karten nach Neuladen');
await p.screenshot({path:'p3-doc.png'});
// ---------- Einstellungen: E-Mail ohne Code
await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.waitForSelector('#settings[open]');
await p.click('#settings .settings-tab[data-tab="capture"]');await p.waitForTimeout(300);
ok(await p.isVisible('#mail-nocode'),'Einstellung „Emails without a code“ sichtbar');
await p.screenshot({path:'p3-settings.png'});
console.log(errs.length?('FEHLER\n'+errs.join('\n')):'Keine JS-Fehler');
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
