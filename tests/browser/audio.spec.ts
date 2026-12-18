import {test,expect} from '@playwright/test';

test('starts real audio from a gesture, tests the bell, changes volume and stops when disabled',async({page},info)=>{
 await page.addInitScript(()=>{
  const OriginalAudio=window.Audio;
  const tracked:HTMLAudioElement[]=[];
  Object.assign(window,{saeculaAudioTest:tracked});
  window.Audio=class extends OriginalAudio{constructor(src?:string){super(src);tracked.push(this);}};
 });
 await page.goto('/');await page.getByRole('button',{name:'Inställningar',exact:true}).click();
 const settings=page.getByRole('dialog',{name:'Inställningar',exact:true});
 await expect(settings.getByTestId('audio-status')).toHaveText('Ljudet är avstängt.');
 expect(await page.evaluate(()=>(window as unknown as {saeculaAudioTest:HTMLAudioElement[]}).saeculaAudioTest.length)).toBe(0);
 await settings.getByRole('button',{name:'Aktivera och prova ljud',exact:true}).click();
 await expect(settings.getByTestId('audio-status')).toHaveText('Musiken spelas.');
 await expect.poll(()=>page.evaluate(()=>{
  const sounds=(window as unknown as {saeculaAudioTest:HTMLAudioElement[]}).saeculaAudioTest;
  return sounds.some(a=>a.src.endsWith('music-meny.m4a')&&!a.paused&&a.currentTime>.1&&a.readyState>=2)&&sounds.some(a=>a.src.endsWith('council-bell.wav')&&a.currentTime>.05);
 })).toBe(true);
 await settings.getByRole('slider',{name:'Musik'}).fill('0');
 await expect(settings.getByTestId('audio-status')).toContainText('volym är 0 %');
 await settings.getByRole('slider',{name:'Musik'}).fill('0.5');
 await expect(settings.getByTestId('audio-status')).toHaveText('Musiken spelas.');
 await page.screenshot({path:info.outputPath('audio-settings.png')});
 await settings.getByRole('checkbox',{name:/Aktivera ljud/}).uncheck();
 await expect(settings.getByTestId('audio-status')).toHaveText('Ljudet är avstängt.');
 expect(await page.evaluate(()=>(window as unknown as {saeculaAudioTest:HTMLAudioElement[]}).saeculaAudioTest.find(a=>a.loop)?.paused)).toBe(true);
 await page.keyboard.press('Escape');await page.setViewportSize({width:390,height:844});
 await expect(page.getByRole('button',{name:'Ljud av',exact:true})).toBeInViewport();
 await page.getByRole('button',{name:'Ljud av',exact:true}).click();await expect(page.getByRole('button',{name:'Ljud på',exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('audio-menu-mobile.png')});
});

test('explains blocked playback and recovers with the sound test',async({page})=>{
 await page.addInitScript(()=>{
  const original=HTMLMediaElement.prototype.play;
  Object.assign(window,{saeculaBlockAudio:true});
  HTMLMediaElement.prototype.play=function(){return (window as unknown as {saeculaBlockAudio:boolean}).saeculaBlockAudio?Promise.reject(new DOMException('Gesture required','NotAllowedError')):original.call(this);};
 });
 await page.goto('/');await page.getByRole('button',{name:'Inställningar',exact:true}).click();
 const settings=page.getByRole('dialog',{name:'Inställningar',exact:true});
 await settings.getByRole('checkbox',{name:/Aktivera ljud/}).check();
 await expect(settings.getByTestId('audio-status')).toContainText('Webbläsaren väntar på ett klick');
 await page.evaluate(()=>Object.assign(window,{saeculaBlockAudio:false}));
 await settings.getByRole('button',{name:'Prova ljud',exact:true}).click();
 await expect(settings.getByTestId('audio-status')).toHaveText('Musiken spelas.');
});


test('reports an unavailable audio file instead of silently failing',async({page})=>{
 await page.route('**/audio/*',route=>route.fulfill({status:404,body:'Missing sound'}));
 await page.goto('/');await page.getByRole('button',{name:'Inställningar',exact:true}).click();
 const settings=page.getByRole('dialog',{name:'Inställningar',exact:true});
 await settings.getByRole('button',{name:'Aktivera och prova ljud',exact:true}).click();
 await expect(settings.getByTestId('audio-status')).toHaveText('Ljudet kunde inte spelas. Prova igen.');
});
