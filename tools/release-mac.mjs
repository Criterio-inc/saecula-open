// Skivavbild för en färdigbyggd och signerad app: notariserar appen, bygger en APFS-avbild med bara appen och genvägen
// till Program, provar att appen håller sin signatur efter en kopiering som Finders, och notariserar avbilden.
// Kör: node tools/release-mac.mjs <Saecula.app> <ny utmapp> <dmg-namn> --signing-identity SHA1
// Notariseringen använder profilen Saecula-Notary i inloggningsnyckelringen; inga lösenord passerar skriptet.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,existsSync,writeFileSync,mkdirSync,symlinkSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {parseArgs} from 'node:util';

const {positionals:[appPath,outDir,dmgName],values}=parseArgs({allowPositionals:true,options:{'signing-identity':{type:'string'}}});
if(!appPath||!outDir||!dmgName||!values['signing-identity'])throw new Error('Usage: node tools/release-mac.mjs <Saecula.app> <new output dir> <name.dmg> --signing-identity SHA1');
const out=resolve(outDir),stage=join(out,'image'),app=join(stage,'Saecula.app'),dmg=join(out,dmgName),identity=values['signing-identity'];
const keychain=['--keychain-profile','Saecula-Notary','--keychain',join(process.env.HOME,'Library/Keychains/login.keychain-db')];
const run=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
const log=(text)=>console.log(`· ${text}`);
if(existsSync(out))throw new Error('The output folder exists already; choose a new one so earlier releases are kept.');
// Avbildens innehåll: en kopia av appen (ditto behåller signaturen) och genvägen till Program.
mkdirSync(stage,{recursive:true});execFileSync('ditto',[resolve(appPath),app]);symlinkSync('/Applications',join(stage,'Applications'));

function verifyCopy(source,label){
  // Finder kopierar med ditto-liknande semantik; signaturen ska hålla efter kopian.
  const temp=mkdtempSync(join(tmpdir(),'saecula-copy-'));
  try{run('ditto',[source,join(temp,'Saecula.app')]);run('codesign',['--verify','--deep','--strict',join(temp,'Saecula.app')]);log(`signaturen håller efter kopiering (${label})`);}
  finally{rmSync(temp,{recursive:true,force:true});}
}
function notarize(path,label){
  const result=JSON.parse(run('xcrun',['notarytool','submit',path,...keychain,'--wait','--output-format','json']));
  writeFileSync(join(out,`${label}-submission.json`),JSON.stringify(result,null,2)+'\n');
  if(result.status!=='Accepted'){run('xcrun',['notarytool','log',result.id,...keychain,join(out,`${label}-notary-log.json`)]);throw new Error(`${label}: Apple answered ${result.status}; see ${label}-notary-log.json`);}
  log(`${label} notariserad (${result.id})`);return result.id;
}

run('codesign',['--verify','--deep','--strict',app]);verifyCopy(app,'appen');
const zip=join(out,'Saecula-notarization.zip');run('ditto',['-c','-k','--keepParent',app,zip]);
const appId=notarize(zip,'app');run('xcrun',['stapler','staple',app]);log('appens biljett bifogad');
verifyCopy(app,'appen med biljett');
// Fönstret i avbilden: bakgrundsbild med pil, appen till vänster och Program till höger, utan verktygsrader.
// Byggs skrivbar, ställs i ordning av Finder och komprimeras sedan.
const volume='/Volumes/Saecula';
if(existsSync(volume))throw new Error('A volume named Saecula is mounted; eject it first (it may be an open Saecula disk image).');
mkdirSync(join(stage,'.background'));execFileSync('cp',[join(process.cwd(),'src-tauri/dmg/background.tiff'),join(stage,'.background/background.tiff')]);
const rw=join(out,'layout.dmg');
for(let attempt=1;;attempt++){
  try{run('hdiutil',['create','-volname','Saecula','-srcfolder',stage,'-format','UDRW',rw]);break;}
  catch(error){if(attempt>=4)throw error;log('hdiutil var upptaget, försöker igen');execFileSync('sleep',['8']);}
}
run('hdiutil',['attach','-readwrite','-noverify','-noautoopen',rw]);
try{
  run('osascript',['-e',`tell application "Finder"
    tell disk "Saecula"
      open
      set current view of container window to icon view
      set toolbar visible of container window to false
      set statusbar visible of container window to false
      set bounds of container window to {200, 120, 860, 548}
      set opts to the icon view options of container window
      set arrangement of opts to not arranged
      set icon size of opts to 104
      set text size of opts to 13
      set background picture of opts to file ".background:background.tiff"
      set position of item "Saecula.app" of container window to {165, 230}
      set position of item "Applications" of container window to {495, 230}
      update without registering applications
      delay 2
      close
    end tell
  end tell`]);
  execFileSync('sync');log('fönstrets layout satt');
}finally{run('hdiutil',['detach',volume]);}
run('hdiutil',['convert',rw,'-format','UDZO','-o',dmg]);rmSync(rw);
const mount=mkdtempSync(join(tmpdir(),'saecula-dmg-'));
try{
  run('hdiutil',['attach','-nobrowse','-readonly','-mountpoint',mount,dmg]);
  if(!run('diskutil',['info',mount]).includes('APFS'))throw new Error('The disk image is not APFS');
  verifyCopy(join(mount,'Saecula.app'),'från avbilden');
}finally{try{run('hdiutil',['detach',mount]);}catch{}rmSync(mount,{recursive:true,force:true});}
run('codesign',['--sign',identity,'--timestamp',dmg]);
const dmgId=notarize(dmg,'dmg');run('xcrun',['stapler','staple',dmg]);
execFileSync('spctl',['-a','-t','open','--context','context:primary-signature',dmg]);log('Gatekeeper godkänner avbilden');
const sha=run('shasum',['-a','256',dmg]).split(' ')[0];
console.log(JSON.stringify({dmg,sha256:sha,appNotaryId:appId,dmgNotaryId:dmgId},null,2));
