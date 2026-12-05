window.__dynCheck=function(decls,sheetMatch){
 const DYNRE=/:(hover|focus-visible|focus-within|focus|active)\b/g;
 const splitTop=s=>{const out=[];let d=0,cur='';for(const c of s){if(c==='('||c==='[')d++;else if(c===')'||c===']')d--;if(c===','&&d===0){out.push(cur);cur='';}else cur+=c;}out.push(cur);return out.map(x=>x.trim());};
 // collect dynamic rules from all sheets
 const dyn=[];const walk=(rules,sheetHref)=>{for(const r of rules){if(r instanceof CSSStyleRule&&/:(hover|focus|active)/.test(r.selectorText)){for(const part of splitTop(r.selectorText)){if(!/:(hover|focus|active)/.test(part))continue;let base=part.replace(DYNRE,'').replace(/:not\(\s*\)/g,'');const pm=base.match(/::?(before|after|placeholder|marker)$/);let pseudo=null;if(pm){pseudo=pm[1];base=base.slice(0,pm.index)}if(!base.trim()||/[>+~ ]$/.test(base.trim()))base=base+'*';const props=[];for(const n of r.style)props.push(n);dyn.push({base,pseudo,props:new Set(props),imp:new Set(props.filter(n=>r.style.getPropertyPriority(n)==='important')),sel:r.selectorText,href:sheetHref})}}if(r.cssRules&&!(r instanceof CSSStyleRule))walk(r.cssRules,sheetHref)}};
 for(const s of document.styleSheets){try{walk(s.cssRules,s.href||'inline')}catch{}}
 const out={};
 decls.forEach((d,idx)=>{const parts=splitTop(d.selector);const hits=[];
  for(const p of parts){const pm=p.match(/::?(before|after|marker)$/);const pseudo=pm?pm[1]:null;const base=pm?p.slice(0,pm.index):p;let els;try{els=[...document.querySelectorAll(base)]}catch{continue}
   for(const el of els.slice(0,40))for(const r of dyn){if((r.pseudo||null)!==pseudo)continue;if(!d.longs.some(l=>r.props.has(l)))continue;let m=false;try{m=el.matches(r.base)}catch{}if(m)hits.push(r.sel.slice(0,80)+' @'+r.href.split('/').pop().split('?')[0])}}
  if(hits.length)out[idx]=[...new Set(hits)].slice(0,4);});
 return out;};
