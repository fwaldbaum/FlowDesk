// node render.mjs <outDir> <t,t,...>  or  <outDir> range <worker> <workers> <fps>
import {createRequire} from 'module';import fs from 'fs';import http from 'http';import path from 'path';
const {chromium}=createRequire('/opt/node22/lib/node_modules/')('playwright');
const web=path.resolve('web'),srv=http.createServer((q,r)=>{const f=path.join(web,q.url==='/'?'index.html':q.url.split('?')[0]);r.setHeader('content-type',{'.js':'text/javascript','.html':'text/html','.json':'application/json'}[path.extname(f)]||'application/octet-stream');fs.readFile(f,(e,d)=>{if(e)r.statusCode=404;r.end(d)})}).listen(0);
const [,,out,a,w,n,fps]=process.argv;fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage();p.on('pageerror',e=>{console.log('ERR',e.stack);process.exit(1)});p.on('console',m=>console.log(m.text().slice(0,300)));
await p.goto('http://localhost:'+srv.address().port);await p.waitForFunction('window.ready||window.err',null,{timeout:25000,polling:200});const e=await p.evaluate('window.err');if(e){console.log(e);process.exit(1)}
const grab=async(t,f)=>{const d=await p.evaluate(t=>{draw(t);return document.querySelector('canvas').toDataURL('image/jpeg',.93)},t);fs.writeFileSync(f,Buffer.from(d.split(',')[1],'base64'))};
if(a==='range'){const N=Math.round(await p.evaluate('END')*fps);for(let i=+w;i<N;i+=+n){const f=`${out}/${String(i).padStart(5,'0')}.jpg`;if(!fs.existsSync(f))await grab(i/fps+1e-4,f)}}
else{const s=Date.now();const T=a.split(',').map(Number);for(const[i,t]of T.entries())await grab(t,`${out}/${String(i).padStart(3,'0')}.jpg`);console.log('ms/frame',(Date.now()-s)/T.length)}
await b.close();srv.close();
