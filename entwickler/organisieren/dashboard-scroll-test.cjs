const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
for(const [w,h] of [[1440,900],[1440,700],[1100,700]]){const p=await (await b.newContext({viewport:{width:w,height:h}})).newPage();
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');
await p.click('#dash-open');await p.waitForSelector('.dsum');await p.waitForTimeout(500);
const m=await p.evaluate(()=>{const d=document.getElementById('dashboard'),cs=getComputedStyle(d),r=d.getBoundingClientRect();const chain=[];for(let e=d;e&&e!==document.documentElement;e=e.parentElement){const c=getComputedStyle(e);chain.push((e.id||e.className||e.tagName).toString().slice(0,18)+' ov='+c.overflowY+' h='+Math.round(e.getBoundingClientRect().height)+' sh='+e.scrollHeight)}return{dash:{top:Math.round(r.top),h:Math.round(r.height),sh:d.scrollHeight,ch:d.clientHeight,ov:cs.overflowY},win:{sh:document.documentElement.scrollHeight,ih:innerHeight},chain:chain.slice(0,5)}});
await p.mouse.move(w/2,h/2);await p.mouse.wheel(0,2000);await p.waitForTimeout(300);
const after=await p.evaluate(()=>({dashTop:document.getElementById('dashboard').scrollTop,winY:scrollY,mainTop:document.querySelector('.main')?.scrollTop}));
const lastVisible=await p.evaluate(()=>{const e=document.querySelector('.dgrid>.dbox:last-child'),r=e.getBoundingClientRect();return {bottom:Math.round(r.bottom),ih:innerHeight}});
console.log(w+'x'+h,JSON.stringify(m.dash),'win',JSON.stringify(m.win),'\n  chain',m.chain.join(' > '),'\n  after wheel',JSON.stringify(after),'last box',JSON.stringify(lastVisible));
await p.context().close()}
await b.close()})();
