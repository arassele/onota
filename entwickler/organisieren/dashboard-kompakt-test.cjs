const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
for(const [w,h] of [[1920,1080],[1440,900],[1366,768],[1280,720],[1100,650],[1000,800]]){const p=await (await b.newContext({viewport:{width:w,height:h}})).newPage();p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');
await p.click('#dash-open');await p.waitForSelector('.dsum');await p.waitForTimeout(700);
const m=await p.evaluate(()=>{const d=document.getElementById('dashboard');return{sh:d.scrollHeight,ch:d.clientHeight,ov:getComputedStyle(d).overflowY,boxes:[...document.querySelectorAll('.dbox')].map(x=>x.querySelector('h2').textContent.slice(0,8)+':'+[...x.querySelectorAll('.drow')].filter(r=>!r.hidden).length+(x.scrollHeight>x.clientHeight+1?'!':'')).join(' ')}});
console.log(`${w}x${h} scrollHeight=${m.sh} client=${m.ch} overflow=${m.ov} | ${m.boxes}`);
if(w===1440||w===1366)await p.screenshot({path:`dfit-${w}.png`});await p.context().close()}
console.log(errs.length?errs:'no JS errors');await b.close()})();
