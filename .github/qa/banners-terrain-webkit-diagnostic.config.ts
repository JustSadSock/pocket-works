// Diagnostics only: reuse the complete V21 test inventory and identical device.
import {defineConfig} from '@playwright/test';
import {resolve} from 'node:path';
import baseline from '../../apps/banners-of-war/research/adaptive-terrain/terrain-integration.config';
export default defineConfig({
 ...baseline,
 testDir:resolve(process.cwd(),'apps/banners-of-war/research/adaptive-terrain'),
 outputDir:resolve(process.cwd(),'terrain-webkit-diagnostic-results'),
 use:{...baseline.use,trace:'off',video:'off'},
 projects:baseline.projects!.filter(p=>p.name==='webkit-landscape'),
});
