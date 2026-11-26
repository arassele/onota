const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
for(const [n,o,cs] of [['light',devices['Pixel 7'],'light'],['dark',devices['Pixel 7'],'dark'],['desktop',{viewport:{width:1280,height:800}},'light']]){
const ctx=await b.newContext({...o,colorScheme:cs});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(t=>localStorage.setItem('onota.theme',t),cs);
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(500);
await p.evaluate(()=>scrollTo(0,0));
if(n!=='desktop'){await p.screenshot({path:'top-'+n+'.png',clip:{x:0,y:0,width:412,height:560}});
 await p.screenshot({path:'dock-'+n+'.png',clip:{x:0,y:700,width:412,height:139}});
 await p.tap('.lb-btn[aria-label=Filters]');await p.waitForTimeout(300);console.log(n,'filters open:',await p.$eval('.search-filters',e=>e.open),'btn on:',await p.$eval('.lb-btn[aria-label=Filters]',e=>e.classList.contains('on')));
 await p.tap('.lb-btn[aria-label=Tools]');await p.waitForTimeout(300);console.log(n,'tools open:',await p.$eval('.list-tools',e=>e.open));
 if(n==='light')await p.screenshot({path:'top-open.png',clip:{x:0,y:0,width:412,height:700}});
}else{console.log('desktop lb-btn visible:',await p.isVisible('.lb-btn'),'search visible:',await p.isVisible('.list-bar .search'),'summaries visible:',await p.isVisible('.list-tools>summary'));await p.screenshot({path:'top-desktop.png',clip:{x:240,y:0,width:520,height:420}})}}
console.log(errs.length?errs:'no JS errors');await b.close()})();
