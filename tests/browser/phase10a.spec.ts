import {countryTab,setLanguage,closeRoom,govern,expectZoom,findPlace,ready,openProvince,ownPlaces} from './entry';
import {test,expect} from '@playwright/test';
import {existsSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

test('starts the separately preserved version one and exports a real campaign',async({page},info)=>{
 const url=process.env.SAECULA_V1_URL;test.skip(!url,'Set SAECULA_V1_URL to the preserved local version one release.');
 await page.goto(url!);await expect(page.getByTestId('worker-status')).toHaveAttribute('data-status','ready');
 await page.getByRole('button',{name:/Ny kampanj/}).click();await page.getByRole('button',{name:/Välj rike på kartan/}).click();
 await page.getByRole('combobox',{name:'KÄLLGRANSKADE RIKEN'}).selectOption('sweden');await page.getByRole('button',{name:'Styr Sverige',exact:true}).click();
 await page.getByRole('button',{name:'En dag',exact:true}).click();await expect(page.locator('.atlas-date')).toHaveAttribute('data-date','1444-01-02');
 await page.locator('.save-tools summary').click();const downloading=page.waitForEvent('download');await page.locator('.save-controls').getByRole('button',{name:'Exportera',exact:true}).click();
 const file=await (await downloading).path();expect(file&&existsSync(file)).toBeTruthy();const saved=JSON.parse(gunzipSync(readFileSync(file!)).toString());expect(JSON.parse(saved.payload).version).toBe(7);expect(JSON.parse(saved.payload).playerId).toBe('sweden');
 await page.screenshot({path:info.outputPath('preserved-version-one.png')});
});

for(const realm of [{id:'france',name:'Frankrike'},{id:'genoa',name:'Genua'},{id:'venice',name:'Venedig'}]){
 test(`guides ${realm.name} from the desk through a reviewed development decision and back to the map`,async({page},info)=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');await page.getByRole('button',{name:/Ny kampanj/}).click();await page.getByRole('button',{name:/Välj rike på kartan/}).click();
  await govern(page,realm.id,realm.name);
  const arms=page.locator('.hud-country');await expect(arms).toContainText(realm.name);await ready(page);await page.screenshot({path:info.outputPath(`phase10a-${realm.id}-opening.png`)});await countryTab(page,'Ekonomi');await expect(page.locator('.room-rail [data-room="economy"]')).toHaveAttribute('aria-pressed','true');
  const place=(await ownPlaces(page))[0]!;await openProvince(page,place);const development=page.getByTestId('province-development'),upgrade=development.getByRole('button',{name:/Skatt/});await upgrade.focus();await expect(upgrade).toBeFocused();
  const level=await upgrade.locator('span').textContent(),treasury=await page.locator('.game-metrics .metric b').first().textContent();await upgrade.click();
  const dialog=page.getByRole('dialog',{name:'Utveckla provinsen',exact:true});await expect(dialog).toContainText('Betalas nu');await expect(dialog).toContainText('Per månad');await expect(dialog).toContainText('Inget betalas förrän du bekräftar');await expect(upgrade.locator('span')).toHaveText(level!);await expect(page.locator('.game-metrics .metric b').first()).toHaveText(treasury!);
  await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(upgrade).toBeFocused();await expect(upgrade.locator('span')).toHaveText(level!);
  await upgrade.click();await page.screenshot({path:info.outputPath(`phase10a-${realm.id}-decision.png`)});await dialog.getByRole('button',{name:'Bekräfta utveckling',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(upgrade.locator('span')).toHaveText(String(Number(level)+1));
  await expect(page.locator('.game-metrics .metric b').first()).not.toHaveText(treasury!);
  await page.getByRole('button',{name:'Visa hela kartan',exact:true}).click();await expect(page.getByTestId('map-host')).toHaveAttribute('data-detail-level','overview');
  await page.getByTestId('map-host').scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath(`phase10a-${realm.id}-atlas.png`)});
  await findPlace(page,place);await expectZoom(page,'400');await expect(page.getByTestId('map-host')).toHaveAttribute('data-detail-level','regional');
  await page.getByRole('button',{name:'Zooma in',exact:true}).click();await expectZoom(page,'560');await expect(page.getByTestId('map-host')).toHaveAttribute('data-detail-level','detail');
  for(const width of [1024,390]){
   await page.setViewportSize({width,height:width===390?844:1000});await expectZoom(page,'560');expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
   await closeRoom(page);const modes=page.locator('.map-modes');await modes.locator('summary').click();const militaryMode=modes.getByRole('button',{name:'Militär',exact:true});await militaryMode.focus();await expect(militaryMode).toBeInViewport();await modes.locator('summary').click();
   await page.screenshot({path:info.outputPath(`phase10a-${realm.id}-${width}.png`)});
   const layout=await page.getByTestId('map-host').evaluate(host=>JSON.parse((host as HTMLElement).dataset.labelLayout??'[]') as {id:string;rect:{x:number;y:number;width:number;height:number}}[]);
   for(const label of layout){expect(Object.values(label.rect).every(Number.isFinite)).toBe(true);expect(label.rect.width).toBeGreaterThan(0);expect(label.rect.height).toBeGreaterThan(0);}
   for(let a=0;a<layout.length;a++)for(let b=a+1;b<layout.length;b++){const x=layout[a]!.rect,y=layout[b]!.rect;expect(x.x<y.x+y.width&&x.x+x.width>y.x&&x.y<y.y+y.height&&x.y+x.height>y.y).toBe(false);}

  }
  await setLanguage(page,'en');await expect(page.getByTestId('next-step')).toContainText('Next goal');
  await page.setViewportSize({width:1440,height:1000});await openProvince(page,place);const nextTax=development.getByRole('button',{name:/Tax/});if(await nextTax.isEnabled()){await nextTax.click();await expect(page.getByRole('dialog',{name:'Develop the province'})).toContainText('Nothing is paid until you confirm');await page.keyboard.press('Escape');}else{await expect(nextTax).toHaveAttribute('title',/treasury cannot cover/);}
  expect(errors).toEqual([]);
 });
}
