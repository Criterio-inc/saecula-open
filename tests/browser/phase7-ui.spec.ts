import {openAtlas,countryTab} from './entry';
import {test,expect} from '@playwright/test';

test('keeps realm context, makes resource explanations accessible and retains the mobile date',async({page},info)=>{
  const errors:string[]=[];page.on('pageerror',(error)=>errors.push(error.message));
  await page.goto('/');await openAtlas(page);
  await expect(page.getByTestId('worker-status')).toHaveAttribute('data-status','ready');
  await expect(page.getByTestId('renderer-status')).toHaveAttribute('data-status','ready');
  const picker=page.getByRole('combobox',{name:'KÄLLGRANSKADE RIKEN'}),tabs=page.locator('.country-tabs');
  await picker.selectOption('sweden');
  await expect(page.locator('.atlas-welcome')).toBeHidden();
  await page.getByRole('button',{name:'Styr Sverige',exact:true}).click();
  const cash=page.locator('.game-metrics>span').first().getByRole('button');
  await cash.focus();await page.keyboard.press('Enter');
  const explanation=page.getByRole('dialog',{name:'Skattkammare',exact:true});
  await expect(explanation).toBeVisible();await expect(explanation).toContainText('Startreserv');
  await page.keyboard.press('Escape');await expect(explanation).toBeHidden();await expect(cash).toBeFocused();
  for(const label of ['Regering','Ekonomi','Rådslag','Religion','Kultur','Teknik','Traditioner','Diplomati','Militär']){
    await countryTab(page,label);const tab=tabs.getByRole('button',{name:label,exact:true});await expect(tab).toHaveAttribute('aria-pressed','true');
    await expect(page.getByTestId('government-panel')).not.toContainText('undefined');
  }
  await page.getByRole('button',{name:'Rekrytera enhet',exact:true}).click();
  await page.locator('.force-roster button').first().click();
  await expect(page.getByTestId('formation-details')).toBeVisible();
  await picker.selectOption('denmark');
  await expect(page.getByTestId('military-panel')).toContainText('Danmark');
  await expect(page.getByTestId('formation-details')).toHaveCount(0);
  await page.locator('button.hud-country').click();await expect(picker).toHaveValue('sweden');
  await tabs.getByRole('button',{name:'Diplomati',exact:true}).click();
  await page.getByRole('combobox',{name:'Diplomatisk motpart',exact:true}).selectOption('denmark');
  await picker.selectOption('france');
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
  await page.getByRole('combobox',{name:'Språk',exact:true}).selectOption('en');
  await expect(page.locator('button.hud-country')).toHaveAttribute('title','Show my realm and its decisions');
  expect(errors).toEqual([]);
});
