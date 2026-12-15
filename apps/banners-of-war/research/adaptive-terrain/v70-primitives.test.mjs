import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {composeGround} from './v70-micro.mjs';
import {blurRGBA} from './v70-shadow.mjs';
const f=JSON.parse(await readFile(new URL('./v70-primitives.json',import.meta.url))),sha=a=>createHash('sha256').update(a).digest('hex');
for(const [i,q] of f.shapes.entries()){const n=q.w*q.h,rgb=Uint8Array.from({length:n*3},(_,i)=>[51,108,73][i%3]),shadow=new Uint8Array(n*4),grid={w:q.w,h:q.h,ww:q.blend?q.w/16:q.w/32,roi:[0,0,q.w,q.h]},result=composeGround(rgb,shadow,grid,[q]);assert.equal(sha(result),q.sha,'shape '+i+' '+JSON.stringify(q));}
for(const q of f.blur){const raw=Uint8Array.from({length:q.w*q.h*4},(_,i)=>(i*71+19)%256);assert.equal(sha(blurRGBA(raw,q.w,q.h,q.sigma)),q.sha,'blur '+JSON.stringify(q));}
console.log('V70 PASS: '+f.shapes.length+' Pillow primitive references and '+f.blur.length+' Gaussian blur references');
