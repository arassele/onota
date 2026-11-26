const {chromium}=require('playwright');const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const B='http://127.0.0.1:8790/';
(async()=>{const b=await chromium.launch();
async function login(remember){const ctx=await b.newContext();const p=await ctx.newPage();await p.goto(B);await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');if(remember)await p.check('#remember');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');return {ctx,p};}
const dropSession=async ctx=>{const c=(await ctx.cookies()).filter(x=>x.name!=='chang_session');await ctx.clearCookies();await ctx.addCookies(c);};
const loggedIn=async p=>{await p.goto(B);await p.waitForTimeout(1200);return !(await p.isVisible('#login'));};
// mit Häkchen
let {ctx,p}=await login(true);
const rc=(await ctx.cookies()).find(c=>c.name==='chang_remember');
ok(rc&&Math.round((rc.expires-Date.now()/1000)/86400)===30&&rc.httpOnly&&rc.sameSite==='Strict','Cookie für 30 Tage, httpOnly, SameSite=Strict');
await p.screenshot({path:'remember-app.png'});
await dropSession(ctx);ok(await loggedIn(p),'Nach Browser-Neustart (Sitzung weg) weiterhin angemeldet');
// manipuliertes Cookie
const ctx3=await b.newContext();await ctx3.addCookies([{...rc,value:rc.value.replace(/^\d+/,'2')}]);const p3=await ctx3.newPage();ok(!(await loggedIn(p3)),'Verändertes Cookie wird abgelehnt');
// Abmelden löscht Cookie
await p.evaluate(async()=>{const me=await (await fetch('api.php?action=me')).json();await fetch('api.php?action=logout',{method:'POST',headers:{'X-CSRF-Token':me.csrf,'Content-Type':'application/json'},body:'{}'});});
ok(!(await ctx.cookies()).some(c=>c.name==='chang_remember'),'Abmelden entfernt das Cookie');
ok(!(await loggedIn(p)),'Nach Abmelden nicht mehr angemeldet');
// altes Cookie nach Passwortänderung ungültig
let s2=await login(true);const old=(await s2.ctx.cookies()).find(c=>c.name==='chang_remember');
await s2.p.evaluate(async()=>{const me=await (await fetch('api.php?action=me')).json();for(const [c,n] of [['Testpasswort-123!','Testpasswort-456!'],['Testpasswort-456!','Testpasswort-123!']])await fetch('api.php?action=password',{method:'POST',headers:{'X-CSRF-Token':me.csrf,'Content-Type':'application/json'},body:JSON.stringify({current:c,password:n})});});
const ctx4=await b.newContext();await ctx4.addCookies([old]);const p4=await ctx4.newPage();ok(!(await loggedIn(p4)),'Passwortänderung macht gemerkte Anmeldung ungültig');
// ohne Häkchen
let s3=await login(false);ok(!(await s3.ctx.cookies()).some(c=>c.name==='chang_remember'),'Ohne Häkchen kein Cookie');
await dropSession(s3.ctx);ok(!(await loggedIn(s3.p)),'Ohne Häkchen nach Browser-Neustart abgemeldet');
const lp=await (await b.newContext({viewport:{width:390,height:844}})).newPage();await lp.goto(B);await lp.waitForTimeout(800);await lp.locator('#login-form').screenshot({path:'remember-login.png'});
await b.close();})().catch(e=>{console.error(e);process.exit(1)});
