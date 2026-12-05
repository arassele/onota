const fs=require('fs');const [,,inF,css,outF]=process.argv;const decls=JSON.parse(fs.readFileSync(inF));const T=JSON.parse(fs.readFileSync('tokens.json'));const src=fs.readFileSync(css,'utf8');
const norm=h=>{h=h.toLowerCase();if(h.length===4)h='#'+[...h.slice(1)].map(c=>c+c).join('');if(h.length===9&&h.endsWith('ff'))h=h.slice(0,7);return h};
const pref={background:['--paper','--card','--card-strong','--rail','--canvas','--accent-soft','--line'],color:['--ink','--muted','--accent-ink','--on-accent','--bar-ink','--danger'],border:['--line','--field-line','--card-strong'],other:['--ink','--line','--paper','--muted']};
const out=[];for(const d of decls){const dark=/data-theme="?dark/.test(d.selector)||d.conds.some(c=>/dark/.test(c));const map=T[dark?'dark':'light'].tokens;
 const kind=/background|fill/.test(d.prop)?'background':/^color$|caret|text-decoration/.test(d.prop)?'color':/border|outline/.test(d.prop)?'border':'other';
 let nv=d.value,changed=false;nv=nv.replace(/#[0-9a-fA-F]{3,8}\b/g,h=>{const v=norm(h);const cands=Object.keys(map).filter(k=>norm(map[k])===v);if(!cands.length)return h;const order=[...pref[kind],...pref.color,...pref.background];cands.sort((a,b)=>{const ia=order.indexOf(a),ib=order.indexOf(b);return (ia<0?99:ia)-(ib<0?99:ib)});changed=true;return 'var('+cands[0]+')'});
 if(changed)out.push({...d,newValue:nv});}
fs.writeFileSync(outF,JSON.stringify(out));console.log(css,'hex decls',decls.length,'replaceable',out.length);
