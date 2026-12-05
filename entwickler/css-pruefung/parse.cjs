// Minimal CSS parser: returns rules tree with declarations and !important offsets.
const fs=require('fs');
function parse(src){let i=0;const n=src.length;
 function skipWsC(){for(;;){while(i<n&&/\s/.test(src[i]))i++;if(src.startsWith('/*',i)){const e=src.indexOf('*/',i+2);i=e<0?n:e+2;}else break;}}
 function readPrelude(){let s=i,depthP=0,q=null;while(i<n){const c=src[i];if(q){if(c==='\\'){i+=2;continue}if(c===q)q=null;i++;continue}if(c==='"'||c==="'"){q=c;i++;continue}if(src.startsWith('/*',i)){const e=src.indexOf('*/',i+2);i=e<0?n:e+2;continue}if(c==='(')depthP++;else if(c===')')depthP--;else if((c==='{'||c===';')&&depthP===0)break;i++;}return src.slice(s,i).replace(/\/\*[\s\S]*?\*\//g,'').trim();}
 function readBlockRaw(){// at '{', returns end index after matching '}'
  let d=0,q=null;for(;i<n;i++){const c=src[i];if(q){if(c==='\\'){i++;continue}if(c===q)q=null;continue}if(c==='"'||c==="'"){q=c;continue}if(src.startsWith('/*',i)){i=src.indexOf('*/',i+2)+1;continue}if(c==='{')d++;else if(c==='}'){d--;if(d===0){i++;return}}}}
 function readDecls(endChar){const decls=[];// i after '{'
  while(i<n){skipWsC();if(src[i]==='}'){i++;break}
   let s=i,q=null,dp=0;while(i<n){const c=src[i];if(q){if(c==='\\'){i+=2;continue}if(c===q)q=null;i++;continue}if(c==='"'||c==="'"){q=c;i++;continue}if(src.startsWith('/*',i)){i=src.indexOf('*/',i+2)+2;continue}if(c==='(')dp++;else if(c===')')dp--;else if((c===';'||c==='}')&&dp===0)break;i++;}
   const raw=src.slice(s,i);const colon=raw.indexOf(':');
   if(colon>0){const prop=raw.slice(0,colon).trim();let val=raw.slice(colon+1);const m=val.match(/!\s*important\s*$/i);let impStart=-1,impEnd=-1;if(m){impStart=s+colon+1+m.index;impEnd=s+colon+1+val.length;val=val.slice(0,m.index);}
    decls.push({prop:prop.toLowerCase().startsWith('--')?prop:prop.toLowerCase(),value:val.trim(),important:!!m,impStart,impEnd,valStart:s+colon+1,valEnd:s+colon+1+(m?m.index:raw.length-colon-1)});}
   if(src[i]===';')i++;}
  return decls;}
 function readList(top){const out=[];while(i<n){skipWsC();if(i>=n)break;if(src[i]==='}'){i++;break}
  const pre=readPrelude();if(src[i]===';'){i++;out.push({type:'at-stmt',prelude:pre});continue}
  if(pre.startsWith('@')){const name=pre.slice(1).split(/[\s(]/)[0].toLowerCase();
   if(['media','supports','container','layer','document'].includes(name)){i++;out.push({type:'group',name,prelude:pre,children:readList(false)});}
   else{readBlockRaw();out.push({type:'at-block',name,prelude:pre});}}
  else{i++;out.push({type:'style',selector:pre,decls:readDecls()});}}
 return out;}
 return parse0();function parse0(){return readList(true)}}
module.exports=parse;
if(require.main===module){const css=fs.readFileSync(process.argv[2],'utf8');const t=parse(css);const flat=[];
 (function walk(list,path,conds){list.forEach((r,k)=>{const p=path.concat(k);if(r.type==='group')walk(r.children,p,conds.concat(r.prelude));else if(r.type==='style')r.decls.forEach(d=>{if(process.env.HEX?(/#[0-9a-fA-F]{3,8}\b/.test(d.value)&&!d.prop.startsWith('--')):d.important)flat.push({path:p,selector:r.selector,conds,prop:d.prop,value:d.value,impStart:d.impStart,impEnd:d.impEnd,valStart:d.valStart,valEnd:d.valEnd,important:d.important})})});})(t,[],[]);
 fs.writeFileSync(process.argv[3],JSON.stringify(flat));console.log('important decls',flat.length,'top rules',t.length);}
