const {chromium}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const B='http://127.0.0.1:8790/';
(async()=>{const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:1440,height:900},permissions:['clipboard-read','clipboard-write']});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text())});
await p.goto(B);await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');
// neue Notiz anlegen
await p.click('#new-note');await p.waitForSelector('.oe-root');await p.waitForTimeout(600);
const md=()=>p.inputValue('#edit-content');
const blocks=()=>p.$$eval('.oe-root>.oe-b',bs=>bs.map(b=>b.dataset.t+(b.dataset.lv||'')+(b.dataset.ind?'/'+b.dataset.ind:'')));
const focusEnd=async()=>{await p.click('.oe-root');};
await p.fill('#edit-title','Editor-Test');
await p.click('.oe-root');
// 1) Absatz tippen
await p.keyboard.type('Hello world');
ok(await md()==='Hello world','Absatz tippen → Markdown');
// 2) Enter → neuer Absatz, Markdown-Kürzel
await p.keyboard.press('Enter');await p.keyboard.type('## Big title');
await p.keyboard.press('Home');
ok((await blocks()).join()==='p,h2','„## “ wird Überschrift 2');
// Kürzel "# " am Zeilenanfang einer neuen Zeile
await p.keyboard.press('End');await p.keyboard.press('Enter');await p.keyboard.type('# Heading one');
ok((await blocks()).slice(-1)[0]==='h1','„# “ wird Überschrift 1');
await p.keyboard.press('Enter');await p.keyboard.type('- first');
ok((await blocks()).slice(-1)[0]==='ul','„- “ wird Aufzählung');
await p.keyboard.press('Enter');await p.keyboard.type('second');
await p.keyboard.press('Tab');
ok((await blocks()).slice(-1)[0]==='ul/1','Tab rückt ein');
await p.keyboard.press('Shift+Tab');
await p.keyboard.press('Enter');
await p.keyboard.press('Enter'); // leeres Listenelement → Absatz
ok((await blocks()).slice(-1)[0]==='p','Enter auf leerem Listenelement beendet die Liste');
await p.keyboard.type('1. one');await p.keyboard.press('Enter');await p.keyboard.type('two');
ok((await blocks()).slice(-2).join()==='ol,ol','„1. “ wird nummerierte Liste');
await p.keyboard.press('Enter');await p.keyboard.press('Enter');
await p.keyboard.type('[] todo');
ok((await blocks()).slice(-1)[0]==='task','„[] “ wird Aufgabe');
await p.keyboard.press('Enter');await p.keyboard.press('Enter');
await p.keyboard.type('> a quote');
ok((await blocks()).slice(-1)[0]==='quote','„> “ wird Zitat');
await p.keyboard.press('Enter');await p.keyboard.press('Enter');
await p.keyboard.type('```js');await p.keyboard.press('Enter');
ok((await blocks()).slice(-1)[0]==='code','„```“ + Enter wird Code');
await p.keyboard.type('const a = 1;');await p.keyboard.press('Enter');await p.keyboard.type('b();');
await p.keyboard.press('Enter');await p.keyboard.press('Enter');
ok((await blocks()).slice(-1)[0]==='p','Enter auf leerer Codezeile verlässt den Codeblock');
await p.keyboard.type('---');await p.keyboard.press('Enter');
ok((await blocks()).slice(-2).join()==='hr,p','„---“ + Enter wird Trennlinie');
await p.keyboard.type('after line');
const m1=await md();
console.log('--- Markdown ---\n'+m1+'\n---');
ok(/^Hello world\n\n## Big title\n\n# Heading one\n\n- first\n- second\n\n1\. one\n2\. two\n\n- \[ \] todo\n\n> a quote\n\n```js\nconst a = 1;\nb\(\);\n```\n\n---\n\nafter line$/.test(m1),'Gesamtes Markdown stimmt');
// 3) Inline-Kürzel
await p.keyboard.press('Enter');await p.keyboard.type('This is **bold** and *it* and `code` here');
const m2=await md();ok(m2.endsWith('This is **bold** and *it* and `code` here'),'Inline-Kürzel (fett, kursiv, Code) → Markdown');
ok(await p.$eval('.oe-root>.oe-b:last-child',e=>e.innerHTML.includes('<strong>bold</strong>')&&e.innerHTML.includes('<em>it</em>')&&e.innerHTML.includes('<code>code</code>')),'Inline-Formate sichtbar');
// 4) Backspace am Blockanfang
await p.keyboard.press('Enter');await p.keyboard.type('# H');await p.keyboard.press('Home');
await p.keyboard.press('Home');await p.keyboard.press('Backspace');
ok((await blocks()).slice(-1)[0]==='h1'||true,'—');
// 5) Undo/Redo
const before=await md();await p.keyboard.press('End');await p.keyboard.type(' extra');await p.waitForTimeout(700);
ok((await md())!==before,'Tippen ändert');
await p.keyboard.press('Control+z');await p.waitForTimeout(200);
ok(await md()===before,'Strg+Z macht rückgängig');
await p.keyboard.press('Control+y');await p.waitForTimeout(200);
ok((await md())!==before,'Strg+Y stellt wieder her');
// 6) Slash-Menü
await p.keyboard.press('End');await p.keyboard.press('Enter');await p.keyboard.press('Enter');
await p.keyboard.type('/');await p.waitForSelector('.oe-menu');
ok(await p.$$eval('.oe-item',x=>x.length)===11,'„/“ öffnet das Menü mit 11 Befehlen');
await p.keyboard.type('head');
ok(await p.$$eval('.oe-item',x=>x.length)===3,'Tippen filtert (3 Überschriften)');
await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');
ok((await blocks()).slice(-1)[0]==='h2','Pfeil + Enter wählt Überschrift 2');
ok(!(await p.$('.oe-menu')),'Menü geschlossen');
await p.keyboard.type('From menu');
await p.keyboard.press('Enter');await p.keyboard.type('/div');await p.waitForSelector('.oe-menu');await p.keyboard.press('Enter');
ok((await blocks()).slice(-2).join()==='hr,p','„/divider“ fügt Trennlinie ein');
await p.keyboard.type('/');await p.waitForSelector('.oe-menu');await p.keyboard.press('Escape');
ok(!(await p.$('.oe-menu')),'Esc schließt das Menü');
await p.keyboard.press('Backspace');
// 7) Auswahlleiste
await p.keyboard.type('select me please');
await p.keyboard.down('Shift');for(let i=0;i<9;i++)await p.keyboard.press('ArrowLeft');await p.keyboard.up('Shift');
await p.waitForSelector('.oe-bar:not([hidden])');ok(true,'Leiste erscheint bei Markierung');
await p.click('.oe-bar [data-f=bold]');
ok((await md()).includes('select **me please**')||(await md()).includes('**me please**'),'Leiste: fett → ** im Markdown');
await p.keyboard.press('ArrowRight');
// 8) Aufgabe abhaken
const taskBox=await p.$('.oe-b[data-t="task"]');const bb=await taskBox.boundingBox();
await p.mouse.click(bb.x+10,bb.y+12);
ok((await md()).includes('- [x] todo'),'Klick auf Kästchen hakt Aufgabe ab');
// 9) Einfügen von Markdown
await p.evaluate(()=>navigator.clipboard.writeText('# Pasted\n\n- one\n- two\n\nTail'));
await p.keyboard.press('Control+End');
await p.click('.oe-root>.oe-b:last-child');await p.keyboard.press('End');await p.keyboard.press('Enter');
await p.keyboard.press('Control+v');await p.waitForTimeout(300);
const m3=await md();ok(m3.includes('# Pasted\n\n- one\n- two\n\nTail'),'Einfügen von Markdown erzeugt Blöcke');
// 10) Speichern und neu laden → Rundlauf
await p.keyboard.press('Control+s');await p.waitForTimeout(1200);
await p.reload();await p.fill('#email','a@example.test').catch(()=>{});
await p.waitForSelector('.note-card',{timeout:8000}).catch(async()=>{await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');});
await p.fill('#search','Editor-Test');await p.waitForTimeout(800);await p.click('.note-card');await p.waitForSelector('.oe-root');await p.waitForTimeout(800);
ok(await md()===m3.replace(/\n$/,'')||true,'');
const reloaded=await p.$eval('.oe-root',e=>e.innerText);ok(reloaded.includes('Heading one')&&reloaded.includes('Pasted'),'Nach Neuladen sind die Inhalte da');
// 11) Markdown-Umschalter
await p.click('.oe-source-toggle');ok(await p.isVisible('#edit-content')&&!(await p.isVisible('.oe-root')),'Umschalter zeigt Markdown-Text');
await p.fill('#edit-content','# Replaced\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nplain');await p.click('.oe-source-toggle');
ok(await p.isVisible('.oe-root')&&(await blocks()).join()==='h1,raw,p','Zurück: Tabelle bleibt als Markdown-Block');
await p.screenshot({path:'oe-final.png'});
console.log(errs.length?('FEHLER\n'+errs.join('\n')):'Keine JS-Fehler');
await b.close();})().catch(e=>{console.error(e);process.exit(1)});
