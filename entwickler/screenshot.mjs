// Only against a fresh disposable instance. NODE >= 20. No dependencies.
const [base,key]=process.argv.slice(2);let count=0;
function check(v,label){if(!v)throw Error(label);count++;console.log('PASS',label);}
class Client {constructor(){this.cookie='';this.csrf='';this.token='';}async request(action,data,params={},withCsrf=true){const headers={};if(this.cookie)headers.Cookie=this.cookie;if(this.token)headers['X-Chang-Token']=this.token;if(withCsrf)headers['X-CSRF-Token']=this.csrf;let body;if(data instanceof FormData)body=data;else if(data!==undefined){body=JSON.stringify(data);headers['Content-Type']='application/json';}const r=await fetch(base+'/api.php?'+new URLSearchParams({action,...params}),{method:data===undefined?'GET':'POST',headers,body});const cookie=r.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];const text=await r.text();let json;try{json=JSON.parse(text);}catch{}return {status:r.status,text,json};}}

const {readFile}=await import('node:fs/promises');
const a=new Client();a.csrf=(await a.request('me')).json.csrf;await a.request('login',{email:'a@example.test',password:'New-test-pass-123!'});
const c=new Client();c.token=(await a.request('rotate_token',{})).json.token;
let countBefore=(await a.request('list')).json.notes.length;
let r=await c.request('clip',{title:'Invalid image',screenshot:'data:image/jpeg;base64,'+Buffer.from('not a JPEG').toString('base64')});check(r.status===400,'malformed screenshot rejected');check((await a.request('list')).json.notes.length===countBefore,'failed screenshot does not create note');
const bytes=await readFile(new URL('./screenshot.jpg',import.meta.url));
r=await c.request('clip',{title:'Screenshot clip',source_url:'https://example.org',allow_duplicate:true,screenshot:'data:image/jpeg;base64,'+bytes.toString('base64')});check(r.status===201,'screenshot clip created');const n=(await a.request('get',undefined,{id:r.json.id})).json.note;check(n.attachments.length===1&&n.attachments[0].mime==='image/jpeg','screenshot attached');
check((await a.request('set_mail_code',{code:'new-code7'})).status===200,'custom code lock save');
console.log(count+' screenshot and code checks passed');
