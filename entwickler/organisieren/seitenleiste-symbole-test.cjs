const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
for(const theme of ['light','dark']){const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(t=>localStorage.setItem('onota.theme',t),theme);
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');
await p.click('#side-toggle');await p.waitForTimeout(400);
console.log(theme,'sidebar width',await p.$eval('.sidebar',e=>Math.round(e.getBoundingClientRect().width)),'titles',await p.$$eval('.sidebar .nav-item[title]',e=>e.length));
await p.screenshot({path:`rail-${theme}.png`,clip:{x:0,y:0,width:520,height:800}});
if(theme==='light'){await p.click('.sidebar #dash-open');await p.waitForSelector('.dsum');await p.click('.sidebar [data-filter=all]');await p.waitForSelector('.note-card');console.log('nav works in rail');await p.click('#side-toggle');await p.waitForTimeout(300);console.log('expanded width',await p.$eval('.sidebar',e=>Math.round(e.getBoundingClientRect().width)))}}
console.log(errs.length?errs:'no JS errors');await b.close()})();
