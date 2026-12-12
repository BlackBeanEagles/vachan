import {readFile,writeFile} from 'node:fs/promises';
const raw=await readFile('.dev.vars','utf8');const vars=Object.fromEntries(raw.split(/\r?\n/).filter(x=>x&&!x.startsWith('#')).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),x.slice(i+1)];}));
const audio=await readFile(new URL('../../../work/gnani-smoke.wav',import.meta.url));
const form=new FormData();form.set('audio_file',new File([audio],'synthetic-test.wav',{type:'audio/wav'}));form.set('model','prisma-v3.0');form.set('language_code','en-IN');form.set('format','transcribe');
const response=await fetch('https://api.vachana.ai/stt/v3',{method:'POST',headers:{'X-API-Key-ID':vars.GNANI_API_KEY},body:form,signal:AbortSignal.timeout(45000)});
if(!response.ok){console.log(JSON.stringify({status:response.status}));process.exitCode=1;}
else{const data=await response.json();const result={provider:'Gnani',model:'prisma-v3.0',syntheticSpeech:true,transcript:data.transcript,requestId:data.request_id,passed:/eight hundred|800/i.test(data.transcript??'')};console.log(JSON.stringify(result));await writeFile('work/voice-evaluation.json',JSON.stringify(result,null,2));if(!result.passed)process.exitCode=1;}
