import {expect,type Page} from '@playwright/test';
import {openRoom,closeRoom} from './entry';
/** Felsökningen ligger längst ned i Världen, under Om kartan. */
export async function openTools(page:Page){
 await openRoom(page,'world');for(const name of ['.about-map','.developer-tools']){const item=page.locator(name);if(!await item.evaluate(e=>(e as HTMLDetailsElement).open))await item.locator('summary').first().click();}
 return page.locator('.developer-tools');
}
/** Earlier phase regression scenarios isolate their own rules explicitly. New
 * phase-5 tests exercise the normal, enabled autonomous world. */
export async function disableAiForSystemTest(page:Page){
 const tools=await openTools(page);await tools.getByRole('checkbox',{name:'Visa AI-beslut och testkontroller',exact:true}).check();await tools.getByRole('checkbox',{name:'AI aktiv',exact:true}).click();await expect(tools.getByRole('checkbox',{name:'AI aktiv',exact:true})).not.toBeChecked();await closeRoom(page);
}
