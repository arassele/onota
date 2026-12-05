const {chromium,devices}=require('playwright');const fs=require('fs');
const U='http://127.0.0.1:8790/';const R=process.env.ONOTA_ROOT||process.env.ONOTA_TEST_ROOT||'.';
module.exports=async function runStates(each){const b=await chromium.launch();const errs=[];
 const login=async p=>{p.on('pageerror',e=>errs.push(e.message));await p.goto(U);await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');await p.waitForTimeout(600);};
 const settle=p=>p.waitForTimeout(450);
 const allNotes=async p=>{await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());const a=document.querySelector('[data-filter=all]');a&&a.click()});await settle(p)};
 const deskStates=[
  ['list',async p=>{}],
  ['editor',async p=>{await p.locator('.note-card').first().click();await p.waitForTimeout(800)}],
  ['dashboard',async p=>{await p.click('#dash-open');await p.waitForTimeout(800)}],
  ['settings',async p=>{await p.evaluate(()=>document.getElementById('settings').showModal());await settle(p)}],
  ['settings-capture',async p=>{await p.evaluate(()=>document.getElementById('settings').showModal());await settle(p);const t=p.locator('#settings').getByText('Capture',{exact:true}).first();if(await t.count())await t.click();await settle(p)}],
  ['selection',async p=>{await p.locator('.note-card').first().click({modifiers:['Control']});await p.locator('.note-card').nth(1).click({modifiers:['Control']});await settle(p)}],
  ['reminders',async p=>{await p.click('#due-filter');await settle(p)}],
  ['trash',async p=>{await p.evaluate(()=>{const t=document.querySelector('[data-filter=trash]');t&&t.click()});await settle(p);const c=p.locator('.note-card').first();if(await c.count()){await c.click();await settle(p)}}],
  ['favorites',async p=>{await p.evaluate(()=>{const t=document.querySelector('[data-filter=favorite]');t&&t.click()});await settle(p)}],
  ['notebook',async p=>{await p.evaluate(()=>{const t=document.querySelector('#books [data-id], #books button, #books a');t&&t.click()});await settle(p)}],
  ['sortmenu',async p=>{const s=p.locator('.sort-btn').first();if(await s.isVisible().catch(()=>false)){await s.click();await settle(p)}}],
  ['toolsfilters',async p=>{for(const n of ['Tools','Filters']){const s=p.locator('.list-toolrow button').filter({hasText:n}).first();if(await s.count()&&await s.isVisible().catch(()=>false)){await s.click();await settle(p)}}}],
  ['usermenu',async p=>{const u=p.locator('#user-btn');if(await u.isVisible().catch(()=>false)){await u.click();await settle(p)}}],
  ['bookmenu',async p=>{const m=p.locator('.nb-more').first();if(await m.count()){await m.click({force:true}).catch(()=>{});await settle(p)}}],
  ['rail',async p=>{await p.click('#side-toggle').catch(()=>{});await settle(p)}],
  ['rail-editor',async p=>{await p.click('#side-toggle').catch(()=>{});await p.locator('.note-card').first().click();await p.waitForTimeout(700)}],
  ['rail-books',async p=>{await p.click('#side-toggle').catch(()=>{});await settle(p);const r=p.locator('.rail-books');if(await r.isVisible().catch(()=>false)){await r.click();await settle(p)}}],
  ['slash',async p=>{await p.locator('.note-card').first().click();await p.waitForTimeout(700);const m=p.locator('.ed-more, [aria-label="More"]').first();if(await m.count()&&await m.isVisible()){await m.click();await settle(p)}}],
 ];
 const mobStates=[['list',async p=>{}],['editor',async p=>{await p.locator('.note-card').first().click();await p.waitForTimeout(800)}],['dashboard',async p=>{const d=p.locator('#dash-open, [data-dock=dashboard]').first();await d.click().catch(()=>{});await p.waitForTimeout(800)}],['settings',async p=>{await p.evaluate(()=>document.getElementById('settings').showModal());await settle(p)}],['selection',async p=>{await p.keyboard.down('Control');await p.locator('.note-card').first().click();await p.keyboard.up('Control');await settle(p);await p.evaluate(()=>document.dispatchEvent(new Event('x')))}],['reminders',async p=>{await p.evaluate(()=>{const t=document.querySelector('#due-filter');t&&t.click()});await settle(p)}],['nav',async p=>{const d=p.locator('[data-dock=books],[data-dock=notebooks],.dock button').nth(1);await d.click().catch(()=>{});await settle(p)}]];
 const envs=[];
 for(const scheme of ['light','dark']){
  envs.push({name:'desk1440-'+scheme,ctx:{viewport:{width:1440,height:900},colorScheme:scheme,reducedMotion:'reduce'},states:deskStates});
  envs.push({name:'pixel7-'+scheme,ctx:{...devices['Pixel 7'],colorScheme:scheme,reducedMotion:'reduce'},states:mobStates});}
 envs.push({name:'desk1000',ctx:{viewport:{width:1000,height:700},reducedMotion:'reduce'},states:deskStates.slice(0,6)});
 envs.push({name:'desk1100x600',ctx:{viewport:{width:1100,height:600},reducedMotion:'reduce'},states:deskStates.slice(0,3)});
 envs.push({name:'desk820x760',ctx:{viewport:{width:820,height:760},reducedMotion:'reduce'},states:deskStates.slice(0,6)});
 envs.push({name:'tablet-touch',ctx:{viewport:{width:1024,height:768},hasTouch:true,isMobile:true,reducedMotion:'reduce'},states:deskStates.slice(0,7)});
 envs.push({name:'iphoneSE',ctx:{...devices['iPhone SE'],reducedMotion:'reduce'},states:mobStates.slice(0,3)});
 for(const env of envs){
  require('child_process').execSync('rm -f '+R+'/storage/rate-*');
  let state;{const ctx=await b.newContext(env.ctx);const p=await ctx.newPage();await login(p);state=await ctx.storageState();await ctx.close();}
  if(process.env.ENVS&&!process.env.ENVS.split(',').includes(env.name))continue;
  for(const [sname,act] of env.states){if(process.env.STATES&&!process.env.STATES.split(',').includes(sname))continue;const ctx=await b.newContext({...env.ctx,storageState:state});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
   try{await p.goto(U);await p.waitForSelector('.note-card');await p.waitForTimeout(600);await act(p);await p.waitForTimeout(200);await each(p,env.name+'/'+sname);}catch(e){console.error('state fail',env.name,sname,e.message.split('\n')[0])}
   await ctx.close();}}
 await b.close();return errs;};
