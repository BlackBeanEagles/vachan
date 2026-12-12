import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base='http://127.0.0.1:5173';let passed=0;
const check=(condition,message)=>{assert.ok(condition,message);passed++;};
let response=await fetch(base+'/api/workspace');check(response.status===401,'anonymous API must reject access');
response=await fetch(base+'/api/workspace',{headers:{'oai-authenticated-user-id':'forged','oai-authenticated-user-email':'forged@test.invalid'}});check(response.status===401,'raw identity headers must be scrubbed in local preview');
response=await fetch(base+'/signin-with-chatgpt?return_to=/',{redirect:'manual'});const cookie=response.headers.get('set-cookie')?.split(';')[0];check(!!cookie,'loopback sign-in must set its test cookie');
response=await fetch(base+'/api/workspace',{headers:{cookie}});check(response.status===200,'signed-in workspace must load');const state=await response.json();check(state.connections.some(c=>c.id==='featherless'&&c.configured),'server connection status must be available');
response=await fetch(base+'/api/workspace',{method:'POST',headers:{cookie,'content-type':'application/json',origin:'https://attacker.test'},body:JSON.stringify({op:'confirm',caseId:state.state.cases[0].id})});check(response.status===403,'cross-origin HTTP mutation must be rejected');
const secrets=(await readFile('.dev.vars','utf8')).split(/\r?\n/).filter(x=>/API_KEY=.+/.test(x)).map(x=>x.slice(x.indexOf('=')+1));
for(const path of ['/.dev.vars','/@fs/'+process.cwd().replaceAll('\\','/')+'/.dev.vars','/.sites-runtime/vachan.sqlite','/work/local-api/workspace.js']){response=await fetch(base+path);const text=await response.text();check(response.status>=400&&secrets.every(key=>!text.includes(key)),'private local file must not be served: '+path);}
console.log(JSON.stringify({passed,scope:'HTTP authentication, request origin, connection status, and private-file exposure checks'}));
