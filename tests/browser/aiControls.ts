import {expect,type Page} from '@playwright/test';
/** Earlier phase regression scenarios isolate their own rules explicitly. New
 * phase-5 tests exercise the normal, enabled autonomous world. */
export async function disableAiForSystemTest(page:Page){
 const tools=page.locator('.developer-tools');await tools.locator('summary').first().click();await tools.getByRole('checkbox',{name:'Visa AI-beslut och testkontroller',exact:true}).check();await tools.getByRole('checkbox',{name:'AI aktiv',exact:true}).click();await expect(tools.getByRole('checkbox',{name:'AI aktiv',exact:true})).not.toBeChecked();await tools.locator('summary').first().click();
}
