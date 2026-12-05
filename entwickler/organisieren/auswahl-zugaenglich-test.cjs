const {chromium,devices}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const login=async p=>{await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(500)};
const T='SEL'+Date.now().toString().slice(-6);
const mk=p=>p.evaluate(async t=>{for(const l of ['A','B','C','D','E']){await api('create',{title:`${t}-${l}`,content:`body ${l}`,notebook_id:1})}},T);
const where=p=>p.evaluate(async t=>{const a=await api('list',undefined,{q:t,trash:'0'}),b=await api('list',undefined,{q:t,trash:'1'});return [...a.notes,...b.notes].map(n=>n.title.slice(-1)+':'+n.notebook_id+(Number(n.deleted)?'d':'')).sort().join(',')},T);
const find=async p=>{await p.fill('#search',T);await p.waitForTimeout(900)};
(async()=>{const b=await chromium.launch();const errs=[];
let p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();p.on('pageerror',e=>errs.push(e.message));await login(p);await mk(p);await p.click('[data-filter=all]');await find(p);
// list does not move
const y0=await p.$eval('.note-card',e=>Math.round(e.getBoundingClientRect().top));
await p.click('.note-card:nth-child(1)',{modifiers:['Control']});await p.waitForTimeout(300);
const y1=await p.$eval('.note-card',e=>Math.round(e.getBoundingClientRect().top));ok(y0===y1,'entering selection does not move the list ('+y0+' → '+y1+')');
console.log('DBG',await p.evaluate(()=>[...document.querySelectorAll('.note-card')].slice(0,3).map(c=>c.getAttribute('aria-pressed')+'/'+c.classList.contains('is-sel')).join(' ')));ok(await p.evaluate(()=>document.querySelector('.note-card').getAttribute('aria-pressed'))==='true','selected card exposes aria-pressed=true');
ok(await p.evaluate(()=>document.querySelector('.note-card:nth-child(2)').getAttribute('aria-pressed'))==='false','other cards aria-pressed=false in selection mode');
ok(!(await p.$('.card-check[role]')),'the decorative checkbox span has no role (no nested interactive content)');
ok(await p.$$eval('.sel-acts .sel-btn:not([hidden]) .sel-l',e=>e.every(x=>x.offsetParent!==null&&x.textContent.trim().length>1)),'action buttons show text labels');
ok(await p.evaluate(()=>{const b=document.querySelector('.sel-bar').getBoundingClientRect(),h=document.querySelector('.page-heading').getBoundingClientRect();return b.height>=h.height-4}),'bar covers the heading area');
// toolbar arrows
await p.click('.note-card:nth-child(2)');await p.focus('#sel-close');await p.keyboard.press('ArrowRight');const f1=await p.evaluate(()=>document.activeElement.id);await p.keyboard.press('End');const f2=await p.evaluate(()=>document.activeElement.id);
ok(f1&&f1!=='sel-close'&&f2.startsWith('sel-'),'toolbar: ArrowRight/End move between buttons ('+f1+' → '+f2+')');
ok(await p.$$eval('.sel-bar .sel-btn',e=>e.filter(x=>!x.hidden&&x.tabIndex===0).length)===1,'toolbar has one tab stop');
// trash by bar: focus returns to a card, Ctrl+Z undoes
await p.click('#sel-trash');await p.waitForTimeout(1200);
ok(await p.evaluate(()=>document.activeElement.classList.contains('note-card')||document.activeElement.id==='select-btn'),'focus lands on a card after a bulk action: '+await p.evaluate(()=>document.activeElement.id||document.activeElement.className));
ok(/\(Ctrl\+Z\)/.test(await p.textContent('#toast')),'toast mentions Ctrl+Z');
let w=await where(p);ok(w.split(',').filter(x=>x.endsWith('d')).length===2,'2 notes trashed: '+w);
await p.keyboard.press('Control+z');await p.waitForTimeout(1200);w=await where(p);ok(!/d/.test(w.replace(/:\d/g,'')),'Ctrl+Z restores them: '+w);
// Delete with more than 3 selected asks first
await p.keyboard.press('Escape');await find(p);await p.focus('.note-card');await p.keyboard.press('Control+a');await p.keyboard.press('Delete');await p.waitForSelector('dialog[open]',{timeout:3000}).then(()=>ok(true,'Delete with 5 selected asks for confirmation')).catch(()=>ok(false,'Delete with 5 selected asks for confirmation'));
ok(!/d/.test((await where(p)).replace(/:\d/g,'')),'nothing trashed before confirming');
await p.keyboard.press('Escape').catch(()=>{});await p.evaluate(()=>{const d=document.querySelector('dialog[open]');if(d)d.close()});await p.waitForTimeout(300);
// single Backspace still works without confirmation
await p.keyboard.press('Escape');await find(p);await p.focus('.note-card:nth-child(1)');await p.keyboard.press('Backspace');await p.waitForTimeout(1000);ok((await where(p)).split(',').filter(x=>x.endsWith('d')).length===1,'Backspace on a single card trashes without a dialog');
await p.keyboard.press('Control+z');await p.waitForTimeout(900);
// Select button
ok((await p.textContent('#select-btn')).trim()==='Select'||await p.$eval('#select-btn',e=>getComputedStyle(e.querySelector('.sl')).display==='none'),'Select button has a text label (or hides it only in a narrow column)');
await p.screenshot({path:'sel2-desk.png',clip:{x:244,y:0,width:520,height:420}});
// Move menu
await p.click('.note-card:nth-child(1)',{modifiers:['Control']});await p.click('#sel-move');await p.waitForSelector('.move-menu');console.log('DBG2',await p.evaluate(()=>[...document.querySelectorAll('.move-menu button')].map(b=>b.className+':'+b.textContent).join(' | ')),await p.evaluate(()=>[...new Set(notes.filter(n=>document.querySelector('.note-card.is-sel')&&true).map(n=>n.notebook_id))].join()));ok(await p.evaluate(()=>!!document.querySelector('.move-menu button.on')),'Move menu marks the current notebook');
await p.screenshot({path:'sel2-move.png',clip:{x:244,y:0,width:520,height:420}});await p.keyboard.press('Escape');
// sort menu check mark
await p.keyboard.press('Escape');await p.click('#sort-btn');await p.waitForSelector('.sort-menu');ok(await p.$eval('.sort-menu button[aria-checked=true]','e=>getComputedStyle(e,"::before").content')!=='none','sort menu shows a check on the active row');await p.keyboard.press('Escape');
// cleanup
await p.click('#select-btn').catch(()=>{});await p.click('#sel-all');await p.click('#sel-trash');await p.waitForTimeout(900);await p.click('[data-filter=trash]');await find(p);await p.click('#select-btn');await p.click('#sel-all');
ok(await p.isVisible('#sel-purge')&&/Delete forever/.test(await p.textContent('#sel-purge'))&&/Restore/.test(await p.textContent('#sel-restore')),'trash view shows labeled Restore and Delete forever');
await p.screenshot({path:'sel2-trash.png',clip:{x:244,y:0,width:520,height:300}});
await p.click('#sel-purge');await p.waitForSelector('dialog[open]');await p.click('dialog[open] button.primary, dialog[open] .danger').catch(()=>{});await p.waitForTimeout(1200);
// ---- mobile
const m=await (await b.newContext({...devices['Pixel 7']})).newPage();m.on('pageerror',e=>errs.push(e.message));await login(m);
ok(await m.$eval('#select-btn',e=>e.parentNode.classList.contains('list-meta')),'mobile: Select sits in the count row');
await m.tap('#select-btn');await m.waitForTimeout(300);await m.tap('.note-card:nth-child(1)');await m.waitForTimeout(300);
ok(await m.$$eval('.sel-bar .sel-btn:not([hidden])',e=>e.every(x=>{const r=x.getBoundingClientRect();return r.height>=43&&r.width>=43})),'mobile: bar buttons are at least 44x44');
await m.screenshot({path:'sel2-mobile.png',clip:{x:0,y:0,width:412,height:520}});
console.log(errs.length?errs:'no JS errors');await b.close()})();
