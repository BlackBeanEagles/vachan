// Lightweight Windows preview. Production still uses the supplied Vinext/Cloudflare build.
import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import {readFile,mkdir} from 'node:fs/promises';
import {AsyncLocalStorage} from 'node:async_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
await mkdir('.sites-runtime',{recursive:true});await mkdir('work/local-api',{recursive:true});
const db=new DatabaseSync('.sites-runtime/vachan.sqlite');
const exists=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='workspaces'").get();
if(!exists)db.exec(await readFile('drizzle/0000_workspace.sql','utf8'));
class Prepared{constructor(sql){this.sql=sql;this.args=[];}bind(...args){this.args=args;return this;}async first(){return db.prepare(this.sql).get(...this.args)??null;}async run(){const result=db.prepare(this.sql).run(...this.args);return {meta:{changes:Number(result.changes)}};}}
const raw=await readFile('.dev.vars','utf8').catch(()=>''),secrets=Object.fromEntries(raw.split(/\r?\n/).filter(x=>x&&!x.startsWith('#')).map(x=>{const i=x.indexOf('=');return[x.slice(0,i),x.slice(i+1)];}));
globalThis.__vachanLocalEnv={...secrets,DB:{prepare:sql=>new Prepared(sql)}};
globalThis.__vachanLocalHeaders=new AsyncLocalStorage();
await build({entryPoints:{workspace:'app/api/workspace/route.ts',share:'app/api/share/route.ts',voice:'app/api/voice/route.ts',review:'app/api/review/[token]/route.ts',auth:'scripts/vite/local-auth.ts'},outdir:'work/local-api',bundle:true,platform:'node',format:'esm',external:['vite'],logLevel:'error',plugins:[{name:'local-platform',setup(b){b.onResolve({filter:/^#vachan-platform$/},()=>({path:resolve("lib/platform-sites.ts")}));b.onResolve({filter:/^(cloudflare:workers|next\/headers|next\/navigation)$/},args=>({path:args.path,namespace:'local-platform'}));b.onLoad({filter:/.*/,namespace:'local-platform'},args=>({contents:args.path==='cloudflare:workers'?'export const env=globalThis.__vachanLocalEnv;':args.path==='next/headers'?'export async function headers(){return globalThis.__vachanLocalHeaders.getStore()??new Headers();}':'export function redirect(path){throw new Error("Redirect: "+path);}',loader:'js'}));}}]});
const modules=Object.fromEntries(await Promise.all(['workspace','share','voice','review','auth'].map(async name=>[name,await import(pathToFileURL(resolve(`work/local-api/${name}.js`)).href)])));
const apiPlugin={name:'vachan-local-api',configureServer(server){server.middlewares.use(async(req,res,next)=>{
  const url=new URL(req.url??'/','http://'+req.headers.host);
  if(url.pathname==='/'||url.pathname==='/workspace'||url.pathname.startsWith('/review/')){req.url='/local-preview/index.html';return next();}
  if(!url.pathname.startsWith('/api/'))return next();
  const name=url.pathname.split('/')[2],route=modules[name],method=req.method??'GET';
  if(!route||!['GET','POST'].includes(method)||!route[method]){res.statusCode=404;res.end('Not found');return;}
  try{
    let length=0;const chunks=[];
    for await(const chunk of req){length+=chunk.length;if(length>9*1024*1024){res.statusCode=413;res.end('Request too large');return;}chunks.push(chunk);}
    const request=new Request(url,{method,headers:req.headers,...(method==='POST'?{body:Buffer.concat(chunks)}:{})});
    const context={params:Promise.resolve({token:url.pathname.split('/')[3]??''})};
    const response=await globalThis.__vachanLocalHeaders.run(request.headers,()=>route[method](request,context));
    res.statusCode=response.status;for(const[key,value]of response.headers)res.setHeader(key,value);
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch(error){console.error('Local request failed:',error.message);res.statusCode=500;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:'Local preview request failed.'}));}
});}};
const server=await createServer({configFile:false,root:process.cwd(),plugins:[react(),modules.auth.localAuth(),apiPlugin],server:{host:'127.0.0.1',port:5173,strictPort:true,fs:{deny:['.env','.env.*','.dev.vars*','**/.git/**','**/.sites-runtime/**','**/work/**']}},css:{postcss:{plugins:[]}},optimizeDeps:{exclude:['pdfjs-dist']}});
await server.listen();server.printUrls();
const shutdown=async()=>{await server.close();db.close();process.exit(0);};process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
