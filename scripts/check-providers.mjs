import {readFile,writeFile} from 'node:fs/promises';
const path=new URL('../.dev.vars',import.meta.url);
const content=await readFile(path,'utf8');
const vars=Object.fromEntries(content.split(/\r?\n/).filter(x=>x&&!x.startsWith('#')).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),x.slice(i+1)];}));
try{
  const response=await fetch('https://api.featherless.ai/v1/models',{headers:{Authorization:'Bearer '+vars.FEATHERLESS_API_KEY},signal:AbortSignal.timeout(30000)});
  if(!response.ok){console.log(JSON.stringify({status:response.status}));process.exitCode=1;}
  else{
    const data=await response.json();const ids=data.data.map(x=>x.id);
    const candidates=ids.filter(x=>/Qwen.*(27B|30B|32B|235B)|GLM-5|DeepSeek-V3/i.test(x));
    console.log(JSON.stringify({modelCount:ids.length,candidates:candidates.slice(0,45)}));
    const chosen=['Qwen/Qwen3.8-27B','Qwen/Qwen3-235B-A22B-Instruct-2507','Qwen/Qwen3-30B-A3B-Instruct-2507','Qwen/Qwen2.5-72B-Instruct'].find(x=>ids.includes(x))??candidates[0];
    if(chosen){await writeFile(path,content.replace(/^FEATHERLESS_MODEL=.*$/m,'FEATHERLESS_MODEL='+chosen));console.log(JSON.stringify({chosen}));}
  }
}catch(error){console.log(JSON.stringify({error:error.message}));process.exitCode=1;}
