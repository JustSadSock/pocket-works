import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'.',testMatch:['terrain-integration.spec.ts','terrain-comparison.spec.ts'],fullyParallel:false,workers:1,retries:0,
 timeout:240000,expect:{timeout:10000},reporter:'line',outputDir:'../../../../terrain-research-results',
 use:{baseURL:'http://127.0.0.1:4173',trace:'retain-on-failure',screenshot:'only-on-failure',video:'retain-on-failure'},
 webServer:{command:'POCKET_WORKS_SITE_ROOT="$PWD" node scripts/serve-site.mjs',cwd:process.cwd(),url:'http://127.0.0.1:4173/apps/banners-of-war/',timeout:20000,reuseExistingServer:false},
 projects:[{name:'chromium-desktop',use:{browserName:'chromium',viewport:{width:1440,height:900},deviceScaleFactor:1}},
 {name:'webkit-landscape',use:{...devices['iPhone 13'],viewport:{width:844,height:390},screen:{width:844,height:390}}}]
});
