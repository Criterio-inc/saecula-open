import {cp,mkdir,readFile,readdir,writeFile,chmod,stat,symlink} from 'node:fs/promises';
import {resolve,join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';

const {positionals:[output,runtimeRoot],values}=parseArgs({allowPositionals:true,options:{'dist-root':{type:'string'},'signing-identity':{type:'string'},'team-id':{type:'string'},local:{type:'boolean',default:false}}});
if(!output||!runtimeRoot)throw new Error('Usage: node tools/package-demo.mjs /absolute/new-output /absolute/verified-runtimes --signing-identity SHA1 --team-id TEAMID (or explicit --local for local tests only)');
const identity=values['signing-identity'],team=values['team-id'];
if(!values.local&&(!identity||!team))throw new Error('Distribution builds require Developer ID signing. Use --local explicitly only for non-distributable local tests.');
if(identity&&(!/^[a-f0-9]{40}$/i.test(identity)||!team||!/^[A-Z0-9]{10}$/.test(team)))throw new Error('Invalid public signing identity or team ID');
if(values.local&&identity)throw new Error('Choose Developer ID signing or explicit local mode');
const root=process.cwd(),dist=resolve(values['dist-root']??'dist'),dest=resolve(output),runtime=resolve(runtimeRoot),stage=join(dest,'image'),app=join(stage,'Saecula.app'),contents=join(app,'Contents'),resources=join(contents,'Resources');
try{await stat(dest);throw new Error('Output exists; preserve the earlier package and choose a new destination.');}catch(error){if(error.code!=='ENOENT')throw error;}
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),build=JSON.parse(await readFile(join(root,'data/feedback.json'),'utf8')).build,config=JSON.parse(await readFile(join(root,'data/game.json'),'utf8'));
if(build!=='0.3.1-atlas-1')throw new Error('Unexpected demo build');
const expected={'darwin-arm64':'8294b7aa9b03997481c06babf1e8b270c859358f27da57a11509afe537ac381d','darwin-x64':'d1b5e999db158c62fe8f7267a4476b035d8bd93b1a605bac24a3f0dd166e3316'};
for(const [arch,hash] of Object.entries(expected)){const archive=await readFile(join(runtime,`node-v24.19.0-${arch}.tar.gz`));if(createHash('sha256').update(archive).digest('hex')!==hash)throw new Error('Runtime archive mismatch');}
// Re-extract the already verified archives. Never package unchecked loose binaries.
const compiled=join(dest,'runtime-build');await mkdir(compiled,{recursive:true});
for(const arch of Object.keys(expected))execFileSync('tar',['-xzf',join(runtime,`node-v24.19.0-${arch}.tar.gz`),'-C',compiled]);
for(const arch of ['arm64','x86_64'])execFileSync('xcrun',['swiftc','-parse-as-library','-target',`${arch}-apple-macos26.0`,'-module-cache-path',join(compiled,'swift-cache'),join(root,'demo/macos/Launcher.swift'),'-o',join(compiled,`Launcher-${arch}`)]);
await mkdir(join(contents,'MacOS'),{recursive:true});await mkdir(resources);await stat(join(dist,'index.html'));await cp(dist,join(resources,'dist'),{recursive:true});
for(const name of ['server.mjs','hjalp.html','spelarprov.html'])await cp(join(root,'demo',name),join(resources,name));
await cp(join(root,'data/locales'),join(resources,'locales'),{recursive:true});await cp(join(root,'CREDITS.md'),join(resources,'CREDITS.md'));
for(const arch of Object.keys(expected)){const source=join(compiled,`node-v24.19.0-${arch}`),target=join(resources,'runtime',arch);await mkdir(target,{recursive:true});await cp(join(source,'LICENSE'),join(target,'LICENSE'));}
await cp(join(compiled,'node-v24.19.0-darwin-arm64/LICENSE'),join(resources,'runtime/NODE-LICENSE.txt'));
await mkdir(join(contents,'Helpers'));
const helper=join(contents,'Helpers','saecula-node');
execFileSync('xcrun',['lipo','-create',...Object.keys(expected).map(arch=>join(compiled,`node-v24.19.0-${arch}/bin/node`)),'-output',helper]);await chmod(helper,0o755);
// Sign nested executable code before the outer app. JIT is disabled at launch,
// so neither the launcher nor the local file server needs runtime exceptions.
// Filnamn med å/ä/ö byter form när Finder kopierar appen, och då räknas signaturen som bruten. Bara ASCII i paketet.
{const bad=[];async function names(dir){for(const entry of await readdir(dir,{withFileTypes:true})){if(/[^\x20-\x7e]/.test(entry.name))bad.push(join(dir,entry.name));if(entry.isDirectory())await names(join(dir,entry.name));}}await names(app);if(bad.length)throw new Error(`Non-ASCII file names in the app bundle: ${bad.slice(0,5).join(', ')}`);}
const sign=(path)=>execFileSync('codesign',['--force','--sign',identity??'-',...(identity?['--options','runtime','--timestamp']:[]),path],{stdio:'pipe'});
sign(helper);
const executable=join(contents,'MacOS','Saecula');execFileSync('xcrun',['lipo','-create',join(compiled,'Launcher-arm64'),join(compiled,'Launcher-x86_64'),'-output',executable]);await chmod(executable,0o755);
execFileSync('xcrun',['swift','-module-cache-path',join(compiled,'swift-icon-cache'),join(root,'demo/macos/CreateIcon.swift'),join(dest,'Saecula.iconset')]);execFileSync('iconutil',['-c','icns',join(dest,'Saecula.iconset'),'-o',join(resources,'Saecula.icns')]);
await writeFile(join(contents,'Info.plist'),`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>CFBundleName</key><string>Saecula</string><key>CFBundleDisplayName</key><string>Saecula</string><key>CFBundleIdentifier</key><string>se.criteroconsulting.saecula.demo</string><key>CFBundleExecutable</key><string>Saecula</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>0.3.1</string><key>CFBundleVersion</key><string>5</string><key>LSMinimumSystemVersion</key><string>26.0</string><key>CFBundleIconFile</key><string>Saecula.icns</string><key>NSHighResolutionCapable</key><true/><key>NSPrincipalClass</key><string>NSApplication</string></dict></plist>\n`);
const release={name:config.name,build,sourceRevision:revision,builtAt:new Date().toISOString(),platform:'darwin-universal',minimumMacOS:'26.0',architectures:['arm64','x86_64'],signing:{mode:identity?'developer-id':'local-only',teamIdentifier:team??null,requiresNotarization:Boolean(identity)},runtimeJit:false,runtimes:Object.entries(expected).map(([arch,sha256])=>({version:'24.19.0',source:`https://nodejs.org/dist/v24.19.0/node-v24.19.0-${arch}.tar.gz`,archiveSHA256:sha256})),saveFormat:11,gameRules:'Atlas 1444 with realm goals; no demo bonuses or simulation changes'};
await writeFile(join(resources,'RELEASE.json'),JSON.stringify(release,null,2)+'\n');
const manifest={};async function visit(dir){for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const path=join(dir,entry.name);if(entry.isDirectory())await visit(path);else if(entry.isFile())manifest[relative(resources,path).replaceAll('\\','/')]=createHash('sha256').update(await readFile(path)).digest('hex');else throw new Error('Unexpected package symlink');}}
await visit(resources);await writeFile(join(resources,'SHA256.json'),JSON.stringify(manifest,null,2)+'\n');
sign(app);execFileSync('codesign',['--verify','--deep','--strict',app],{stdio:'pipe'});
if(identity){for(const path of [helper,app]){const checked=spawnSync('codesign',['-d','--verbose=4',path],{encoding:'utf8'}),details=checked.stderr;if(checked.status!==0||!details.includes('Authority=Developer ID Application:')||!details.includes(`TeamIdentifier=${team}`)||!details.includes('runtime')||!details.includes('Timestamp='))throw new Error('Developer ID, team, hardened runtime or secure timestamp check failed');}}
// Skivavbilden innehåller bara appen och genvägen till Program, som vanliga Mac-appar.
await symlink('/Applications',join(stage,'Applications'));
console.log(JSON.stringify({stage,app,files:Object.keys(manifest).length,release},null,2));
