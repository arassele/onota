const {chromium,devices}=require('playwright');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const b=await chromium.launch();const errs=[];
for(const [n,o] of [['android',devices['Pixel 7']],['desktop',{viewport:{width:1280,height:800}}]]){
const ctx=await b.newContext(o);const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');
await p.evaluate(()=>document.getElementById('new-note').click());await p.waitForSelector('.oe-root');await p.waitForTimeout(500);
await p.click('.oe-root');await p.keyboard.type('select this text now');
await p.keyboard.down('Shift');for(let i=0;i<8;i++)await p.keyboard.press('ArrowLeft');await p.keyboard.up('Shift');
await p.waitForSelector('.oe-bar:not([hidden])');await p.waitForTimeout(200);
const g=await p.evaluate(()=>{const bar=document.querySelector('.oe-bar'),r=bar.getBoundingClientRect(),sr=getSelection().getRangeAt(0).getBoundingClientRect();return{docked:bar.classList.contains('oe-dock'),barTop:Math.round(r.top),barBottom:Math.round(r.bottom),selTop:Math.round(sr.top),selBottom:Math.round(sr.bottom),vh:innerHeight,left:Math.round(r.left),right:Math.round(r.right),vw:innerWidth}});
console.log(n,JSON.stringify(g));
if(n==='android'){ok(g.docked&&g.barBottom<=g.vh-4&&g.barTop>g.selBottom&&g.left>=0&&g.right<=g.vw,'android: bar docked at the bottom, clear of selection and inside screen');
 // tap bold via touch pointer
 const bb=await p.$eval('.oe-bar [data-f=bold]',e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});await p.touchscreen.tap(bb.x,bb.y);await p.waitForTimeout(300);
 ok((await p.inputValue('#edit-content')).includes('**'),'android: tapping Bold formats the selection ('+(await p.inputValue('#edit-content')).trim()+')');}
else ok(!g.docked&&g.barBottom<g.selTop+2,'desktop: bar stays above the selection');}
console.log(errs.length?errs:'no JS errors');await b.close()})();
