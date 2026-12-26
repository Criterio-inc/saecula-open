import {expect,type Page} from '@playwright/test';
/** Hjälp för webbläsartesterna. Allt går genom samma knappar som spelaren använder. */
export async function openAtlas(page:Page){await page.getByRole('button',{name:'Utforska atlasen',exact:false}).click();}

/** Menyn uppe till höger: spara, ladda, guider och språk. */
export async function openMenu(page:Page){
 const button=page.locator('.bar-menu');if(await button.getAttribute('aria-expanded')!=='true')await button.click();
 await expect(page.locator('.game-menu')).toBeVisible();
}
export async function closeMenu(page:Page){const button=page.locator('.bar-menu');if(await button.getAttribute('aria-expanded')==='true')await button.click();await expect(page.locator('.game-menu')).toBeHidden();}
export async function fileAction(page:Page,name:string){
 await openMenu(page);await page.locator('.save-controls').getByRole('button',{name,exact:true}).click();
}
export async function mainMenu(page:Page){await openMenu(page);await page.locator('.game-menu').getByRole('button',{name:/^(Huvudmeny|Main menu)$/}).click();}
export async function setLanguage(page:Page,locale:'sv'|'en'){
 if(await page.locator('.campaign-menu').isVisible()){await page.locator('.campaign-menu').getByRole('combobox',{name:/^(Språk|Language)$/}).selectOption(locale);return;}
 await openMenu(page);await page.locator('.game-menu').getByRole('combobox',{name:/^(Språk|Language)$/}).selectOption(locale);await closeMenu(page);
}

export type Room='overview'|'government'|'economy'|'military'|'diplomacy'|'events'|'world';
/** Raden till vänster. Ett rum i taget är öppet. */
export async function openRoom(page:Page,room:Room){
 const button=page.locator(`.room-rail [data-room="${room}"]`);if(await button.getAttribute('aria-pressed')!=='true')await button.click();
 await expect(page.getByTestId('room-panel')).toBeVisible();
}
export async function closeRoom(page:Page){const close=page.locator('.room-close');/* Rummet kan stängas av sig självt medan testet tittar. */if(await close.isVisible())await close.click({timeout:3000}).catch(()=>undefined);await expect(page.getByTestId('room-panel')).toHaveCount(0);}
export const realmPicker=(page:Page)=>page.getByTestId('room-panel').getByRole('combobox',{name:/^(Rike|Realm)$/});
export async function pickRealm(page:Page,id:string){await openRoom(page,'world');await realmPicker(page).selectOption(id);}
export async function govern(page:Page,id:string,name:string){await pickRealm(page,id);await page.getByRole('button',{name:`Styr ${name}`,exact:true}).click();await expect(page.locator('.hud-country strong')).toHaveText(name);}

const ROOM_OF:Record<string,Room>={Regering:'government',Rådslag:'government',Religion:'government',Kultur:'government',Teknik:'government',Traditioner:'government',Ekonomi:'economy',Handel:'economy',Militär:'military',Diplomati:'diplomacy',Händelser:'events',Government:'government',Council:'government',Technology:'government',Economy:'economy',Trade:'economy',Military:'military',Diplomacy:'diplomacy',Events:'events'};
/** Öppnar rätt rum och därefter fliken i rummet, om rummet har flera. */
export async function countryTab(page:Page,name:string){
 const room=ROOM_OF[name];if(!room)throw new Error(`Unknown tab ${name}`);await openRoom(page,room);
 const tab=page.locator('.country-tabs').getByRole('button',{name,exact:true});if(await tab.count()){await tab.click();await expect(tab).toHaveAttribute('aria-pressed','true');}
}
export async function setSpeed(page:Page,speed:1|2|3|4|5){const button=page.locator('.time-speed').getByRole('button',{name:new RegExp(`^(Hastighet|Speed) ${speed}$`)});await button.click();await expect(button).toHaveAttribute('aria-pressed','true');}
export async function setMapMode(page:Page,name:string){await closeMenu(page);const modes=page.locator('.map-modes');if(!await modes.evaluate(e=>(e as HTMLDetailsElement).open))await modes.locator('summary').click();await modes.getByRole('button',{name,exact:true}).click();await expect(modes.locator('summary')).toContainText(name);}
/** Kartans zoom i procent. Siffran syns inte längre för spelaren men finns på kartan för testerna. */
export async function expectZoom(page:Page,percent:string){await expect(page.getByTestId('map-host')).toHaveAttribute('data-zoom',percent);}
export async function findPlace(page:Page,id:string){const search=page.locator('.place-search');if(!await search.evaluate(e=>(e as HTMLDetailsElement).open))await search.locator('summary').click();await page.getByRole('listbox',{name:/^(Sökresultat|Search results)/}).selectOption(id);await search.locator('summary').click();}
/** Kartan och bakgrundsmotorn har startat. */
export async function ready(page:Page){const app=page.locator('.atlas-app');await expect(app).toHaveAttribute('data-worker','ready');if(await app.isVisible())await expect(app).toHaveAttribute('data-renderer','ready');}
/** Landskapets sida, där folket, byggnaderna och utvecklingen finns. */
export async function openProvince(page:Page,id:string){await findPlace(page,id);if(!await page.locator('.room-panel.is-province').count())await page.getByTestId('province-card').getByRole('button',{name:/^(Bygg och mer|Om landskapet|Build and more|About the province)/}).click();await expect(page.locator('.room-panel.is-province')).toBeVisible();}
export async function meetPeople(page:Page){await openProvince(page,(await ownPlaces(page))[0]!);await expect(page.getByTestId('population-panel')).toBeVisible();}
/** Svarar på väntande händelser med ett givet val, så att klockan kan gå vidare. */
export async function answerEvents(page:Page,option='decline'){const window=page.locator('.event-window');if(!await window.isVisible())return false;const choice=window.locator(`[data-option-id="${option}"]`);/* Berättelserna saknar ofta ett ”avböj”. Då tas det sista svaret riket har råd med. */await (await choice.count()?choice.getByRole('button',{name:'Fatta detta beslut',exact:true}):window.locator('[data-option-id] button:enabled').last()).click();await expect(window).toBeHidden();return true;}
/** Spelarens egna landskap, i den ordning sökrutan visar dem. */
export async function ownPlaces(page:Page){
 const search=page.locator('.place-search');await search.locator('summary').click();const own=page.getByRole('checkbox',{name:/^(Bara egna provinser|Owned provinces only)$/});await own.check();
 const ids=await page.getByRole('listbox',{name:/^(Sökresultat|Search results)/}).locator('option').evaluateAll(items=>items.map(item=>(item as HTMLOptionElement).value));await own.uncheck();await search.locator('summary').click();if(!ids.length)throw new Error('No own province');return ids;
}
/** Rekryterar i det öppna militärrummet och ger tillbaka just den nya hären. */
export async function recruit(page:Page){
 const all=page.locator('.force-roster [data-force-id]'),ids=()=>all.evaluateAll(items=>items.map(item=>(item as HTMLElement).dataset.forceId!)),before=new Set(await ids());
 await page.getByRole('button',{name:'Rekrytera enhet',exact:true}).click();await expect(all).toHaveCount(before.size+1);
 const id=(await ids()).find(item=>!before.has(item))!;return page.locator(`.force-roster [data-force-id="${id}"]`);
}
