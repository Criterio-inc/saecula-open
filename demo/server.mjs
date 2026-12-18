import {createServer} from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';

const base=dirname(fileURLToPath(import.meta.url)),root=await realpath(resolve(base,'dist'));
const args=process.argv.slice(2),portArg=args.find(a=>a.startsWith('--port=')),port=portArg?Number(portArg.slice(7)):5188;
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid local port');
const release=JSON.parse(await readFile(resolve(base,'RELEASE.json'),'utf8'));
{
 const manifest=JSON.parse(await readFile(resolve(base,'SHA256.json'),'utf8'));
 for(const [name,expected] of Object.entries(manifest)){
  const path=resolve(base,name);if(!path.startsWith(base+sep))throw new Error('Invalid manifest path');
  const actual=createHash('sha256').update(await readFile(path)).digest('hex');
  if(actual!==expected){console.error(`En fil stämmer inte med demopaketet: ${name}. Packa upp originalet igen.`);process.exit(1);}
 }
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.wav':'audio/wav','.mp3':'audio/mpeg','.wasm':'application/wasm','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-cache');
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Allow':'GET, HEAD'});res.end();return;}
 try{
  const requestPath=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(requestPath==='/__saecula_demo'){res.writeHead(200,{'Content-Type':'application/json'});res.end(req.method==='HEAD'?undefined:JSON.stringify({build:release.build,sourceRevision:release.sourceRevision,platform:release.platform}));return;}
  const candidate=resolve(root,requestPath==='/'?'index.html':requestPath.slice(1));
  if(!candidate.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  const path=await realpath(candidate);if(!path.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  const info=await stat(path);if(!info.isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':types[extname(path)]??'application/octet-stream','Content-Length':info.size});
  if(req.method==='HEAD')res.end();else{const stream=createReadStream(path);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);}
 }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
function openBrowser(){if(args.includes('--no-open'))return;const url=`http://127.0.0.1:${port}/`,command=process.platform==='darwin'?'/usr/bin/open':process.platform==='win32'?'rundll32.exe':'xdg-open',parameters=process.platform==='win32'?['url.dll,FileProtocolHandler',url]:[url];const child=spawn(command,parameters,{stdio:'ignore',detached:true});child.on('error',()=>console.log(`Öppna ${url} i webbläsaren.`));child.unref();}
server.on('error',async error=>{
 if(error.code==='EADDRINUSE'){
  try{const response=await fetch(`http://127.0.0.1:${port}/__saecula_demo`,{signal:AbortSignal.timeout(2000)}),active=await response.json();if(active.build===release.build&&active.sourceRevision===release.sourceRevision){console.log('Samma Saecula-demo är redan igång. Öppnar spelet.');openBrowser();return;}}catch{}
  console.error(`Adressen används redan. Stäng det tidigare startfönstret och försök igen. Dina sparningar finns kvar. (${port})`);
 }else console.error('Spelet kunde inte startas:',error.message);
 process.exitCode=1;
});
server.listen(port,'127.0.0.1',()=>{
 console.log(`\nSaecula · ${release.build}\n\nSpelet är klart: http://127.0.0.1:${port}/\n\nLåt det här fönstret vara öppet medan du spelar.\nSpara i spelet innan du stänger fönstret eller trycker Ctrl+C.\nSpelet körs på din dator. Inget skickas automatiskt.\n`);openBrowser();
});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{server.close(()=>process.exit(0));server.closeAllConnections();});
