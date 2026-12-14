import {materialSampler,supportsSurface} from "./surface-material.mjs";
export function checkSurface(){
 let checks=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 ok(supportsSurface({height:[1]}),"standard");ok(!supportsSurface({height:[1],lab:true}),"lab");ok(!supportsSurface({height:[1],historical:true}),"historical");
 for(const lod of [1,2,4,8,16,32]){
  const t={height:[1],ford:50,roadCrossing:{kind:"bridge",x:30,y:50,lateral:2.45}};
  const a=materialSampler(432,lod,t,()=>30),b=materialSampler(432,lod,t,()=>30);
  a.row(50);b.row(50);
  for(let x=0;x<=60;x+=.125){
   ok(a.grain(x)===b.grain(x),"determinism");
   const l=new Uint8ClampedArray([120,130,80,255]),r=l.slice();
   a.water(x,l,0);b.water(x,r,0);ok(l.every((v,i)=>v===r[i]),"water deterministic");ok(l[3]===255,"alpha");
  }
  const land=new Uint8ClampedArray([120,130,80,255]),water=land.slice();a.water(0,land,0);a.water(30,water,0);
  ok(land[0]===120&&land[1]===130&&land[2]===80,"land outside channel");ok(water[2]>90&&water[0]<90,"water underneath bridge");
  const dry=materialSampler(432,lod,{height:[1],hasRiver:false},()=>30);dry.row(50);dry.water(30,land,0);ok(land[2]===80,"dry terrain");
 }
 return checks;
}
console.log("PASS "+checkSurface()+" surface assertions");
