import assert from 'node:assert/strict';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const [appArg,urlArg,dmgArg,outputArg]=process.argv.slice(2);
if(!appArg||!urlArg||!dmgArg||!outputArg)throw new Error('Usage: node tools/verify-demo-package.mjs app local-url dmg output-json');
const app=resolve(appArg),resources=join(app,'Contents/Resources'),base=new URL(urlArg);assert.equal(base.hostname,'127.0.0.1');assert.equal(base.protocol,'http:');
const release=JSON.parse(await readFile(join(resources,'RELEASE.json'),'utf8')),manifest=JSON.parse(await readFile(join(resources,'SHA256.json'),'utf8'));
for(const [name,expected] of Object.entries(manifest)){const path=resolve(resources,name);assert.ok(path.startsWith(resources+'/'));assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),expected,name);}
execFileSync('codesign',['--verify','--deep','--strict',app]);
const architectures=execFileSync('xcrun',['lipo','-archs',join(app,'Contents/MacOS/Saecula')],{encoding:'utf8'}).trim().split(/\s+/);assert.ok(architectures.includes('arm64')&&architectures.includes('x86_64'));
const minimum=execFileSync('/usr/libexec/PlistBuddy',['-c','Print :LSMinimumSystemVersion',join(app,'Contents/Info.plist')],{encoding:'utf8'}).trim();assert.equal(minimum,'26.0');
const active=await(await fetch(new URL('/__saecula_demo',base))).json();assert.equal(active.sourceRevision,release.sourceRevision);assert.equal(active.build,release.build);
const home=await fetch(base),html=await home.text();assert.equal(home.status,200);assert.match(home.headers.get('content-type'),/text\/html/);assert.match(html,/id="root"/);assert.match(html,/type="module"[^>]*src="\/assets\//);
const worker=Object.keys(manifest).find(name=>name.startsWith('dist/assets/simulation.worker-')&&name.endsWith('.js'));assert.ok(worker);const script=await fetch(new URL(worker.slice(4),base));assert.equal(script.status,200);assert.match(script.headers.get('content-type'),/javascript/);
const checks=[];for(const [path,options,status] of [['/missing-demo-file',{},404],['/RELEASE.json',{},404],['/..%2fRELEASE.json',{},403],['/',{method:'POST'},405],['/',{method:'HEAD'},200]]){const response=await fetch(new URL(path,base),options);assert.equal(response.status,status,path);checks.push({path,method:options.method??'GET',status:response.status});}
const report={checkedAt:new Date().toISOString(),release,host:{macOS:execFileSync('sw_vers',['-productVersion'],{encoding:'utf8'}).trim(),architecture:process.arch},filesVerified:Object.keys(manifest).length,codeSignatureIntegrity:true,signatureType:release.signing?.mode==='developer-id'?'Developer ID; notarization requires separate distribution verification':'ad hoc; not Developer ID or notarized',architectures,minimumMacOS:minimum,servedFrom:app,localURL:base.href,activeBuild:active,htmlStatus:home.status,workerStatus:script.status,checks,diskImage:{file:resolve(dmgArg),bytes:(await stat(dmgArg)).size,sha256:createHash('sha256').update(await readFile(dmgArg)).digest('hex')},limitations:['Apple-chip host tested; Intel launcher compiled but not tested on physical Intel hardware.','Host macOS version is recorded; macOS 26 target is not a physical Tahoe compatibility test.','Fresh downloaded/quarantined distribution must be verified separately.']};
await writeFile(outputArg,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({filesVerified:report.filesVerified,diskImage:report.diskImage,checks:checks.length},null,2));
