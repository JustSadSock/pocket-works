import test from 'node:test';import assert from 'node:assert/strict';
import {BakedTerrainGL} from './world-rendering-baked.mjs';
test('production fixed LOD is admitted only for a bound offscreen tile of an allowed size',()=>{
 const fbo={},viewport={x:0,y:0,width:260,height:260,pixelRatio:1},cam={s:42},calls=[];let bound=fbo,lost=false;
 const renderer={gl:{DRAW_FRAMEBUFFER_BINDING:1,getParameter:()=>bound,isContextLost:()=>lost},lods:[{}, {}, {}, {}],draw:(pose,opts)=>{calls.push({pose,opts});return 12;}};
 const run=(o={})=>BakedTerrainGL.prototype.drawProjectedTile.call(renderer,cam,{tilt:.28,lod:3,framebuffer:fbo,framebufferViewport:viewport,...o});
 assert.equal(run(),12);assert.equal(calls[0].opts.researchLod,3);assert.equal(calls[0].opts.motion,false);
 for(const o of [{lod:4},{lod:-1},{lod:.5},{framebuffer:null},{framebuffer:{}},{framebufferViewport:{...viewport,width:100}},{framebufferViewport:{...viewport,x:1}}])assert.throws(()=>run(o),/Invalid production/);
 bound=null;assert.throws(()=>run(),/Invalid production/);bound=fbo;lost=true;assert.throws(()=>run(),/Invalid production/);assert.equal(calls.length,1);
});
