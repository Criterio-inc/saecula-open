import {readFileSync,writeFileSync,existsSync,mkdirSync,copyFileSync} from 'node:fs';
import {rulerCatalogSchema} from '../src/data/rulerSchema';
const root=new URL('../',import.meta.url);
const pieces=['west','central','east'].map((part)=>rulerCatalogSchema.parse(JSON.parse(readFileSync(new URL(`tools/sources/rulers-${part}.json`,root),'utf8'))));
const result=rulerCatalogSchema.parse({rulers:pieces.flatMap((part)=>part.rulers),governments:pieces.flatMap((part)=>part.governments),sources:pieces.flatMap((part)=>part.sources)});
if(new Set(result.governments.map((government)=>government.countryId)).size!==result.governments.length)throw new Error('Duplicate government country ID');
const rulers=new Set(result.rulers.map((ruler)=>ruler.id)),sources=new Set(result.sources.map((source)=>source.id));
if(rulers.size!==result.rulers.length||sources.size!==result.sources.length) throw new Error('Duplicate ruler or source ID');
for(const government of result.governments){if(government.rulerId&&!rulers.has(government.rulerId)||government.regentId&&!rulers.has(government.regentId)||government.heirId&&!rulers.has(government.heirId))throw new Error('Missing ruler reference');}
for(const item of [...result.rulers,...result.governments])for(const source of item.source)if(!sources.has(source))throw new Error(`Unknown ruler source ${source}`);
const destination=new URL('data/rulers.json',root);
if(existsSync(destination)){const backup=new URL('.source-backups/',root);mkdirSync(backup,{recursive:true});copyFileSync(destination,new URL(`rulers-${Date.now()}.json`,backup));}
writeFileSync(destination,JSON.stringify(result,null,2)+'\n');
console.log(`${result.rulers.length} personer, ${result.governments.length} styresposter, ${result.sources.length} referenser. Inga historiska betyg eller framtvingade dödsdatum.`);
