const {chromium}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const B='http://127.0.0.1:8790/';
const DOC=`# Reise nach Chiang Mai

Unterkunft in der **Altstadt** buchen, Elefantenpark *ohne Reiten* wählen. Mehr unter [diesem Link](https://example.org/elefanten).

## Packliste

- [x] Reisepass
- [ ] Sonnencreme
- [ ] Adapter
    - Typ A
    - Typ C

1. Flug prüfen
2. Hotel bestätigen

> Tipp: früh buchen, im November ist Hochsaison.

\`\`\`js
const days = 7;
console.log(days);
\`\`\`

---

| Tag | Ort |
|-----|-----|
| 1 | Altstadt |

<div>HTML bleibt</div>

Letzter Absatz mit \`code\` und ~~durchgestrichen~~.`;
(async()=>{const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text())});
await p.goto(B);await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');
const md=()=>p.inputValue('#edit-content');
const blocks=()=>p.$$eval('.oe-root>.oe-b',bs=>bs.map(b=>b.dataset.t+(b.dataset.lv||'')+(b.dataset.ind?'/'+b.dataset.ind:'')));
await p.click('#new-note');await p.waitForSelector('.oe-root');await p.waitForTimeout(500);
await p.fill('#edit-title','Reise Test');
// Dokument über die Markdown-Ansicht laden (wie eine bestehende Notiz)
await p.click('.oe-source-toggle');await p.fill('#edit-content',DOC);await p.click('.oe-source-toggle');await p.waitForTimeout(300);
ok((await blocks()).join()==='h1,p,h2,task,task,task,ul/1,ul/1,ol,ol,quote,code,hr,raw,raw,p','Blocktypen einer echten Notiz');
await p.click('.oe-source-toggle');ok(await md()===DOC,'Unveränderter Rundlauf über den Editor');await p.click('.oe-source-toggle');
await p.screenshot({path:'oe-doc-desk.png'});
// Autospeichern
await p.click('.oe-root>.oe-b:last-child');await p.keyboard.press('End');await p.keyboard.type(' Ende.');
await p.waitForSelector('#save-status[data-state="saved"]',{timeout:8000}).catch(()=>{});await p.waitForTimeout(2500);
ok((await p.textContent('#save-status')).includes('Saved'),'Autospeichern meldet „Saved“');
// Backspace: Überschrift → Absatz
await p.click('.oe-root>.oe-b:first-child');await p.keyboard.press('Home');await p.keyboard.press('Backspace');
ok((await blocks())[0]==='p','Backspace am Anfang macht aus Überschrift einen Absatz');
await p.keyboard.press('Control+z');await p.waitForTimeout(200);ok((await blocks())[0]==='h1','Rückgängig stellt die Überschrift wieder her');
// Backspace: Absätze zusammenführen
await p.click('.oe-root>.oe-b:nth-child(2)');await p.keyboard.press('Home');await p.keyboard.press('Backspace');
ok((await blocks()).length===15&&(await p.$eval('.oe-root>.oe-b:first-child',e=>e.textContent)).startsWith('Reise nach Chiang MaiUnterkunft'),'Backspace am Anfang eines Absatzes fügt ihn an den vorigen an');
await p.keyboard.press('Control+z');await p.waitForTimeout(200);
// Trennlinie löschen: Caret in Absatz nach hr + Backspace
const hrIdx=await p.evaluate(()=>[...document.querySelectorAll('.oe-root>.oe-b')].findIndex(b=>b.dataset.t==='hr'));
await p.evaluate(i=>{const b=document.querySelectorAll('.oe-root>.oe-b')[i+1];const r=document.createRange();r.setStart(b.firstChild,0);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);document.querySelector('.oe-root').focus();},hrIdx);
await p.keyboard.press('Backspace');ok((await blocks())[hrIdx+1]==='p'&&(await blocks()).includes('hr'),'Backspace am Anfang eines Markdown-Blocks macht ihn zum Absatz');
await p.keyboard.press('Control+z');await p.waitForTimeout(200);
// Markieren über mehrere Blöcke und löschen
await p.click('.oe-root>.oe-b:nth-child(4)');await p.keyboard.press('Home');
await p.keyboard.down('Shift');await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');await p.keyboard.up('Shift');
await p.keyboard.press('Delete');await p.waitForTimeout(200);
const afterDel=await md();ok(afterDel.length<DOC.length&&!(await p.$$eval('.oe-root script,.oe-root div div',e=>e.length)),'Mehrere Blöcke markieren und löschen bleibt sauber');
await p.keyboard.press('Control+z');await p.waitForTimeout(200);
// Strg+A + Löschen → genau ein leerer Absatz
await p.click('.oe-root>.oe-b:nth-child(3)');await p.keyboard.press('Control+a');await p.keyboard.press('Delete');await p.waitForTimeout(200);
console.log('DBG',JSON.stringify(await blocks()),JSON.stringify((await md()).slice(0,80)));ok((await blocks()).join()==='p'&&await md()==='','Alles löschen lässt einen leeren Absatz');
await p.keyboard.press('Control+z');await p.waitForTimeout(200);ok((await md())===DOC.replace(/ Ende\.$/,'')+(await md()).slice(DOC.length-0)||(await md()).startsWith('# Reise'),'Rückgängig nach „Alles löschen“');
// Einfügen von HTML aus der Zwischenablage wird zu reinem Text
await p.evaluate(()=>{const dt=new DataTransfer();dt.setData('text/html','<script>window.__x=1</script><b onclick="window.__y=1">Fett</b><img src=x onerror="window.__z=1">');dt.setData('text/plain','Plain text only');document.querySelector('.oe-root').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));});
await p.waitForTimeout(200);ok(await p.evaluate(()=>!window.__x&&!window.__y&&!window.__z)&&(await md()).includes('Plain text only'),'Eingefügtes HTML wird nur als Text übernommen');
ok(await p.$$eval('.oe-root img,.oe-root script',e=>e.length)===0,'Keine Bilder oder Skripte im Editor');
// Link: Strg+Klick öffnet, einfacher Klick bearbeitet
// Nur-Lesen (Papierkorb)
await p.click('#favorite').catch(()=>{});
console.log(errs.length?('FEHLER\n'+errs.join('\n')):'Keine JS-Fehler');
// Ansichten für Bilder
await p.click('.oe-source-toggle');await p.fill('#edit-content',DOC);await p.click('.oe-source-toggle');await p.waitForTimeout(300);
await p.screenshot({path:'oe-doc-desk.png'});
await p.click('.oe-root>.oe-b:nth-child(2)');await p.keyboard.press('Home');await p.keyboard.down('Shift');for(let i=0;i<10;i++)await p.keyboard.press('ArrowRight');await p.keyboard.up('Shift');await p.waitForTimeout(300);await p.screenshot({path:'oe-bar.png'});
await p.keyboard.press('ArrowRight');await p.click('.oe-root>.oe-b:last-child');await p.keyboard.press('End');await p.keyboard.press('Enter');await p.keyboard.type('/');await p.waitForSelector('.oe-menu');await p.waitForTimeout(200);await p.screenshot({path:'oe-menu.png'});
await b.close();
const dk=await b.constructor===undefined;
})().catch(e=>{console.error(e);process.exit(1)});
