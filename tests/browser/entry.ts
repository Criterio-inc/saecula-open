import type {Page} from '@playwright/test';
/** Enter through the real menu; file actions open their own tool menu. */
export async function openAtlas(page:Page){await page.getByRole('button',{name:'Utforska atlasen',exact:false}).click();}
export async function fileAction(page:Page,name:string){
 if(!await page.locator('.save-tools').evaluate(e=>(e as HTMLDetailsElement).open))await page.locator('.save-tools summary').click();
 await page.locator('.save-controls').getByRole('button',{name,exact:true}).click();
}

/** Rikets flikar: de fyra viktigaste syns direkt, resten ligger under Mer (fas 4). */
export async function countryTab(page:Page,name:string){
 const tabs=page.locator('.country-tabs'),button=tabs.getByRole('button',{name,exact:true});
 if(!await button.count()){const more=tabs.locator('.tab-more');if(await more.getAttribute('aria-expanded')!=='true')await more.click();}
 await button.click();
}
