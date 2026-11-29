'use strict';
(() => {
 // Filters remain local to this view; full-text includes existing OCR text.
 const filters=el('details','search-filters');filters.innerHTML=`<summary>Filters <span class="fcount" hidden></span></summary><div class="fgrid"><label>Tag<input name="tag" maxlength="100" placeholder="e.g. Travel"></label><label>Source<select name="source"><option value="">All sources</option><option value="manual">Note</option><option value="email">Email</option><option value="web">Web clip</option></select></label><label>Attachment<select name="attachment"><option value="">All</option><option value="any">With attachment</option><option value="pdf">PDF</option><option value="image">Image</option><option value="audio">Audio / media</option></select></label><label>Reminder<select name="reminder"><option value="">Any</option><option value="open">With open reminder</option><option value="today">Due today</option><option value="overdue">Overdue</option><option value="done">Completed</option><option value="none">No reminder</option></select></label><label>To-dos<select name="todo"><option value="">Any</option><option value="open">With open to-dos</option></select></label><label>Sort by<select name="sort"><option value="">Favorites first, then last edited</option><option value="recent">Last edited</option><option value="created">Newest created</option><option value="title">Title A–Z</option><option value="due">Reminder date</option></select></label><label>Edited from<input name="from" type="date"></label><label>Edited until<input name="until" type="date"></label><button type="button" class="button" data-icon="x">Reset filters</button></div>`;
 const fcount=filters.querySelector('.fcount');
 const filterValues=()=>{const v=Object.fromEntries([...filters.querySelectorAll('input,select')].map(e=>[e.name,e.value]));if(v.reminder==='today'||v.reminder==='overdue'){const s=new Date();s.setHours(0,0,0,0);const e=new Date(s);e.setDate(e.getDate()+1);v.due_from=v.reminder==='today'?s.toISOString():new Date().toISOString();v.due_to=e.toISOString();}return v;};
 const paintCount=()=>{const n=[...filters.querySelectorAll('input,select')].filter(e=>e.name!=='sort'&&e.value!=='').length;fcount.hidden=!n;fcount.textContent=n;filters.classList.toggle('active',n>0);};
 $('note-list').before(filters);window.changSearchFilters=filterValues;
 window.setSearchFilters=obj=>{filters.querySelectorAll('input,select').forEach(e=>{e.value=obj&&obj[e.name]!=null?obj[e.name]:'';});paintCount();filters.open=true;};
 filters.addEventListener('change',guarded(async()=>{paintCount();await loadList();}));filters.querySelector('button').onclick=guarded(async()=>{filters.querySelectorAll('input,select').forEach(e=>{if(e.name!=='sort')e.value='';});paintCount();await loadList();});
 // Canonical content stays Markdown, compatible with offline edits and Obsidian.
 const textarea=$('edit-content'),host=el('div','rich-editor');textarea.before(host);let rich=null,setting=false,editorNote=null,sourceMode=false;
 // Der Editor (oeditor.js, rund 30 KB) wird bei Bedarf nachgeladen. Gespeichert wird immer Markdown im Textfeld.
 const loadScript=src=>new Promise((ok,fail)=>{const n=document.createElement('script');n.src=src;n.onload=ok;n.onerror=()=>fail(Error('The editor could not be loaded.'));document.head.append(n);});
 const srcBtn=el('button','oe-source-toggle','Markdown');srcBtn.type='button';srcBtn.title='Edit the note as plain Markdown';srcBtn.setAttribute('aria-pressed','false');textarea.after(srcBtn);
 const lockedNow=()=>selected?.role==='read'||!!Number(selected?.deleted);
 function setSource(on){sourceMode=on;srcBtn.setAttribute('aria-pressed',String(on));srcBtn.textContent=on?'Visual editor':'Markdown';if(!rich)return;if(on){textarea.hidden=false;host.hidden=true;textarea.focus();}else{setting=true;try{rich.setMarkdown(textarea.value);}finally{setting=false;}textarea.hidden=true;host.hidden=false;}}
 srcBtn.onclick=()=>setSource(!sourceMode);
 let richLoading=null;
 function initRich(){if(rich||!window.OEditor)return;
  rich=OEditor.create(host,{
   onChange:md=>{if(setting||!selected||lockedNow())return;textarea.value=md;edited();},
   uploadImage:async file=>{if(!selected)throw Error('Open a note first.');const id=selected.id,data=new FormData();data.append('note_id',id);data.append('file',file,file.name||'image.png');const r=await api('upload',data);
    try{const fresh=(await api('get',undefined,{id})).note;if(selected?.id===id){selected.attachments=fresh.attachments;$('attachments').replaceChildren();for(const f of fresh.attachments){const a=el('a','',f.filename+' · '+Math.ceil(f.size/1024)+' KB');a.dataset.icon='download';a.href='api.php?action=download&id='+f.id;$('attachments').append(a);}}}catch{/* Anhangsliste später */}
    return {src:'api.php?action=download&id='+r.id+'&inline=1',alt:(file.name||'image').replace(/\.[a-z0-9]+$/i,'').slice(0,80)};},
   linkPreview:url=>api('link_preview',undefined,{url}).catch(()=>null),
   sortChecked:()=>{try{return localStorage.getItem('onota.sortChecked')!=='0';}catch{return true;}},
   onInfo:m=>toast(m),onError:m=>toast(m)
  });
  textarea.hidden=!sourceMode;host.hidden=sourceMode;window.refreshComposer();}
 function ensureRich(){if(rich)return Promise.resolve(rich);if(!richLoading){richLoading=(async()=>{if(!window.OEditor)await loadScript('assets/oeditor.js?v=1.1');initRich();return rich;})().catch(e=>{richLoading=null;textarea.hidden=false;throw e;});}return richLoading;}
 window.startList=()=>{if(!rich||sourceMode)return;setting=true;try{rich.setMarkdown('- [ ] ');}finally{setting=false;}rich.focus();};
 const ws=$('workspace');const warm=()=>{if(!ws.hidden)(window.requestIdleCallback||setTimeout)(()=>ensureRich().catch(()=>{}),{timeout:2500});};new MutationObserver(warm).observe(ws,{attributes:true,attributeFilter:['hidden']});warm();
 window.refreshComposerLock=()=>{if(!rich)return;const locked=lockedNow();host.classList.toggle('read-only',locked);rich.setReadOnly(locked);srcBtn.hidden=locked;};
 window.refreshComposer=()=>{if(!rich){ensureRich().catch(e=>toast(e.message));return;}setting=true;try{rich.setMarkdown(textarea.value);editorNote=selected?.id;const locked=lockedNow();host.classList.toggle('read-only',locked);rich.setReadOnly(locked);srcBtn.hidden=locked;}finally{setting=false;}};
 // Ctrl+S speichert auch beim Schreiben. Alle anderen Tasten behandelt der Editor selbst und hält App-Kürzel fern.
 document.addEventListener('keydown',e=>{if(e.target.isContentEditable&&(e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();e.stopPropagation();save();}},true);
 let uploading=false;
 async function uploadFiles(files,id){
  if(uploading)throw Error('Please wait for the upload in progress.');
  files=[...files];if(!files.length)return;
  if(files.length>5||files.some(f=>f.size>10485760)||files.reduce((s,f)=>s+f.size,0)>20971520)throw Error('At most 5 files, 10 MB each and 20 MB in total.');
  uploading=true;let success=0;const errors=[];
  try{for(const file of files){try{const data=new FormData();data.append('note_id',id);data.append('file',file);await api('upload',data);success++;}catch(e){errors.push(file.name+': '+e.message);}}
   if(selected?.id===id){try{const fresh=(await api('get',undefined,{id})).note;if(selected?.id===id){selected.attachments=fresh.attachments;if(!dirty)fillEditor();else toast('Attachments saved. Reopen the note after saving it.');}}catch{toast('Upload processed. Reopen the note to refresh.');}}
   if(errors.length)throw Error(success+' saved. Failed: '+errors.join('; '));return success;
  }finally{uploading=false;}
 }
 async function prepareUpload(files){if(!selected||selected.role==='read')throw Error('Please open an editable note.');const id=selected.id;if(dirty&&!(await save()))return;if(dirty||selected?.id!==id)throw Error('Please save your changes first.');await uploadFiles(files,id);toast('Attachments saved.');}
 const fileInput=$('file-input');fileInput.multiple=true;fileInput.accept+=',.webm,.ogg,.m4a,.mp3,.wav,.mp4';fileInput.onchange=guarded(async e=>{try{await prepareUpload(e.target.files);}finally{e.target.value='';}});
 const drop=document.querySelector('.top-attachments');drop.append(el('p','small','Drop files here · up to 5 files / 20 MB in total'));
 drop.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('drop-active');}});drop.addEventListener('dragleave',()=>drop.classList.remove('drop-active'));drop.addEventListener('drop',guarded(async e=>{e.preventDefault();drop.classList.remove('drop-active');await prepareUpload(e.dataTransfer.files);}));
 window.changMoveNote=guarded(async(e,b)=>{e.preventDefault();if(b.role!=='owner')return;const id=Number(e.dataTransfer.getData('application/x-chang-note'));if(!id)return;if(selected?.id===id&&dirty&&!(await save()))return;if(selected?.id===id&&dirty)throw Error('Please save your changes first.');const n=(await api('get',undefined,{id})).note;if(n.role!=='owner')throw Error('Only your own notes can be moved.');await api('save',{...n,notebook_id:Number(b.id)});if(selected?.id===id){if(dirty){toast('Note moved. Save your changes before continuing, then reload the note.');}else await openNote(id,true);}await loadList();toast('Note moved.');});
 // Voice recording is local until the explicit attach action.
 const voice=el('button','button','Voice note');voice.dataset.icon='mic';document.querySelector('.advanced-actions').append(voice);
 const dialog=el('dialog','voice-dialog');dialog.innerHTML=`<div class="dialog-heading"><h2>Voice note</h2><button id="voice-close" aria-label="Close">×</button></div><p id="voice-note"></p><p id="voice-state" role="status">The recording stays on this device until you attach it. Maximum 5 minutes / 10 MB.</p><button id="voice-start" class="primary">Start recording</button><button id="voice-stop" disabled>Stop recording</button><audio id="voice-player" controls hidden></audio><a id="voice-download" hidden>Download recording</a><button id="voice-attach" disabled>Attach to note</button>`;document.body.append(dialog);
 let recorder=null,stream=null,chunks=[],blob=null,url='',timer=null,clock=null,recordTarget=null,seconds=0,starting=false;
 function tracks(){stream?.getTracks().forEach(t=>t.stop());stream=null;clearTimeout(timer);clearInterval(clock);}
 function stop(){if(recorder?.state==='recording')recorder.stop();tracks();}
 function reset(){stop();if(url)URL.revokeObjectURL(url);url='';blob=null;chunks=[];$('voice-player').hidden=true;$('voice-download').hidden=true;$('voice-attach').disabled=true;$('voice-start').disabled=false;$('voice-stop').disabled=true;}
 voice.onclick=guarded(async()=>{if(!selected||selected.role==='read')return;if(dirty&&!(await save()))return;reset();recordTarget={id:selected.id,title:selected.title};$('voice-note').textContent='Attach to: '+recordTarget.title;$('voice-state').textContent='Maximum 5 minutes / 10 MB. No automatic transcription.';dialog.showModal();});
 $('voice-start').onclick=async()=>{if(starting)return;starting=true;$('voice-start').disabled=true;try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('Recording is not supported in this browser. HTTPS and microphone permission are required.');stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!dialog.open){tracks();return;}const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);chunks=[];let size=0;
 recorder.ondataavailable=e=>{if(e.data.size){size+=e.data.size;chunks.push(e.data);if(size>=10000000)stop();}};
 recorder.onerror=()=>{$('voice-state').textContent='Recording failed. Please try again.';stop();};
 recorder.onstop=()=>{tracks();blob=new Blob(chunks,{type:recorder.mimeType});if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);$('voice-player').src=url;$('voice-player').hidden=false;const dl=$('voice-download');dl.href=url;dl.download='Voice note.'+extension();dl.hidden=false;$('voice-stop').disabled=true;$('voice-attach').disabled=!blob.size||blob.size>10485760;$('voice-state').textContent=blob.size>10485760?'Recording too large. Please download and shorten it.':'Recording ready. Attach or download it.';};
 recorder.start(1000);seconds=0;$('voice-stop').disabled=false;clock=setInterval(()=>{$('voice-state').textContent='Recording · '+(++seconds)+' seconds';},1000);timer=setTimeout(stop,300000);
 }catch(e){tracks();$('voice-state').textContent=e.message;$('voice-start').disabled=false;}finally{starting=false;}};
 function extension(){return blob?.type.includes('mp4')?'m4a':blob?.type.includes('ogg')?'ogg':'webm';}
 $('voice-stop').onclick=stop;
 function close(e){if(starting||recorder?.state==='recording'){e?.preventDefault();$('voice-state').textContent='Please stop the recording first.';return;}if(blob&&!confirm('Close recording? Recordings that are not attached will be lost.')){e?.preventDefault();return;}reset();dialog.close();}
 $('voice-close').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close(e);});
 $('voice-attach').onclick=async()=>{if(!blob||!recordTarget)return;$('voice-attach').disabled=true;try{await uploadFiles([new File([blob],'Voice-note-'+new Date().toISOString().slice(0,10)+'.'+extension(),{type:blob.type})],recordTarget.id);blob=null;reset();dialog.close();toast('Voice note saved.');}catch(e){$('voice-state').textContent=e.message;$('voice-attach').disabled=false;}};
 window.addEventListener('beforeunload',e=>{if(starting||recorder?.state==='recording'||blob||uploading){e.preventDefault();e.returnValue='';}});window.addEventListener('pagehide',tracks);
 let audioUrls=[],audioGeneration=0;
 window.refreshAudio=()=>{const gen=++audioGeneration;audioUrls.forEach(u=>URL.revokeObjectURL(u));audioUrls=[];if(!selected)return;for(const f of selected.attachments||[]){if(!/^(audio\/|video\/(webm|mp4)|application\/ogg)/.test(f.mime))continue;const play=el('button','button',f.filename);play.dataset.icon='play';$('attachments').append(play);play.onclick=guarded(async()=>{play.disabled=true;try{const r=await fetch('api.php?action=download&id='+f.id,{credentials:'same-origin'});if(!r.ok)throw Error('Audio could not be loaded.');const data=await r.blob();if(gen!==audioGeneration)return;const u=URL.createObjectURL(new Blob([data],{type:f.mime}));audioUrls.push(u);const audio=el('audio');audio.controls=true;audio.src=u;play.replaceWith(audio);}finally{play.disabled=false;}});}};
})();
