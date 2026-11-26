const {chromium,devices}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['iPhone 13']});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');
ok(!(await p.isVisible('.nb-more')),'no dots before a notebook is selected');
await p.tap('#books .nb-row:nth-child(2) .nav-item');await p.waitForTimeout(600);
ok(await p.isVisible('#books .nb-row .nav-item.active + .nb-more'),'dots button visible on active notebook');
await p.tap('#books .nb-row .nav-item.active + .nb-more');await p.waitForSelector('.menu.pop');
ok((await p.$$eval('.menu.pop button',e=>e.map(x=>x.textContent.trim()))).join()==='Rename …,Change color …,Delete …','tap on dots opens menu');
await p.screenshot({path:'mob2.png'});
await p.mouse.click(5,300);await p.waitForTimeout(300);
// long press on another notebook via touch events
const box=await p.$eval('#books .nb-row:nth-child(3) .nav-item',e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
const cdp=await ctx.newCDPSession(p);
await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x,y:box.y}]});await p.waitForTimeout(800);
ok(await p.$('.menu.pop')!==null,'long press opens menu');
await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300);
ok(await p.$eval('#books .nb-row:nth-child(2) .nav-item',e=>e.classList.contains('active')),'long press did not change selected notebook');
console.log(errs.length?errs:'no JS errors');await b.close()})();
