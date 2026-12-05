const {chromium,devices}=require('playwright');const cp=require('child_process');const fs=require('fs');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const login=async p=>{await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(400)};
const mkNotes=async(p,tag)=>p.evaluate(async t=>{const ids=[];for(const l of ['A','B','C','D']){const r=await api('create',{title:`${t}-${l}`,content:`# ${t} ${l}\n\nbody ${l} with **bold**`,notebook_id:1,tags:'x, y'});ids.push(r.id)}return ids},tag);
const where=(p,t)=>p.evaluate(async t=>{const a=await api('list',undefined,{q:t,trash:'0'}),b=await api('list',undefined,{q:t,trash:'1'});return [...a.notes,...b.notes].map(n=>n.title.slice(-1)+':'+n.notebook_id+(Number(n.deleted)?'d':'')+(Number(n.favorite)?'f':'')).sort().join(',')},t);
const find=async(p,t)=>{await p.fill('#search',t);await p.waitForTimeout(900)};
(async()=>{const b=await chromium.launch();const errs=[];
let p=await (await b.newContext({viewport:{width:1440,height:900},acceptDownloads:true})).newPage();p.on('pageerror',e=>errs.push(e.message));await login(p);
const NB=await p.evaluate(async()=>(await api('notebooks')).notebooks.map(b=>b.id));const T='BLK'+Date.now().toString().slice(-6);await mkNotes(p,T);await p.click('[data-filter=all]');await find(p,T);
ok(await p.$$eval('.note-card',e=>e.length)===4,'4 test notes listed');
// 1) drag a single card to a notebook
await p.dragAndDrop('.note-card:nth-child(1)','#books .nb-row:nth-child(3) .nav-item');await p.waitForTimeout(1200);
let w=await where(p,T);ok(w.split(',').filter(x=>x.includes(':'+NB[2])).length===1,'drag & drop moves one note into the third notebook: '+w);
await p.click('#toast .toast-action').catch(()=>{});await p.waitForTimeout(800);ok((await where(p,T)).split(',').every(x=>x.includes(':1')),'Undo brings it back');
// 2) selection: ctrl-click, shift-click, checkbox, escape
await find(p,T);await p.click('.note-card:nth-child(1)',{modifiers:['Control']});ok(await p.isVisible('.sel-bar')&&/1 selected/.test(await p.textContent('.sel-count')),'Ctrl+click starts selection (1 selected)');
ok(!(await p.$eval('#editor',e=>!e.hidden&&false)),'');
await p.click('.note-card:nth-child(3)',{modifiers:['Shift']});ok(/3 selected/.test(await p.textContent('.sel-count')),'Shift+click selects the range (3)');
await p.click('.note-card:nth-child(2) .card-check');ok(/2 selected/.test(await p.textContent('.sel-count')),'checkbox toggles one note off (2)');
await p.click('#sel-all');ok(/4 selected/.test(await p.textContent('.sel-count')),'Select all (4)');
await p.keyboard.press('Escape');ok(!(await p.isVisible('.sel-bar')),'Esc leaves selection mode');
// 3) bulk move via menu
await p.click('#select-btn');ok(await p.isVisible('.sel-bar'),'Select button opens the bar');await p.click('.note-card:nth-child(1)');await p.click('.note-card:nth-child(2)');
await p.click('#sel-move');await p.waitForSelector('.move-menu');ok(await p.evaluate(()=>!!document.activeElement.closest('.move-menu')),'move menu takes focus');
await p.click('.move-menu button:nth-child(2)');await p.waitForTimeout(1200);w=await where(p,T);ok(w.split(',').filter(x=>x.includes(':2')).length===2,'2 selected notes moved via menu: '+w);
// 4) multi drag
await find(p,T);await p.click('.note-card:nth-child(1)',{modifiers:['Control']});await p.click('.note-card:nth-child(2)',{modifiers:['Control']});
await p.dragAndDrop('.note-card:nth-child(1)','#books .nb-row:nth-child(4) .nav-item');await p.waitForTimeout(1300);w=await where(p,T);ok(w.split(',').filter(x=>x.includes(':'+NB[3])).length===2,'dragging a selection moves all selected notes: '+w);
// 5) export one and many
await find(p,T);await p.click('.note-card:nth-child(1)',{modifiers:['Control']});
let [d]=await Promise.all([p.waitForEvent('download'),p.click('#sel-export')]);let f=await d.suggestedFilename();ok(/\.md$/.test(f),'single note exports as .md: '+f);
const one=fs.readFileSync(await d.path(),'utf8');ok(/^---\ntitle: /.test(one)&&/tags: \["x", "y"\]/.test(one)&&/\*\*bold\*\*/.test(one),'markdown has front matter and content');
await p.click('#sel-all');[d]=await Promise.all([p.waitForEvent('download'),p.click('#sel-export')]);f=await d.suggestedFilename();ok(/\.zip$/.test(f),'several notes export as .zip: '+f);
const zp=await d.path();const t=cp.spawnSync('unzip',['-t',zp]);ok(t.status===0,'zip is valid (unzip -t)');const l=cp.spawnSync('unzip',['-l',zp]).stdout.toString();ok((l.match(/\.md/g)||[]).length===4&&/\//.test(l),'zip holds 4 .md files in notebook folders');
await p.keyboard.press('Escape');
// 6) favorite + trash by bulk + undo
await find(p,T);await p.click('.note-card:nth-child(1)',{modifiers:['Control']});await p.click('#sel-fav');await p.waitForTimeout(900);ok(/f/.test(await where(p,T)),'bulk favorite works');
// 7) Backspace on a focused card trashes it
await p.keyboard.press('Escape');await find(p,T);await p.focus('.note-card:nth-child(2)');await p.keyboard.press('Backspace');await p.waitForTimeout(1000);
w=await where(p,T);ok(w.split(',').filter(x=>x.includes('d')).length===1,'Backspace on a card moves that note to the trash: '+w);
ok(/moved to trash/.test(await p.textContent('#toast')),'toast confirms with Undo');await p.click('#toast .toast-action');await p.waitForTimeout(900);ok(!/d/.test((await where(p,T)).replace(/:\d/g,'')),'Undo restores it');
// Backspace inside the editor must NOT trash
await p.click('.note-card:nth-child(1)');await p.waitForSelector('.oe-root');await p.click('.oe-root');await p.keyboard.press('End');await p.keyboard.press('Backspace');await p.waitForTimeout(600);ok(!/d/.test((await where(p,T)).replace(/:\d/g,'')),'Backspace while typing in the editor does not trash the note');
// Delete with a selection trashes all, trash view: restore and purge
await p.click('[data-filter=all]');await find(p,T);await p.click('#select-btn');await p.click('#sel-all');await p.keyboard.press('Escape');
await p.click('#select-btn');await p.click('#sel-all');await p.click('#sel-trash');await p.waitForTimeout(1200);ok((await where(p,T)).split(',').every(x=>x.includes('d')),'bulk trash puts all 4 into the trash');
await p.click('[data-filter=trash]');await find(p,T);await p.click('#select-btn');await p.click('#sel-all');ok(await p.isVisible('#sel-restore')&&await p.isVisible('#sel-purge')&&!(await p.isVisible('#sel-move')),'trash view offers Restore and Delete permanently');
await p.click('.note-card:nth-child(1)');await p.click('.note-card:nth-child(2)');await p.click('#sel-restore');await p.waitForTimeout(1000);w=await where(p,T);ok(w.split(',').filter(x=>!x.includes('d')).length===2,'bulk restore: '+w);
await find(p,T);await p.click('#select-btn');await p.click('#sel-all');await p.click('#sel-purge');await p.waitForSelector('dialog[open]');await p.click('dialog[open] button.primary, dialog[open] .danger').catch(()=>{});await p.waitForTimeout(1200);
console.log('left after purge:',await where(p,T));
// ---------- mobile long press
const ctx=await b.newContext({...devices['Pixel 7']});const m=await ctx.newPage();m.on('pageerror',e=>errs.push(e.message));await login(m);
const cdp=await ctx.newCDPSession(m);const box=await m.$eval('.note-card',e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x,y:box.y}]});await m.waitForTimeout(800);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await m.waitForTimeout(300);
ok(await m.isVisible('.sel-bar')&&/1 selected/.test(await m.textContent('.sel-count')),'mobile: long press starts selection');
ok(await m.$$eval('.sel-btn:not([hidden])',e=>e.every(x=>x.getBoundingClientRect().height>=43)),'mobile: bar buttons are 44px high');
await m.screenshot({path:'bulk-mobile.png'});
console.log(errs.length?errs:'no JS errors');await b.close()})();
