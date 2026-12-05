const fs=require('fs');const run=require('./states.cjs');
const [,,declFile,sheet,outFile]=process.argv;const decls=JSON.parse(fs.readFileSync(declFile));const code=fs.readFileSync(__dirname+'/analyze-page.js','utf8');
const agg=decls.map(()=>({parts:{},mismatch:false}));
(async()=>{const errs=await run(async(p,name)=>{await p.evaluate(code);const r=await p.evaluate(([d,s])=>window.__impAnalyze(d,s),[decls,sheet]);if(r.err)throw new Error(r.err);
 for(const [i,v] of Object.entries(r)){const a=agg[i];if(v.all==='mismatch'){a.mismatch=v.got||true;continue}if(v.all){a.special=v.all;continue}for(const [j,s] of Object.entries(v.parts)){(a.parts[j]=a.parts[j]||{})[s]=(a.parts[j][s]||[]);if(a.parts[j][s].length<3)a.parts[j][s].push(name);}}
 process.stdout.write('.');});
 const verdict=decls.map((d,i)=>{const a=agg[i];let v='remove';if(a.mismatch)v='keep-mismatch';else if(a.special)v='keep-'+a.special;else{const n=d.selector.split(',').length;for(let j=0;j<Object.keys(a.parts).length||j<1;j++){const s=a.parts[j]||{};if(s.changed){v='keep-changed';break}if(s.untestable||s['untestable-prop']){v='keep-untestable';break}if(!s.same){v='keep-nevermatched';break}}}
  if(v==='remove'&&/^(top|left|right|bottom|inset)$/.test(d.prop))v='keep-inlineprop';return {...d,verdict:v,detail:a};});
 fs.writeFileSync(outFile,JSON.stringify(verdict,null,1));const c={};verdict.forEach(v=>c[v.verdict]=(c[v.verdict]||0)+1);console.log('\n',c,'errs',errs.slice(0,3));})();
