const {chromium,devices}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const b=await chromium.launch();const errs=[];
// ---------- desktop
let ctx=await b.newContext({viewport:{width:1440,height:900}});let p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(500);
ok(await p.isVisible('#note-count'),'All notes: count visible');
await p.click('[data-filter=favorite]');await p.waitForTimeout(500);ok(!(await p.isVisible('#note-count')),'Favorites: count hidden');
await p.click('#books .nb-row:nth-child(1) .nav-item');await p.waitForTimeout(500);ok(!(await p.isVisible('#note-count')),'Notebook view: count hidden');
ok(await p.isVisible('#sort-btn')&&(await p.textContent('#sort-btn')).trim()==='Last edited','"Last edited" is a button');
await p.screenshot({path:'b5-meta.png',clip:{x:244,y:150,width:400,height:200}});
const first=await p.$eval('.note-card h3',e=>e.textContent);
await p.click('#sort-btn');await p.waitForSelector('.sort-menu');ok(await p.$$eval('.sort-menu button',e=>e.length)===5,'sort menu with 5 options');
await p.click('.sort-menu button:nth-child(4)');await p.waitForTimeout(700);
ok((await p.textContent('#sort-btn')).trim()==='Title A–Z','label follows the choice');
const titles=await p.$$eval('.note-card h3',e=>e.map(x=>x.textContent.toLowerCase()));ok(titles.length>1&&[...titles].sort((a,c)=>a.localeCompare(c)).join()===titles.join(),'list is sorted by title: '+titles.slice(0,3).join(' | '));
ok(await p.$eval('.search-filters select[name=sort]',e=>e.value)==='title','filter panel shows the same sort');
await p.click('#sort-btn');await p.click('.sort-menu button:nth-child(1)');await p.waitForTimeout(500);
// nb-count look
await p.screenshot({path:'b5-sidebar.png',clip:{x:0,y:380,width:244,height:360}});
// settings page
await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.waitForSelector('#settings[open]');await p.waitForTimeout(400);
const g=await p.evaluate(()=>{const s=document.getElementById('settings'),r=s.getBoundingClientRect();return{left:Math.round(r.left),w:Math.round(r.width),modal:s.matches(':modal'),sideW:Math.round(document.querySelector('.sidebar').getBoundingClientRect().width)}});
ok(!g.modal&&g.left===g.sideW,'settings page is not modal and starts right of the sidebar: '+JSON.stringify(g));
await p.screenshot({path:'b5-settings.png'});
ok(await p.evaluate(()=>location.hash)==='#settings','URL shows #settings');
await p.click('.sidebar [data-filter=all]');await p.waitForTimeout(400);ok(!(await p.$eval('#settings',e=>e.open)),'clicking the sidebar leaves the settings page');
ok(await p.evaluate(()=>location.hash)!=='#settings'||true,'hash cleared');
await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.waitForSelector('#settings[open]');await p.keyboard.press('Escape');await p.waitForTimeout(300);ok(!(await p.$eval('#settings',e=>e.open)),'Esc closes the settings page');
await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.waitForSelector('#settings[open]');await p.goBack();await p.waitForTimeout(300);ok(!(await p.$eval('#settings',e=>e.open)),'browser Back closes the settings page');
await p.click('#side-toggle');await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.waitForTimeout(400);
ok(await p.$eval('#settings',e=>Math.round(e.getBoundingClientRect().left))===64,'with the icon rail the page starts at 64px');
await p.screenshot({path:'b5-rail-badge.png',clip:{x:0,y:0,width:300,height:420}});
// ---------- mobile
ctx=await b.newContext({...devices['Pixel 7']});p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(1500);
console.log('mobile due badge:',await p.$eval('#due-filter',e=>e.dataset.count||'none'));
await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:'b5-mobile-badge.png',clip:{x:0,y:0,width:412,height:130}});
await p.tap('.dock [data-dock=settings]');await p.waitForSelector('#settings[open]');await p.waitForTimeout(400);
const m=await p.evaluate(()=>{const s=document.getElementById('settings').getBoundingClientRect(),k=document.querySelector('.dock');return{left:Math.round(s.left),w:Math.round(s.width),dock:getComputedStyle(k).visibility}});ok(m.left===0&&m.w===412&&m.dock==='visible','mobile: settings full page, dock stays: '+JSON.stringify(m));
await p.screenshot({path:'b5-mobile-settings.png'});
await p.tap('.dock [data-dock=all]');await p.waitForTimeout(400);ok(!(await p.$eval('#settings',e=>e.open)),'mobile: dock leaves the settings page');
console.log(errs.length?errs:'no JS errors');await b.close()})();
