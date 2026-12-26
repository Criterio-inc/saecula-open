import {openAtlas,countryTab,setLanguage,openRoom,realmPicker,ready} from './entry';
import {test,expect} from '@playwright/test';

test('keeps realm context, makes resource explanations accessible and retains the mobile date',async({page},info)=>{
  const errors:string[]=[];page.on('pageerror',(error)=>errors.push(error.message));
  await page.goto('/');await openAtlas(page);
  await ready(page);
  const picker=realmPicker(page),tabs=page.locator('.country-tabs');
  await openRoom(page,'world');await picker.selectOption('sweden');
  await expect(page.locator('.atlas-welcome')).toBeHidden();
  await page.getByRole('button',{name:'Styr Sverige',exact:true}).click();
  const cash=page.locator('.game-metrics .metric button').first();
  await cash.focus();await page.keyboard.press('Enter');
  const explanation=page.getByRole('dialog',{name:'Skattkammare',exact:true});
  await expect(explanation).toBeVisible();await expect(explanation).toContainText('Startreserv');
  await page.keyboard.press('Escape');await expect(explanation).toBeHidden();await expect(cash).toBeFocused();
  for(const label of ['Regering','Ekonomi','Rådslag','Religion','Kultur','Teknik','Traditioner','Diplomati','Militär']){
    await countryTab(page,label);
    await expect(page.getByTestId('government-panel')).not.toContainText('undefined');
  }
  await page.getByRole('button',{name:'Rekrytera enhet',exact:true}).click();
  await page.locator('.force-roster button').first().click();
  await expect(page.getByTestId('formation-details')).toBeVisible();
  await openRoom(page,'world');await picker.selectOption('denmark');await page.getByTestId('country-record').getByRole('button',{name:'Diplomati',exact:true}).click();await tabs.getByRole('button',{name:'Militär',exact:true}).click();
  await expect(page.getByTestId('military-panel')).toContainText('Danmark');
  await expect(page.getByTestId('formation-details')).toHaveCount(0);
  await page.locator('button.hud-country').click();await expect(page.getByTestId('room-panel')).toContainText('Sverige');
  await countryTab(page,'Diplomati');
  await page.getByRole('combobox',{name:'Diplomatisk motpart',exact:true}).selectOption('denmark');
  await openRoom(page,'world');await picker.selectOption('france');await page.getByTestId('country-record').getByRole('button',{name:'Diplomati',exact:true}).click();
  await expect(page.getByRole('combobox',{name:'Diplomatisk motpart',exact:true})).toHaveValue('france');
  await page.locator('button.hud-country').click();
  await countryTab(page,'Rådslag');
  await page.getByTestId('politics-panel').locator('.governance-hero').scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('phase7-ui-council.png')});
  await page.setViewportSize({width:390,height:844});
  await page.locator('.atlas-date').scrollIntoViewIfNeeded();
  await expect(page.locator('.atlas-date')).toBeVisible();
  const dateBox=await page.locator('.atlas-date').boundingBox();expect(dateBox?.height).toBeGreaterThan(15);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.screenshot({path:info.outputPath('phase7-ui-mobile.png')});
  await setLanguage(page,'en');
  await expect(page.locator('button.hud-country')).toHaveAttribute('title','Show my realm and its decisions');
  expect(errors).toEqual([]);
});
