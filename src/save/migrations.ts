import {worldSchema,type World} from '../data/worldSchema';
import type {CampaignRules} from '../data/mods';
import type {AtlasMap} from '../data/mapSchema';
import {createWorld} from '../sim/world';
import {WorldSession} from '../sim/session';
export interface MigrationReport {fromVersion:number;originalFingerprint:string;addedSystems:string[]}
/** Version two starts new campaigns. Original version-one files remain playable in its preserved release. */
export function migrateWorld(raw:unknown,version:number,rules:CampaignRules,map:AtlasMap):{world:World;report:MigrationReport|null}{
 if(version<=7)throw new Error('V1_SAVE_REQUIRES_VERSION_ONE');
 if(version===8)throw new Error('TEN_B_SAVE_REQUIRES_RELEASE');
 if(version===9)throw new Error('TEN_C_SAVE_REQUIRES_RELEASE');
 if(version===10)throw new Error('TEN_D_SAVE_REQUIRES_RELEASE');
 if(version!==11)throw new Error('UNKNOWN_SAVE_VERSION');
 const world=worldSchema.parse(raw);if(world.fingerprint!==rules.scenario.fingerprint)throw new Error('INCOMPATIBLE_SAVE');
 const verifier=new WorldSession(createWorld(rules.config,map,rules.scenario),rules.scenario,map);
 if(verifier.handle({id:1,type:'restore',world}))throw new Error('INVALID_SAVE');
 return {world:verifier.world,report:null};
}
