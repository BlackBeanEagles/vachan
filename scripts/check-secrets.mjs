import {readFile,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const raw=await readFile('.dev.vars','utf8').catch(()=>''),keys=raw.split(/\r?\n/).filter(x=>/^[A-Z_]*API_KEY=.+/.test(x)).map(x=>x.slice(x.indexOf('=')+1));
const ignored=new Set(['node_modules','.git','.sites-runtime','.wrangler','.next','.vinext','work','outputs']);let checked=0;const matches=[];
async function walk(path){for(const entry of await readdir(path,{withFileTypes:true})){if(ignored.has(entry.name)||entry.name.startsWith('.env')||entry.name.startsWith('.dev.vars'))continue;const target=path+'/'+entry.name;if(entry.isDirectory())await walk(target);else{const content=await readFile(target);checked++;if(keys.some(key=>content.includes(Buffer.from(key))))matches.push(target);}}}
await walk('.');
let ignoredByGit=false;
try{ignoredByGit=execFileSync('git',['check-ignore','.dev.vars'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim().endsWith('.dev.vars');}catch{}
console.log(JSON.stringify({checkedFiles:checked,secretMatches:matches,localSecretsIgnoredByGit:ignoredByGit}));
if(matches.length||!ignoredByGit)process.exitCode=1;
