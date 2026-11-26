const {chromium}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text())});
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(500);
await p.click('.note-card');await p.waitForSelector('.oe-root');await p.waitForTimeout(600);
await p.screenshot({path:'p1-a.png'});
// Spaltenbreite
const w0=await p.$eval('.note-column',e=>e.getBoundingClientRect().width);
const h=await p.$eval('.col-resizer',e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+200}});
await p.mouse.move(h.x,h.y);await p.mouse.down();await p.mouse.move(h.x+120,h.y,{steps:6});await p.mouse.up();
const w1=await p.$eval('.note-column',e=>e.getBoundingClientRect().width);
ok(w1>w0+80,'Spalte per Maus breiter ('+Math.round(w0)+' → '+Math.round(w1)+' px)');
await p.mouse.move(h.x+120,h.y);await p.mouse.down();await p.mouse.move(h.x-300,h.y,{steps:6});await p.mouse.up();
ok(await p.$eval('.note-column',e=>e.getBoundingClientRect().width)>=255,'Mindestbreite wird eingehalten');
await p.reload();await p.waitForSelector('.note-card');ok(Math.abs((await p.$eval('.note-column',e=>e.getBoundingClientRect().width))-(await p.evaluate(()=>+localStorage.getItem('onota.listw'))))<3,'Breite bleibt nach Neuladen');
await p.click('.note-card');await p.waitForSelector('.oe-root');await p.waitForTimeout(500);await p.dblclick('.col-resizer');const wd=Math.round(await p.$eval('.note-column',e=>e.getBoundingClientRect().width));console.log('DBG',wd,await p.evaluate(()=>localStorage.getItem('onota.listw')));ok(wd===380,'Doppelklick setzt zurück');
// Seitenleiste
await p.click('#side-toggle');ok(!(await p.isVisible('.sidebar')),'Seitenleiste eingeklappt');
await p.screenshot({path:'p1-b.png'});
await p.keyboard.press('Control+\\');await p.waitForTimeout(200);ok(await p.isVisible('.sidebar'),'Strg+\\ klappt wieder aus');
// Menü / Thema
await p.click('#user-btn');ok(await p.isVisible('#user-pop'),'Benutzermenü öffnet');
await p.click('#user-pop [data-theme-choice="dark"]');await p.waitForTimeout(300);
ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='dark','Dunkel wird gesetzt');
const bg=await p.evaluate(()=>getComputedStyle(document.body).backgroundColor);ok(bg!=='rgb(255, 255, 255)','Hintergrund ist dunkel ('+bg+')');
await p.screenshot({path:'p1-dark.png'});
await p.click('#user-pop [data-theme-choice="light"]');await p.waitForTimeout(200);
ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='light'&&(await p.evaluate(()=>getComputedStyle(document.body).backgroundColor))==='rgb(255, 255, 255)','Hell erzwungen');
await p.keyboard.press('Escape');
// More-Menü
await p.click('.editor-top .more-actions>summary');ok(await p.isVisible('.editor-top .advanced-actions'),'More öffnet neben Attachment');
const pos=await p.evaluate(()=>{const a=document.querySelector('.upload-label').getBoundingClientRect(),m=document.querySelector('.more-actions>summary').getBoundingClientRect();return a.right<=m.left+2&&Math.abs(a.top-m.top)<8});ok(pos,'More steht rechts neben Attachment auf gleicher Höhe');
await p.screenshot({path:'p1-more.png'});await p.keyboard.press('Escape');
// Erinnerung
await p.click('.note-extras>summary');ok(await p.isVisible('.note-extras .extras-body'),'Erinnerungs-Menü öffnet');
await p.screenshot({path:'p1-rem.png'});await p.keyboard.press('Escape');
ok(!(await p.isVisible('#greeting')),'Gruß ist entfernt');
// Thema in Einstellungen
await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.waitForSelector('#settings[open]');
await p.click('#settings [data-theme-choice="dark"]');ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='dark','Einstellungen: Dunkel');
await p.click('#settings [data-theme-choice="system"]');ok(await p.evaluate(()=>localStorage.getItem('onota.theme'))===null,'Einstellungen: System entfernt die Wahl');
await p.screenshot({path:'p1-settings.png'});
console.log(errs.length?('FEHLER\n'+errs.join('\n')):'Keine JS-Fehler');
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
