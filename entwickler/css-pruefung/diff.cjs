const fs=require('fs');const A=JSON.parse(fs.readFileSync(process.argv[2])),B=JSON.parse(fs.readFileSync(process.argv[3]));let total=0;
const props=s=>Object.fromEntries(s.split(';').filter(Boolean).map(x=>{const k=x.indexOf(':');return [x.slice(0,k),x.slice(k+1)]}));
for(const st of Object.keys(A)){const a=A[st],b=B[st];if(!b){console.log('missing',st);continue}if(a.length!==b.length){console.log(st,'element count',a.length,b.length);continue}
 for(let i=0;i<a.length;i++)for(const k of [1,2,3])if(a[i][k]!==b[i][k]){total++;if(total<=25){const pa=props(a[i][k]),pb=props(b[i][k]);const d=Object.keys({...pa,...pb}).filter(x=>pa[x]!==pb[x]).slice(0,4).map(x=>`${x}: ${pa[x]} -> ${pb[x]}`);console.log(st,a[i][0],['','','::before','::after'][k],d.join(' | '))}}}
console.log('total diffs',total);
