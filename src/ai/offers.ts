import type {World,Scenario} from '../data/worldSchema';
import type {MilitaryTopology} from '../sim/systems/military/topology';
import type {ErrorCode} from './context';
import {validatePeace,concludePeace,validateDiplomaticState,applyDiplomaticEffect} from '../sim/systems/diplomacy/commands';
import {peaceAcceptance} from '../sim/systems/diplomacy/rules';
import type {SimCommand} from '../sim/protocol';
export function proposePeace(world:World,scenario:Scenario,actor:string,human:string,command:Extract<SimCommand,{type:'offerPeace'}>):ErrorCode|null{
 const war=world.diplomacy.wars[command.warId];if(!war||war.ended||![war.attacker,war.defender].includes(actor)||![war.attacker,war.defender].includes(human)||actor===human)return 'INVALID_PEACE';
 if(world.ai.peaceOffers.some((p)=>p.warId===war.id))return 'LIMIT_REACHED';const winner=command.beneficiary==='self'?actor:human;
 const error=validatePeace(world,scenario,war,winner,command.terms,command.beneficiary==='opponent');if(error)return error;
 if(command.beneficiary==='self'&&peaceAcceptance(world,scenario,war,winner,command.terms).score<=0)return 'PEACE_REJECTED';
 world.ai.peaceOffers.push({id:world.ai.nextId++,warId:war.id,from:actor,to:human,date:world.date,beneficiary:command.beneficiary,terms:structuredClone(command.terms)});world.ai.revision++;return null;
}
export function respondToOffer(world:World,scenario:Scenario,topology:MilitaryTopology,command:Extract<SimCommand,{type:'respondAiOffer'}>):ErrorCode|null{
 const actor=world.playerId;if(!actor)return 'NO_PLAYER';
 if(command.kind==='peace'){
  const offer=world.ai.peaceOffers.find((p)=>p.id===command.offerId);if(!offer||offer.to!==actor)return 'INVALID_PEACE';
  if(!command.accept){world.ai.peaceOffers=world.ai.peaceOffers.filter((p)=>p.id!==offer.id);world.ai.revision++;return null;}
  const war=world.diplomacy.wars[offer.warId];if(!war||war.ended)return 'INVALID_PEACE';const winner=offer.beneficiary==='self'?offer.from:actor,error=validatePeace(world,scenario,war,winner,offer.terms,true);if(error)return error;
  concludePeace(world,scenario,topology,war,winner,offer.terms);return null;
 }
 const offer=world.ai.diplomaticOffers.find((p)=>p.id===command.offerId);if(!offer||offer.to!==actor)return 'INVALID_DIPLOMACY';
 if(command.accept){const error=validateDiplomaticState(world,scenario,topology,offer.from,offer.to,offer.action,offer.provinceId);if(error)return error;applyDiplomaticEffect(world,scenario,topology,offer.from,offer.to,offer.action,offer.provinceId);world.economyRevision++;world.military.revision++;}
 world.diplomacy.history.push({date:world.date,actor:offer.from,target:offer.to,action:offer.action,accepted:command.accept});world.diplomacy.history=world.diplomacy.history.slice(-100);world.ai.diplomaticOffers=world.ai.diplomaticOffers.filter((p)=>p.id!==offer.id);world.ai.revision++;world.diplomacy.revision++;return null;
}
