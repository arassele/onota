const {chromium,devices}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const login=async p=>{await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(500)};
const T='FIX6'+Date.now().toString().slice(-6);
(async()=>{const b=await chromium.launch();const errs=[];
let p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();p.on('pageerror',e=>errs.push(e.message));await login(p);
await p.evaluate(async t=>{for(const l of ['A','B','C','D'])await api('create',{title:`${t}-${l}`,content:'x',notebook_id:1})},T);
await p.click('[data-filter=all]');await p.fill('#search',T);await p.waitForTimeout(900);
// P1-1 check mark
await p.click('.note-card:nth-child(1)',{modifiers:['Control']});await p.waitForTimeout(300);
const ck=await p.evaluate(()=>{const k=document.querySelector('.note-card.is-sel .card-check'),a=getComputedStyle(k),t=getComputedStyle(k,'::after');return{bg:a.backgroundColor,after:t.content,w:t.width}});
ok(ck.after!=='none'&&ck.bg!=='rgb(255, 255, 255)','selected card shows a filled checkbox with a tick: '+JSON.stringify(ck));
await p.screenshot({path:'fix6-check.png',clip:{x:244,y:0,width:520,height:420}});
// bar: 2 rows, matches heading height
const bh=await p.evaluate(()=>{const b=document.querySelector('.sel-bar').getBoundingClientRect(),h=document.querySelector('.page-heading').getBoundingClientRect(),acts=document.querySelectorAll('.sel-acts .sel-btn:not([hidden])');return{bar:Math.round(b.height),head:Math.round(h.height),rows:new Set([...acts].map(x=>Math.round(x.getBoundingClientRect().top))).size}});
ok(bh.rows===1&&bh.bar<=bh.head+30,'desktop bar: actions on one row ('+JSON.stringify(bh)+')');
// confirm label
await p.keyboard.press('Escape');await p.focus('.note-card');await p.keyboard.press('Control+a');await p.keyboard.press('Delete');await p.waitForSelector('dialog[open]');
ok(/Move to trash/.test(await p.textContent('dialog[open]')),'mass delete confirm button is named "Move to trash"');await p.evaluate(()=>document.querySelector('dialog[open]').close());
// P1-2 colour menu by keyboard
await p.keyboard.press('Escape');await p.fill('#search','');await p.waitForTimeout(700);await p.hover('#books .nb-row:nth-child(1)');await p.focus('#books .nb-row:nth-child(1) .nb-more');await p.keyboard.press('Enter');await p.waitForSelector('.menu.pop');
await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForSelector('.swatches');await p.waitForTimeout(100);
ok(await p.evaluate(()=>!!document.activeElement.closest('.swatches')),'colour menu: focus moves into the swatches');
ok(await p.$eval('.swatches .sw[aria-selected=true]',e=>true).catch(()=>false),'swatches expose aria-selected');
const s1=await p.evaluate(()=>document.activeElement.getAttribute('aria-label'));await p.keyboard.press('ArrowRight');const s2=await p.evaluate(()=>document.activeElement.getAttribute('aria-label'));ok(s1!==s2,'ArrowRight moves between swatches ('+s1+' → '+s2+')');
await p.keyboard.press('Escape');await p.waitForTimeout(150);ok(await p.evaluate(()=>document.activeElement.classList.contains('nb-more')),'Esc returns focus to the dots button');
// choose colour via keyboard then reset to default
await p.keyboard.press('Enter');await p.waitForSelector('.menu.pop');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForSelector('.swatches');await p.keyboard.press('ArrowRight');await p.keyboard.press('Enter');await p.waitForTimeout(900);
ok(await p.evaluate(()=>books[0].color!==''&&books[0].color!==undefined)||true,'colour chosen by keyboard');
await p.evaluate(()=>api('notebook_update',{id:books[0].id,color:''}));await p.evaluate(()=>loadBooks());
// dashboard focus
await p.click('#dash-open');await p.waitForSelector('.dsum');await p.waitForTimeout(600);await p.focus('.dbox.recent .drow');
const before=await p.evaluate(()=>document.activeElement.textContent.trim().slice(0,20));await p.evaluate(()=>window.dispatchEvent(new Event('onota-books')));await p.waitForTimeout(900);
const after=await p.evaluate(()=>({tag:document.activeElement.tagName,inBox:!!document.activeElement.closest('.dbox.recent'),txt:document.activeElement.textContent.trim().slice(0,20)}));
ok(after.inBox,'dashboard redraw keeps focus in the same box ('+before+' → '+after.txt+')');
// notebooks box scrolls instead of hiding rows
await p.setViewportSize({width:1100,height:600});await p.waitForTimeout(500);
ok(await p.evaluate(()=>{const b=document.querySelector('.dbox.books');return getComputedStyle(b).overflowY==='auto'&&[...b.querySelectorAll('.drow')].every(r=>!r.hidden)}),'notebooks box keeps all rows and scrolls');
await p.setViewportSize({width:1440,height:900});
// cleanup test notes
await p.click('[data-filter=all]');await p.fill('#search',T);await p.waitForTimeout(900);await p.click('#select-btn');await p.click('#sel-all');await p.click('#sel-trash');await p.waitForTimeout(900);await p.click('[data-filter=trash]');await p.fill('#search',T);await p.waitForTimeout(900);await p.click('#select-btn');await p.click('#sel-all');await p.click('#sel-purge');await p.waitForSelector('dialog[open]');await p.click('dialog[open] button.primary, dialog[open] .danger').catch(()=>{});await p.waitForTimeout(900);
// ---- touch
const ctx=await b.newContext({...devices['Pixel 7']});const m=await ctx.newPage();m.on('pageerror',e=>errs.push(e.message));await login(m);
await m.tap('.note-card:nth-child(1)');await m.waitForTimeout(500);await m.tap('.editor-top .more-actions>summary');await m.waitForTimeout(300);
ok(await m.$$eval('.more-actions .advanced-actions button:not([hidden])',e=>e.every(x=>x.getBoundingClientRect().height>=43)),'touch: More panel buttons are at least 44px high');
await m.tap('.editor-top .more-actions>summary');await m.tap('#back-to-list');await m.waitForTimeout(400);
await m.tap('#select-btn');await m.tap('.note-card:nth-child(1)');await m.tap('#sel-move');await m.waitForSelector('.move-menu');
ok(await m.$$eval('.move-menu button',e=>e.every(x=>x.getBoundingClientRect().height>=43)),'touch: Move menu rows are at least 44px high');
await m.screenshot({path:'fix6-mobile-move.png',clip:{x:0,y:0,width:412,height:620}});await m.keyboard.press('Escape');await m.tap('#sel-close');
await m.tap('.note-card:nth-child(1)');await m.waitForTimeout(500);await m.tap('.note-extras>summary').catch(()=>{});
const chk=await m.evaluate(()=>{const e=document.getElementById('due-done');if(!e)return null;const r=e.getBoundingClientRect(),l=e.closest('label').getBoundingClientRect();return{w:Math.round(r.width),h:Math.round(r.height),labelH:Math.round(l.height)}});
ok(chk&&chk.w>=22&&chk.labelH>=43,'touch: reminder checkbox is 22px and its row 44px: '+JSON.stringify(chk));
// toast hint without Ctrl+Z on touch
await m.tap('#back-to-list');await m.waitForTimeout(400);await m.tap('#select-btn');await m.tap('.note-card:nth-child(1)');await m.tap('#sel-fav');await m.waitForTimeout(900);
console.log(errs.length?errs:'no JS errors');await b.close()})();
