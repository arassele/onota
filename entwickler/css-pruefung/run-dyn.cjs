const fs=require('fs');const run=require('./states.cjs');const v=JSON.parse(fs.readFileSync(process.argv[2]||'org-verdict.json'));
const rem=v.map((d,i)=>({...d,i})).filter(d=>d.verdict==='remove');
// longhands from detail
const decls=rem.map(d=>{const longs=new Set();return {selector:d.selector,longs:d.longs||[]}});
(async()=>{
 // need longs: re-derive in page from analyze results? store from analyzer: missing, so compute in page via CSS parsing
 const code=fs.readFileSync('dyn-page.js','utf8');const agg={};
 await run(async(p,name)=>{await p.evaluate(code);const lon=await p.evaluate(ds=>ds.map(d=>{const s=document.createElement('div').style;s.setProperty(d.prop,d.value);return [...s]}),rem.map(d=>({prop:d.prop,value:d.value})));
  const r=await p.evaluate(([d,s])=>window.__dynCheck(d,s),[rem.map((d,k)=>({selector:d.selector,longs:lon[k].length?lon[k]:[d.prop]})),'x']);for(const [k,h] of Object.entries(r)){(agg[k]=agg[k]||new Set());h.forEach(x=>agg[k].add(x))}});
 const res=Object.entries(agg).map(([k,h])=>({i:rem[k].i,sel:rem[k].selector,prop:rem[k].prop,hits:[...h]}));fs.writeFileSync(process.argv[3]||'dyn.json',JSON.stringify(res,null,1));console.log('conflicts',res.length);res.slice(0,60).forEach(r=>console.log(r.i,r.sel.slice(0,60),'|',r.prop,'<=',r.hits.slice(0,2).join(' ; ')));})();
