// Fredsvillkor som motparten går med på: används av de andra rikena och av spelarens snabbval.
import type {World,Scenario} from '../../../data/worldSchema';
import {emptyPeace,type PeaceTerms,type War} from '../../../data/diplomacySchema';
import {peaceAcceptance,peaceCost,provincePeaceCost} from './rules';
import {validatePeace} from './commands';
type Model=Pick<Scenario,'diplomacy'>;
/** Så många hållna landskap som förloraren släpper: krigsmålet först, sedan de billigaste. */
export function heldLands(world:World,scenario:Model,war:War,winner:string):PeaceTerms{
 const side=war.attackers.includes(winner)?war.attackers:war.defenders,enemy=war.attackers.includes(winner)?war.defenders:war.attackers;let terms=emptyPeace();
 const held=Object.keys(world.provinces).filter((p)=>enemy.includes(world.ownership[p]??'')&&side.includes(world.military.controllers[p]??'')).sort((a,b)=>(a===war.target?-1:b===war.target?1:0)||provincePeaceCost(world,scenario,a)-provincePeaceCost(world,scenario,b)||a.localeCompare(b));
 for(const p of held){const trial={...terms,provinces:[...terms.provinces,p]};if(peaceCost(world,scenario,trial)<=100&&peaceAcceptance(world,scenario,war,winner,trial).score>0)terms=trial;}
 return terms;
}
/** Det mesta spelaren kan få just nu: landskapen, och pengar för resten av försprånget. null om de inte ens tar en vit fred. */
export function bestTerms(world:World,scenario:Model,war:War,winner:string):PeaceTerms|null{
 const terms=heldLands(world,scenario,war,winner),loser=war.attackers.includes(winner)?war.defender:war.attacker,left=peaceAcceptance(world,scenario,war,winner,terms).score;if(left<=0)return null;
 const points=Math.min(Math.ceil(left)-1,100-peaceCost(world,scenario,terms)),purse=Math.floor(Math.max(0,world.countries[loser]!.treasury)*.6/100)*100;
 if(points>0)terms.reparations=Math.max(0,Math.min(purse,Math.floor(points*scenario.diplomacy.reparationCoinsPerPoint/100)*100));
 return validatePeace(world,scenario,war,winner,terms)?null:terms;
}
/** Vad en förlorande sida lägger fram för att slippa kriget: krigsmålet om det är taget, annars en summa ur kassan. */
export function concession(world:World,war:War,loser:string):PeaceTerms{
 const terms=emptyPeace(),winner=loser===war.attacker?war.defender:war.attacker,winners=war.attackers.includes(winner)?war.attackers:war.defenders;
 if(war.target&&world.ownership[war.target]===loser&&winners.includes(world.military.controllers[war.target]??''))terms.provinces=[war.target];
 else terms.reparations=Math.floor(Math.max(0,world.countries[loser]!.treasury)*.35/100)*100;
 return terms;
}
