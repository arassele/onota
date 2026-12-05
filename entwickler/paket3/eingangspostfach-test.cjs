const {chromium,devices}=require('playwright');const fs=require('fs');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const R=process.env.ONOTA_ROOT||__dirname;
(async()=>{const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:1280,height:900},permissions:['clipboard-read','clipboard-write']});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8790/');await p.fill('#email','a@example.test');await p.fill('#password','Testpasswort-123!');await p.click('#login-form button.primary');await p.waitForSelector('.note-card');
await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.waitForSelector('#settings[open]');
await p.click('#settings .settings-tab[data-tab="capture"]');await p.waitForTimeout(600);
ok(await p.isVisible('#mb-form'),'Receiving mailbox form is visible in "Notes by email"');
ok(await p.isVisible('#mail-nocode'),'"Emails without a code" option sits in the same section');
const same=await p.evaluate(()=>document.getElementById('mail-nocode').closest('section')===document.getElementById('mb-form').closest('section'));ok(same,'both are in one section');
ok(/No mailbox yet|set up by the administrator/.test(await p.textContent('#mb-state')),'state text: '+(await p.textContent('#mb-state')).trim());
// invalid input
await p.fill('#mb-form [name=host]','localhost');await p.fill('#mb-form [name=username]','u@x.test');await p.fill('#mb-form [name=mailbox_password]','secret-pw');await p.fill('#mb-form [name=password]','wrong');await p.click('#mb-form button.primary');await p.waitForTimeout(500);
ok(/incorrect/.test(await p.textContent('#mb-msg')),'wrong Onota password refused');
await p.fill('#mb-form [name=password]','Testpasswort-123!');await p.click('#mb-form button.primary');await p.waitForTimeout(500);
ok(/valid public IMAP server/.test(await p.textContent('#mb-msg')),'host without a domain refused');
await p.fill('#mb-form [name=host]','imap.example.com');await p.fill('#mb-form [name=password]','Testpasswort-123!');await p.click('#mb-form button.primary');await p.waitForTimeout(600);
console.log('MSG:',await p.textContent('#mb-msg'));ok(/Saved\./.test(await p.textContent('#mb-msg')),'valid mailbox saved');
ok(/Saved: u@x.test at imap.example.com/.test(await p.textContent('#mb-state')),'state shows the saved mailbox');
ok(await p.isVisible('#mb-remove'),'Remove button appears');
// password stored encrypted
const row=require('child_process').execSync(`php -r '$d=new PDO("sqlite:${R}/storage/db.sqlite");echo json_encode($d->query("select password_enc,host from user_mailboxes")->fetch(PDO::FETCH_ASSOC));'`).toString();
ok(!row.includes('secret-pw')&&row.length>60,'mailbox password is not stored in plain text');
// reload keeps values, password not returned
await p.reload();await p.waitForSelector('.note-card');await p.click('#user-btn');await p.click('#user-pop [data-go="settings"]');await p.click('#settings .settings-tab[data-tab="capture"]');await p.waitForTimeout(600);
ok(await p.inputValue('#mb-form [name=host]')==='imap.example.com'&&await p.inputValue('#mb-form [name=mailbox_password]')==='','saved values reload, password field stays empty');
// cron info
await p.click('.mb-cron summary');await p.waitForTimeout(200);
const url=await p.inputValue('#mb-cron-body input');ok(/\/cron\.php\?key=[a-f0-9]{32,}/.test(url),'admin sees the cron address');
ok(/crontab|\*\/5/.test(await p.textContent('#mb-cron-body')),'crontab alternative shown');
ok(/No automatic run seen yet|Last automatic run/.test(await p.textContent('#mb-cron-body')),'last run info shown');
ok(/PHP IMAP module is not enabled/.test(await p.textContent('#mb-cron-body')),'missing IMAP module is reported (this test machine has none)');
await p.screenshot({path:'mailbox-ui.png',fullPage:false});
// test connection without imap module
await p.fill('#mb-form [name=password]','Testpasswort-123!');await p.click('#mb-test');await p.waitForTimeout(500);ok(/IMAP module/.test(await p.textContent('#mb-msg')),'connection test explains the missing module: '+(await p.textContent('#mb-msg')));
// remove
await p.fill('#mb-form [name=password]','Testpasswort-123!');p.once('dialog',d=>d.accept());await p.click('#mb-remove');await p.waitForTimeout(400);
const dlg=await p.$('#ui-dialog[open], dialog[open] .ui-ok, .ui-dialog button.primary');if(dlg){await dlg.click().catch(()=>{});}
await p.waitForTimeout(600);
console.log(errs.length?errs:'no JS errors');await b.close()})();
