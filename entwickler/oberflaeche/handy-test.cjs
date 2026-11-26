const {chromium,devices}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const b=await chromium.launch();const errs=[];
for(const scheme of ['light','dark']){
const ctx=await b.newContext({...devices['iPhone 13'],colorScheme:scheme});const p=await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(500);
await p.screenshot({path:'p1m-list-'+scheme+'.png'});
await p.click('.note-card');await p.waitForSelector('.oe-root');await p.waitForTimeout(700);
await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:'p1m-ed-'+scheme+'.png'});
if(scheme==='light'){await p.click('.editor-top .more-actions>summary');ok(await p.isVisible('.editor-top .advanced-actions'),'Handy: More-Menü öffnet');await p.screenshot({path:'p1m-more.png'});await p.keyboard.press('Escape');}
ok(!(await p.isVisible('#side-toggle')),'Handy: keine Desktop-Leiste');
}
console.log(errs.length?'FEHLER '+errs.join('|'):'Keine JS-Fehler');
await b.close()})();
