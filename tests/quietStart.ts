import type {Scenario} from '../src/data/worldSchema';
/** Ett stillsamt utgångsläge för prov av enskilda regler: inga härar från start och ingen union mellan de nordiska rikena.
 *  Startens härar provas i starting.test.ts och unionen i court.test.ts. */
export function quietStart(scenario:Scenario):Scenario{
 const quiet=structuredClone(scenario);quiet.military.startingArmyProvinces=0;for(const country of quiet.countries)country.union=null;return quiet;
}
