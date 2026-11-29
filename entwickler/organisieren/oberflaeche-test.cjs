const {chromium}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text())});
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(600);
await p.screenshot({path:'p2-list.png'});
// Dashboard
await p.click('#dash-open');await p.waitForSelector('.dsum');await p.waitForTimeout(500);
ok(await p.isVisible('#dashboard')&&!(await p.isVisible('.content-grid')),'Dashboard öffnet und ersetzt die Liste');
ok(await p.$$eval('.dsum-link',e=>e.length)===4&&await p.$$eval('.tile',e=>e.length)>=3,'Zahlen und Notizbuch-Kacheln');
await p.screenshot({path:'p2-dash.png'});
// Notizbuch-Menü
await p.click('.sidebar .nb-row:nth-child(1) .nav-item');await p.waitForSelector('.note-card');
ok(!(await p.isVisible('#dashboard')),'Klick auf Notizbuch beendet das Dashboard');
await p.hover('.sidebar .nb-row:nth-child(2)');await p.click('.sidebar .nb-row:nth-child(2) .nb-more');ok(await p.isVisible('.menu.pop'),'Notizbuch-Menü öffnet');
await p.screenshot({path:'p2-nbmenu.png'});
await p.click('.menu.pop [data-icon="palette"]');await p.waitForSelector('.swatches');ok(await p.isVisible('.swatches'),'Farbwahl öffnet');
await p.click('.swatches .sw[title="Green"]');await p.waitForTimeout(500);
ok(await p.$eval('.sidebar .nb-row:nth-child(2)',e=>e.dataset.color)==='green','Farbe Grün gesetzt');
await p.screenshot({path:'p2-color.png'});
// Umbenennen
await p.hover('.sidebar .nb-row:nth-child(2)');await p.click('.sidebar .nb-row:nth-child(2) .nb-more');await p.click('.menu.pop [data-icon="pencil"]');
await p.waitForSelector('dialog[open] input');await p.fill('dialog[open] input','Allgemein neu');await p.keyboard.press('Enter');await p.waitForTimeout(600);
ok((await p.textContent('.sidebar .nb-row:nth-child(2) .nav-item')).includes('Allgemein neu'),'Umbenennen');
await p.hover('.sidebar .nb-row:nth-child(2)');await p.click('.sidebar .nb-row:nth-child(2) .nb-more');await p.click('.menu.pop [data-icon="pencil"]');await p.waitForSelector('dialog[open] input');await p.fill('dialog[open] input','Allgemein');await p.keyboard.press('Enter');await p.waitForTimeout(500);
// Erinnerung setzen + erledigen im Editor
await p.click('.note-card');await p.waitForSelector('.oe-root');await p.waitForTimeout(600);
await p.click('.note-extras>summary');
const dt=new Date(Date.now()+3600e3);const loc=new Date(dt-dt.getTimezoneOffset()*60000).toISOString().slice(0,16);
await p.fill('#edit-due',loc);await p.waitForTimeout(900);
ok(!(await p.$eval('#due-done',e=>e.disabled)),'„Erledigt“-Feld aktiv, sobald ein Termin gesetzt ist');
await p.keyboard.press('Escape');await p.waitForTimeout(2500);
ok(await p.$('.note-card.selected .due-chip')!==null||await p.$('.due-chip')!==null,'Fälligkeit erscheint als Chip auf der Karte');
await p.screenshot({path:'p2-due.png'});
// Erinnerungsansicht mit Kalender
await p.click('#due-filter');await p.waitForSelector('.cal');await p.waitForTimeout(400);
ok(await p.isVisible('.cal-grid')&&await p.$$eval('.cal-day',e=>e.length)===42,'Kalender mit 42 Tagen');
ok(await p.$$eval('.rem-row',e=>e.length)>=1,'Erinnerungsliste zeigt Einträge');
const badge=await p.$eval('#due-filter',e=>e.dataset.count||'');ok(badge==='1','Zähler zeigt 1 (heute fällig), nicht mehr: '+badge);
await p.screenshot({path:'p2-rem.png'});
// Als erledigt abhaken
const before=await p.$$eval('.rem-row:not(.done)',e=>e.length);
await p.click('.rem-row:not(.done) .rem-check');await p.waitForTimeout(600);
ok(await p.$$eval('.rem-row:not(.done)',e=>e.length)===before-1,'Abhaken in der Liste');
ok(await p.$eval('.rem-done-toggle',e=>e.textContent).then(t=>/completed \(\d+\)/.test(t)),'„Show completed“ erscheint');
// Filter
await p.click('[data-filter="all"]');await p.waitForSelector('.note-card');
await p.click('#sort-btn');await p.click('.sort-menu button:has-text("Title")');await p.waitForTimeout(600);
const titles=await p.$$eval('.note-card h3',e=>e.map(x=>x.textContent.toLowerCase()));ok(titles.length>1&&titles.slice(0,6).every((t,i,a)=>i===0||a[i-1]<=t),'Sortierung nach Titel');
await p.click('.search-filters>summary');await p.selectOption('.search-filters [name=reminder]','done');await p.waitForTimeout(300);ok(await p.isVisible('.fcount'),'Filter-Zähler sichtbar (nur echte Filter zählen, nicht die Sortierung)');
await p.waitForTimeout(300);await p.waitForTimeout(600);ok(await p.$$eval('.note-card',e=>e.length)>=1,'Filter „Erinnerung erledigt“');
await p.click('.search-filters .button');await p.waitForTimeout(500);ok(!(await p.isVisible('.fcount')),'Filter zurücksetzen');await p.click('.search-filters>summary');await p.waitForTimeout(200);
await p.screenshot({path:'p2-filter.png'});
// Versionsverlauf
await p.click('.note-card');await p.waitForSelector('.oe-root');await p.waitForTimeout(500);
await p.click('.oe-root');await p.keyboard.press('Control+End');await p.keyboard.type(' Versionstest.');await p.waitForTimeout(2800);
await p.click('.editor-top .more-actions>summary');await p.click('#history-open');await p.waitForSelector('.ver');
ok(await p.$$eval('.ver',e=>e.length)>=1,'Verlauf zeigt Versionen');
await p.click('.ver .ver-actions .button:first-child');await p.waitForSelector('.ver-diff:not([hidden])');
ok(await p.isVisible('.ver-diff .add, .ver-diff .del, .ver-diff .same'),'Vergleich zeigt Änderungen');
await p.screenshot({path:'p2-history.png'});await p.keyboard.press('Escape');
console.log(errs.length?('FEHLER\n'+errs.join('\n')):'Keine JS-Fehler');
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
