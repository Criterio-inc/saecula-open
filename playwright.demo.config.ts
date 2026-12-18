import {defineConfig} from '@playwright/test';

/** Start the extracted package separately; this configuration never serves source. */
export default defineConfig({
 testDir:'./tests/browser',testMatch:/(demo|foundation)\.spec\.ts/,fullyParallel:false,workers:1,timeout:60000,expect:{timeout:15000},
 projects:[{name:'packaged-demo',use:{baseURL:'http://127.0.0.1:5190'}}],
 use:{channel:'chrome',viewport:{width:1440,height:1000},trace:'retain-on-failure'},
});
