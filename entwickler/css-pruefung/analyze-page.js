window.__impAnalyze=function(decls,sheetMatch){
 if(!document.getElementById('__notr')){const s=document.createElement('style');s.id='__notr';s.textContent='*,*::before,*::after{transition:none!important;animation:none!important}';document.head.appendChild(s);document.body.offsetHeight;}
 const sheet=[...document.styleSheets].find(s=>(s.href||'').includes(sheetMatch));if(!sheet)return {err:'nosheet'};
 const norm=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/["'\s]/g,'').replace(/::?(before|after)/g,':$1').toLowerCase();
 const splitTop=s=>{const out=[];let d=0,cur='';for(const c of s){if(c==='('||c==='[')d++;else if(c===')'||c===']')d--;if(c===','&&d===0){out.push(cur);cur='';}else cur+=c;}out.push(cur);return out.map(x=>x.trim());};
 const DYN=/:(hover|focus|focus-visible|focus-within|active|target)\b/;
 const out={};
 decls.forEach((d,idx)=>{
  let list=sheet.cssRules,rule=null,ok=true,condOk=true;
  for(let k=0;k<d.path.length;k++){rule=list[d.path[k]];if(!rule){ok=false;break}
   if(k<d.path.length-1){if(rule instanceof CSSMediaRule){if(!matchMedia(rule.media.mediaText).matches)condOk=false}else if(rule instanceof CSSSupportsRule){if(!CSS.supports(rule.conditionText))condOk=false}else{out[idx]={all:'untestable-cond'};ok=false;break}list=rule.cssRules;}}
  if(!ok){if(!out[idx])out[idx]={all:'mismatch'};return}
  if(!(rule instanceof CSSStyleRule)||norm(rule.selectorText)!==norm(d.selector)){out[idx]={all:'mismatch',got:rule&&rule.selectorText};return}
  const parts=splitTop(d.selector);const res={};
  if(!condOk){parts.forEach((p,j)=>res[j]='cond-off');out[idx]={parts:res};return}
  const st=rule.style;const impBefore=new Set();for(let i=0;i<st.length;i++)if(st.getPropertyPriority(st[i])==='important')impBefore.add(st[i]);
  // determine longhands of this decl
  st.removeProperty(d.prop);const impMid=new Set();for(let i=0;i<st.length;i++)if(st.getPropertyPriority(st[i])==='important')impMid.add(st[i]);
  const longs=[...impBefore].filter(x=>!impMid.has(x));
  st.setProperty(d.prop,d.value,'important');
  if(!longs.length){parts.forEach((p,j)=>res[j]='untestable-prop');out[idx]={parts:res};return}
  const targets=parts.map(p=>{if(DYN.test(p))return null;let pseudo=null,base=p;const m=p.match(/::?(before|after|marker|backdrop)$/);if(m){pseudo='::'+m[1];base=p.slice(0,m.index)}else if(/::/.test(p))return null;if(!base.trim())base='*';let els;try{els=[...document.querySelectorAll(base)]}catch(e){return null}return {els,pseudo}});
  const read=()=>targets.map(t=>t?t.els.map(e=>{const cs=getComputedStyle(e,t.pseudo);return longs.map(l=>cs.getPropertyValue(l)).join('|')}):null);
  const before=read();
  st.removeProperty(d.prop);st.setProperty(d.prop,d.value,'');
  const okSet=longs.some(l=>st.getPropertyValue(l)!=='');
  const after=okSet?read():null;
  st.removeProperty(d.prop);st.setProperty(d.prop,d.value,'important');
  parts.forEach((p,j)=>{const t=targets[j];if(!t||!okSet){res[j]='untestable';return}if(!t.els.length){res[j]='nomatch';return}res[j]=before[j].some((v,q)=>v!==after[j][q])?'changed':'same';});
  out[idx]={parts:res,longs};
 });
 return out;};
