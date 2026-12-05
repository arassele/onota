const {chromium,devices}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const login=async p=>{await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(500)};
const T='R7'+Date.now().toString().slice(-6);
(async()=>{const b=await chromium.launch();const errs=[];
let p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();p.on('pageerror',e=>errs.push(e.message));await login(p);
await p.evaluate(async t=>{for(const l of ['A','B','C','D'])await api('create',{title:`${t}-${l}`,content:'x',notebook_id:1})},T);
await p.fill('#search',T);await p.waitForTimeout(900);
// toolbar arrows skip disabled buttons
await p.click('#select-btn');await p.focus('#sel-close');await p.keyboard.press('ArrowRight');const a1=await p.evaluate(()=>document.activeElement.id);await p.keyboard.press('ArrowRight');const a2=await p.evaluate(()=>document.activeElement.id);
ok(a1==='sel-all'&&a2==='sel-close','toolbar arrows skip disabled buttons and wrap ('+a1+' → '+a2+')');
// confirm focuses Cancel
await p.keyboard.press('Escape');await p.focus('.note-card');await p.keyboard.press('Control+a');await p.keyboard.press('Delete');await p.waitForSelector('dialog[open]');
ok(await p.evaluate(()=>/Cancel/.test(document.activeElement.textContent)),'danger confirm opens with focus on Cancel');await p.keyboard.press('Escape');await p.waitForTimeout(200);
// 200% text
await p.keyboard.press('Escape');await p.evaluate(()=>{document.documentElement.style.fontSize='200%'});await p.click('.note-card:nth-child(1)',{modifiers:['Control']});await p.waitForTimeout(400);
const z=await p.evaluate(()=>{const bs=[...document.querySelectorAll('.sel-bar .sel-btn:not([hidden])')];const clipped=bs.filter(b=>b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1).map(b=>b.id);const c=document.querySelector('.sel-count');return{clipped,countClipped:c.scrollWidth>c.clientWidth+1,rows:new Set(bs.map(b=>Math.round(b.getBoundingClientRect().top))).size}});
ok(z.clipped.length===0&&!z.countClipped,'200% text: no clipped labels in the selection bar '+JSON.stringify(z));
await p.screenshot({path:'r7-zoom-desk.png',clip:{x:244,y:0,width:520,height:700}});
await p.evaluate(()=>{document.documentElement.style.fontSize=''});await p.keyboard.press('Escape');
// settings inert
await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.waitForSelector('#settings[open]');
ok(await p.evaluate(()=>document.querySelector('.main').inert===true),'.main is inert while settings is open');
await p.keyboard.press('Escape');await p.waitForTimeout(300);ok(await p.evaluate(()=>document.querySelector('.main').inert===false)&&await p.evaluate(()=>document.activeElement.id)==='user-btn','inert removed and focus returned on close');
// dashboard focus on header links
await p.click('#dash-open');await p.waitForSelector('.dsum');await p.waitForTimeout(600);await p.focus('.dsum-link');
await p.evaluate(()=>{window.dispatchEvent(new Event('onota-books'));window.dispatchEvent(new Event('onota-reminders'))});await p.waitForTimeout(900);
ok(await p.evaluate(()=>document.activeElement.classList.contains('dsum-link')),'dashboard keeps focus on a summary link when events arrive');
await p.focus('.dash-actions .primary');await p.evaluate(()=>window.dispatchEvent(new Event('onota-books')));await p.waitForTimeout(700);ok(await p.evaluate(()=>!!document.activeElement.closest('.dash-actions')),'dashboard keeps focus on the header buttons');
// colour menu: grid arrows and haspopup
await p.click('[data-filter=all]');await p.waitForTimeout(500);await p.hover('#books .nb-row:nth-child(1)');await p.focus('#books .nb-row:nth-child(1) .nb-more');await p.keyboard.press('Enter');await p.waitForSelector('.menu.pop');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForSelector('.swatches');
const idx0=await p.evaluate(()=>[...document.querySelectorAll('.swatches .sw')].indexOf(document.activeElement));await p.keyboard.press('ArrowDown');const idx1=await p.evaluate(()=>[...document.querySelectorAll('.swatches .sw')].indexOf(document.activeElement));
ok(idx1-idx0===5||idx1===8,'swatch grid: ArrowDown moves one row ('+idx0+' → '+idx1+')');
ok(await p.evaluate(()=>document.querySelector('#books .nb-row .nb-more').getAttribute('aria-haspopup'))==='listbox','colour menu trigger announces a listbox');await p.keyboard.press('Escape');
// layout.js polling gone, crumb still follows the open note
ok(await p.evaluate(async()=>{const t=await (await fetch('assets/layout.js')).text();return !/setInterval\(sync/.test(t)}),'layout.js no longer polls');
await p.fill('#search',T);await p.waitForTimeout(900);await p.click('.note-card:nth-child(2)');await p.waitForSelector('.oe-root');await p.waitForTimeout(500);
const t1=await p.inputValue('#edit-title');ok((await p.textContent('#crumb-b')).trim()===t1,'breadcrumb shows the open note ('+t1+')');
await p.click('.note-card:nth-child(3)');await p.waitForTimeout(700);const t2=await p.inputValue('#edit-title');ok(t1!==t2&&(await p.textContent('#crumb-b')).trim()===t2,'breadcrumb follows when switching notes ('+t2+')');
ok(await p.evaluate(()=>document.querySelector('.sidebar').getAttribute('aria-label')==='Views and notebooks'),'sidebar landmark has a name');
// ---- cleanup
await p.fill('#search',T);await p.waitForTimeout(900);await p.click('#select-btn');await p.click('#sel-all');await p.click('#sel-trash');await p.waitForTimeout(900);await p.click('[data-filter=trash]');await p.fill('#search',T);await p.waitForTimeout(900);await p.click('#select-btn');await p.click('#sel-all');await p.click('#sel-purge');await p.waitForSelector('dialog[open]');await p.click('dialog[open] button.primary').catch(()=>{});await p.waitForTimeout(900);
// ---- phone
const m=await (await b.newContext({...devices['Pixel 7']})).newPage();m.on('pageerror',e=>errs.push(e.message));await login(m);
await m.tap('#select-btn');await m.tap('.note-card:nth-child(1)');await m.waitForTimeout(500);
const ov=await m.evaluate(()=>{const bar=document.querySelector('.sel-bar').getBoundingClientRect(),mt=document.querySelector('.list-meta').getBoundingClientRect();return{barBottom:Math.round(bar.bottom),metaTop:Math.round(mt.top)}});ok(ov.barBottom<=ov.metaTop+1,'phone: bar does not cover the list meta row '+JSON.stringify(ov));
ok(await m.evaluate(()=>{const k=document.querySelector('.card-check'),r=k.getBoundingClientRect(),h=getComputedStyle(k,'::before');return r.width>=26&&getComputedStyle(k).display==='block'}),'phone: checkbox visible in selection mode with an enlarged hit area');
await m.tap('#sel-close');await m.waitForTimeout(300);
const stray=await m.evaluate(()=>{const c=document.querySelector('.note-card'),r=c.getBoundingClientRect();return{x:r.right-12,y:r.top+14}});await m.touchscreen.tap(stray.x,stray.y);await m.waitForTimeout(600);
ok(await m.evaluate(()=>document.getElementById('workspace').classList.contains('editing')&&!document.querySelector('.sel-bar:not([hidden])')),'phone: tapping the top-right corner opens the note instead of selecting');
await m.tap('#back-to-list');await m.waitForTimeout(500);
const small=await m.evaluate(()=>[...document.querySelectorAll('.dsum-link,.dbox .link-action')].length);
await m.tap('#dash-open');await m.waitForSelector('.dsum');await m.waitForTimeout(500);
ok(await m.$$eval('.dsum-link',e=>e.every(x=>x.getBoundingClientRect().height>=43)),'phone: dashboard summary links are 44px high');
// ---- touch tablet
const tab=await (await b.newContext({viewport:{width:1024,height:768},hasTouch:true,isMobile:true})).newPage();tab.on('pageerror',e=>errs.push(e.message));await login(tab);
const tm=await tab.evaluate(()=>({coarse:matchMedia('(pointer:coarse)').matches,nav:Math.round(document.querySelector('.sidebar .nav-item').getBoundingClientRect().height),nb:Math.round(document.getElementById('new-book').getBoundingClientRect().height),tog:Math.round(document.getElementById('side-toggle').getBoundingClientRect().height)}));
ok(tm.coarse&&tm.nav>=44&&tm.nb>=44&&tm.tog>=44,'touch tablet: sidebar rows and toggles are at least 44px '+JSON.stringify(tm));
console.log(errs.length?errs:'no JS errors');await b.close()})();
