const {chromium,request}=require('playwright');const fs=require('fs'),path=require('path'),os=require('os');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const B='http://127.0.0.1:8790';
(async()=>{
 // Testkopie der Erweiterung mit Zugriff auf die lokale Testinstanz
 const ext=path.join(__dirname,'ext-copy');fs.rmSync(ext,{recursive:true,force:true});fs.cpSync('/home/user/Chang/chrome-extension',ext,{recursive:true});
 const m=JSON.parse(fs.readFileSync(ext+'/manifest.json'));m.host_permissions=['<all_urls>'];fs.writeFileSync(ext+'/manifest.json',JSON.stringify(m));
 // Clipper-Schlüssel über die Web-API holen
 const api=await request.newContext({baseURL:B});
 let me=await (await api.get('/api.php?action=me')).json();
 await api.post('/api.php?action=login',{headers:{'X-CSRF-Token':me.csrf},data:{email:'a@example.test',password:'Testpasswort-123!'}});
 me=await (await api.get('/api.php?action=me')).json();
 const tok=await (await api.post('/api.php?action=rotate_token',{headers:{'X-CSRF-Token':me.csrf},data:{}})).json();
 ok(/^[a-f0-9]{64}$/.test(tok.token||''),'Clipper-Schlüssel erstellt');
 const books=(await (await api.get('/api.php?action=notebooks')).json()).notebooks;const reisen=books.find(b=>b.name==='Reisen');
 const list=async q=>(await (await api.get('/api.php?action=list&q='+encodeURIComponent(q))).json()).notes;
 const get=async id=>(await (await api.get('/api.php?action=get&id='+id)).json()).note;
 const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'ext-')),{headless:true,channel:'chromium',args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`],viewport:{width:1200,height:800}});
 let sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
 ok(!!sw,'Hintergrundskript läuft');
 await sw.evaluate(([url,token,book])=>chrome.storage.local.set({url,token,defaultBook:String(book)}),[B,tok.token,reisen.id]);
 const page=await ctx.newPage();await page.goto(B+'/clip-test.html');await page.waitForTimeout(500);
 const run=(action,info)=>sw.evaluate(async([action,info])=>{const [tab]=await chrome.tabs.query({url:'http://127.0.0.1/*'});await handle(action,tab,info);return tab.id;},[action,info]);
 // Seite
 await run('clip-page',{});await page.waitForTimeout(800);
 let n=(await list('Clip-Testartikel')).find(x=>x.title==='Clip-Testartikel über Elefanten');
 ok(!!n,'Rechtsklick „Seite speichern“ legt Notiz an');
 if(n){const d=await get(n.id);ok(d.content.includes('soziale Tiere')&&Number(d.notebook_id)===Number(reisen.id),'Artikeltext im Standard-Notizbuch „Reisen“');}
 const toastHosts=await page.evaluate(()=>[...document.body.children].filter(e=>e.style.zIndex==='2147483647').length);ok(toastHosts>=1,'Rückmeldung erscheint auf der Seite');
 // Auswahl
 await page.evaluate(()=>{const r=document.createRange();r.selectNodeContents(document.getElementById('sel'));const s=getSelection();s.removeAllRanges();s.addRange(r);});
 await run('clip-selection',{});await page.waitForTimeout(800);
 const sel=(await list('soziale Tiere')).filter(x=>x.title==='Clip-Testartikel über Elefanten');
 ok(sel.length>=2,'Auswahl gespeichert');
 // Link
 await run('clip-link',{linkUrl:'https://example.org/elefanten',selectionText:'Elefanten verantwortungsvoll besuchen'});await page.waitForTimeout(800);
 n=(await list('Elefanten verantwortungsvoll')).find(x=>x.title==='Elefanten verantwortungsvoll besuchen');ok(!!n,'Link gespeichert');
 if(n){const d=await get(n.id);ok(d.source_url==='https://example.org/elefanten','Link als Quelle hinterlegt');}
 // Bild
 await run('clip-image',{srcUrl:B+'/assets/icon192.png'});await page.waitForTimeout(1200);
 n=(await list('Image from')).find(x=>x.title.startsWith('Image from Clip-Testartikel'));
 ok(!!n,'Bild gespeichert');if(n){const d=await get(n.id);ok(d.attachments.length===1&&d.attachments[0].mime==='image/jpeg','Bild als JPEG-Anhang');}
 // Bereich
 await sw.evaluate(async()=>{const [tab]=await chrome.tabs.query({url:'http://127.0.0.1/*'});await startRegion(tab);});await page.waitForTimeout(500);
 const box=await page.$eval('#box',e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
 await page.mouse.move(box.x+2,box.y+2);await page.mouse.down();await page.mouse.move(box.x+box.w-2,box.y+box.h-2,{steps:8});await page.mouse.up();
 await page.waitForTimeout(2500);
 n=(await list('Screenshot')).find(x=>x.title.endsWith('(Screenshot)'));ok(!!n,'Bereichsauswahl legt Notiz mit “(Screenshot)” an');
 if(n){const d=await get(n.id);ok(d.attachments.length===1,'Ausschnitt als Bild angehängt ('+(d.attachments[0]?.size||0)+' Bytes)');
  const r=await api.get('/api.php?action=download&id='+d.attachments[0].id);const buf=await r.body();fs.writeFileSync(path.join(__dirname,'ext-region.jpg'),buf);}
 // Abbruch mit Esc
 await sw.evaluate(async()=>{const [tab]=await chrome.tabs.query({url:'http://127.0.0.1/*'});await startRegion(tab);});await page.waitForTimeout(400);
 await page.keyboard.press('Escape');await page.waitForTimeout(600);
 ok(await page.evaluate(()=>![...document.body.children].some(e=>e.style.cssText.includes('inset: 0'))),'Esc bricht die Auswahl ab');
 // Einstellungen: Standard-Notizbuch
 const id=sw.url().split('/')[2];const op=await ctx.newPage();await op.goto(`chrome-extension://${id}/options.html`);await op.waitForTimeout(1200);
 ok(await op.isVisible('#quick')&&await op.inputValue('#default-book')===String(reisen.id),'Einstellungen zeigen Standard-Notizbuch');
 await op.screenshot({path:path.join(__dirname,'ext-options.png')});
 await ctx.close();await api.dispose();})().catch(e=>{console.error(e);process.exit(1)});
