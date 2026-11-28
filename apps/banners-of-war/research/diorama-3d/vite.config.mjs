import {defineConfig} from 'vite';
export default defineConfig({
 root:process.cwd(),
 // Only this isolated research page; do not scan unrelated workspace pages,
 // PWA build-time imports or application assets.
 optimizeDeps:{entries:['apps/banners-of-war/research/diorama-3d/index.html'],include:['@babylonjs/core']},
 server:{host:'127.0.0.1',strictPort:true}
});
