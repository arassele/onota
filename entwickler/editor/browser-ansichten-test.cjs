const {chromium,devices}=require('playwright');
const DOC=require('fs').readFileSync(__dirname+'/doc.md','utf8');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const b=await chromium.launch();
async function login(ctx){const p=await ctx.newPage();await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');return p;}
// Handy hell
const m=await b.newContext({...devices['iPhone 13']});const mp=await login(m);
await mp.click('.dock-new');await mp.waitForSelector('.oe-root');await mp.waitForTimeout(600);
await mp.fill('#edit-title','Handy');await mp.click('.oe-source-toggle');await mp.fill('#edit-content',DOC);await mp.click('.oe-source-toggle');await mp.waitForTimeout(300);
await mp.evaluate(()=>window.scrollTo(0,0));await mp.screenshot({path:'ev-mob.png'});
await mp.evaluate(()=>{const b=[...document.querySelectorAll('.oe-root>.oe-b')].pop();b.scrollIntoView();const r=document.createRange();r.selectNodeContents(b);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r);document.querySelector('.oe-root').focus();});await mp.keyboard.type(' mobil.');await mp.waitForTimeout(300);
ok((await mp.inputValue('#edit-content')).endsWith('mobil.'),'Handy: Tippen funktioniert');
await mp.evaluate(()=>document.querySelector('.oe-b[data-t="task"]').scrollIntoView({block:'center'}));await mp.waitForTimeout(200);const box=await mp.$eval('.oe-b[data-t="task"]',e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y}});
await mp.touchscreen.tap(box.x+10,box.y+14);await mp.waitForTimeout(200);
ok((await mp.inputValue('#edit-content')).includes('- [ ] Reisepass'),'Handy: Antippen des Kästchens schaltet um');
// Dunkel
const d=await b.newContext({viewport:{width:1440,height:900},colorScheme:'dark'});const dp=await login(d);
await dp.click('.note-card:has-text("Handy")');await dp.waitForSelector('.oe-root');await dp.waitForTimeout(800);await dp.screenshot({path:'ev-dark.png'});
// Papierkorb = nur lesen
const p=await login(await b.newContext({viewport:{width:1440,height:900}}));
await p.click('[data-filter="trash"]');await p.waitForTimeout(800);
if(!(await p.$('.note-card'))){await p.click('[data-filter="all"]');await p.click('.note-card');await p.waitForSelector('.oe-root');await p.waitForTimeout(500);await p.evaluate(()=>document.getElementById('trash-note').click());await p.waitForTimeout(1200);await p.click('[data-filter="trash"]');await p.waitForTimeout(800);}
await p.click('.note-card');await p.waitForSelector('.oe-root');await p.waitForTimeout(800);
const trashed=await p.$eval('.oe-root',e=>e.contentEditable);ok(trashed==='false'&&await p.$eval('#editor',e=>e.classList.contains('in-trash')),'Papierkorb: Editor ist schreibgeschützt');
await p.screenshot({path:'ev-trash.png'});
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
