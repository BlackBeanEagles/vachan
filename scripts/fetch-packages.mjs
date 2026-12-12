import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await mkdir('work/dep-cache',{recursive:true});
for(const [name,version] of [['pdfjs-dist','5.7.284'],['next','16.3.4']]){
  const meta=await(await fetch(`https://registry.npmjs.org/${name}/${version}`,{signal:AbortSignal.timeout(20000)})).json();
  const [algorithm,wanted]=meta.dist.integrity.split('-');const cached=await readFile(`work/dep-cache/${name}.tgz`).catch(()=>null);
  if(cached&&createHash(algorithm).update(cached).digest('base64')===wanted){console.log(JSON.stringify({name,verified:true,cached:true}));continue;}
  const url=new URL(meta.dist.tarball);if(url.protocol!=='https:'||url.hostname!=='registry.npmjs.org')throw new Error('Unexpected package host');
  const head=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(20000)});
  const probe=await fetch(url,{headers:{Range:'bytes=0-0'},signal:AbortSignal.timeout(20000)});const size=Number(head.headers.get('content-length'))||Number(probe.headers.get('content-range')?.split('/')[1]);await probe.body?.cancel();
  if(probe.status!==206||!size){console.log(JSON.stringify({name,rangeSupport:false,status:probe.status}));process.exit(1);}
  const count=size>20000000?32:12,step=Math.ceil(size/count);console.log(JSON.stringify({name,downloadBytes:size,parallelParts:count}));
  const chunks=await Promise.all(Array.from({length:count},async(_,i)=>{const start=i*step,end=Math.min(size-1,start+step-1);if(start>=size)return Buffer.alloc(0);const partPath=`work/dep-cache/${name}-${count}-${i}.part`,saved=await readFile(partPath).catch(()=>null);if(saved?.length===end-start+1)return saved;const response=await fetch(url,{headers:{Range:`bytes=${start}-${end}`},signal:AbortSignal.timeout(120000)});if(response.status!==206)throw new Error('Partial download was not honored');const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length!==end-start+1)throw new Error('Partial download length mismatch');await writeFile(partPath,bytes);return bytes;}));
  const data=Buffer.concat(chunks);const digest=createHash(algorithm).update(data).digest('base64');if(data.length!==size||digest!==wanted)throw new Error('Package integrity mismatch');
  await writeFile(`work/dep-cache/${name}.tgz`,data);console.log(JSON.stringify({name,verified:true,bytes:data.length}));
}
