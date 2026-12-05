const {chromium,devices}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const login=async p=>{await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(500)};
const active=p=>p.evaluate(()=>{const e=document.activeElement;return e?(e.id||e.className||e.tagName):'none'});
(async()=>{const b=await chromium.launch();const errs=[];
let p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();p.on('pageerror',e=>errs.push(e.message));await login(p);
// --- sort menu by keyboard
await p.focus('#sort-btn');await p.keyboard.press('Enter');await p.waitForSelector('.sort-menu');
ok(await p.evaluate(()=>document.activeElement.closest('.sort-menu')!==null),'sort menu: focus moves into the menu on open');
ok(await p.getAttribute('#sort-btn','aria-expanded')==='true','sort button aria-expanded=true while open');
await p.keyboard.press('ArrowDown');const a1=await p.evaluate(()=>document.activeElement.textContent);await p.keyboard.press('ArrowDown');const a2=await p.evaluate(()=>document.activeElement.textContent);ok(a1!==a2,'ArrowDown moves between items');
await p.keyboard.press('End');ok(/Reminder/.test(await p.evaluate(()=>document.activeElement.textContent)),'End jumps to last item');
await p.keyboard.press('Escape');await p.waitForTimeout(150);ok(!(await p.$('.sort-menu'))&&await active(p)==='sort-btn sort-btn'||await p.evaluate(()=>document.activeElement.id)==='sort-btn','Esc closes and returns focus to the sort button');
ok(await p.getAttribute('#sort-btn','aria-expanded')==='false','aria-expanded back to false');
await p.keyboard.press('Enter');await p.waitForSelector('.sort-menu');await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForTimeout(500);
ok(await p.evaluate(()=>document.activeElement.id)==='sort-btn','choosing an item returns focus to the button; label: '+(await p.textContent('#sort-btn')).trim());
await p.keyboard.press('Enter');await p.waitForSelector('.sort-menu');await p.keyboard.press('Tab');await p.waitForTimeout(150);ok(!(await p.$('.sort-menu')),'Tab closes the menu');
await p.click('#sort-btn');await p.click('.sort-menu button:first-child');
// --- sort only once
ok(!(await p.isVisible('.search-filters select[name=sort]')),'Filters panel no longer repeats the sort select');
await p.click('.search-filters>summary');await p.selectOption('.search-filters select[name=tag]','').catch(()=>{});await p.fill('.search-filters [name=tag]','x');await p.dispatchEvent('.search-filters [name=tag]','change');await p.waitForTimeout(500);
ok(await p.textContent('.search-filters .fcount')==='1','filter badge counts only real filters');
await p.fill('.search-filters [name=tag]','');await p.dispatchEvent('.search-filters [name=tag]','change');await p.waitForTimeout(300);
// --- notebook options menu keyboard
await p.hover('#books .nb-row:nth-child(1)');await p.focus('#books .nb-row:nth-child(1) .nb-more');await p.keyboard.press('Enter');await p.waitForSelector('.menu.pop');
ok(await p.evaluate(()=>!!document.activeElement.closest('.menu.pop')),'notebook options: focus enters the menu');await p.keyboard.press('Escape');await p.waitForTimeout(150);
ok(await p.evaluate(()=>document.activeElement.classList.contains('nb-more')),'notebook options: Esc returns focus to the dots button');
// --- roving tabindex
const tabs=await p.$$eval('.note-card',e=>e.filter(x=>x.tabIndex===0).length);ok(tabs===1,'note list has exactly one tab stop ('+tabs+')');
await p.focus('.note-card');await p.keyboard.press('ArrowDown');ok(await p.evaluate(()=>document.activeElement.classList.contains('note-card')&&document.activeElement!==document.querySelector('.note-card')),'ArrowDown moves to the next card');
await p.keyboard.press('Enter');await p.waitForTimeout(700);ok(await p.evaluate(()=>document.activeElement.id)==='edit-title','Enter on a card moves focus to the title');
// --- settings
await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.waitForSelector('#settings[open]');
ok(await p.evaluate(()=>{const s=document.getElementById('settings');return !!s.getAttribute('aria-labelledby')&&document.getElementById(s.getAttribute('aria-labelledby'))?.textContent==='Settings'}),'settings page has an accessible name');
ok(!(await p.$('#settings .eyebrow')),'eyebrow above the settings heading removed');
ok(await p.getAttribute('#settings-button','aria-current')==='page','profile button marked current while settings is open');
await p.keyboard.press('Escape');await p.waitForTimeout(300);ok(await p.evaluate(()=>document.activeElement.id)==='user-btn'||await p.evaluate(()=>!!document.activeElement.closest('#user-pop,.user-menu')),'closing settings returns focus to the opener: '+await active(p));
// --- rail picker
await p.click('#side-toggle');await p.focus('#rail-books');await p.keyboard.press('Enter');await p.waitForSelector('.rail-menu');
ok(await p.evaluate(()=>!!document.activeElement.closest('.rail-menu')),'rail picker: focus enters the menu');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForTimeout(500);
ok(await p.evaluate(()=>document.activeElement.id)==='rail-books','rail picker: focus back on the icon after choosing');
ok(await p.evaluate(()=>!!document.getElementById('rail-books').dataset.color),'rail icon takes the notebook color: '+await p.evaluate(()=>document.getElementById('rail-books').dataset.color));
await p.click('#side-toggle');
// --- dashboard
await p.click('#dash-open');await p.waitForSelector('.dsum');await p.waitForTimeout(500);
ok(!(await p.isVisible('.top-status')),'"Saved" is hidden on the dashboard');ok(!(await p.isVisible('#top-new')),'top-bar New note hidden while the sidebar is expanded');
const sp=await p.$$eval('.dgrid>.dbox',e=>e.map(x=>(x.querySelector('h2')?.textContent||'calm')+':'+[...x.classList].find(c=>/^c\d+$/.test(c)||c==='c12')));console.log('dashboard order:',sp.join(' | '));
ok(await p.evaluate(()=>{const d=document.getElementById('dashboard');return d.scrollHeight<=d.clientHeight+1}),'dashboard needs no scrolling on a desktop window');
await p.screenshot({path:'af-dash.png'});
// --- mobile
const ctx=await b.newContext({...devices['Pixel 7']});p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await login(p);
await p.tap('.note-card');await p.waitForTimeout(600);ok(await p.evaluate(()=>document.activeElement.id)==='editor','mobile: focus moves to the note on open');
await p.tap('#back-to-list');await p.waitForTimeout(600);ok(await p.evaluate(()=>document.activeElement.classList.contains('note-card')),'mobile: focus returns to the card on back');
const small=await p.evaluate(()=>['#sort-btn','.nb-more'].map(s=>{const e=document.querySelector(s);if(!e)return s+':none';const r=e.getBoundingClientRect();return s+':'+Math.round(r.height)}));console.log('touch heights',small.join(' '));
ok(await p.$eval('#sort-btn',e=>e.getBoundingClientRect().height>=43),'mobile: sort button is at least 44px high');
await p.tap('.dock [data-dock=settings]');await p.waitForSelector('#settings[open]');
ok(await p.$$eval('#settings .seg button',e=>e.every(x=>x.getBoundingClientRect().height>=43)),'mobile: theme buttons are at least 44px high');
await p.screenshot({path:'af-mobile-settings.png'});
console.log(errs.length?errs:'no JS errors');await b.close()})();
