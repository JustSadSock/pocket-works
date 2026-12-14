import {createGrainCorrection} from "./grain-correction.mjs";
export function checkGrain(){
 let n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++};
 const t={height:[1],alderRoadV1:1,road:[{x:0,y:50},{x:100,y:50}]},riverX=()=>50,box=[0,0,100,100];
 for(const ratio of [1,2,4,8,16,32]){
  const make=(mode,box)=>createGrainCorrection({terrain:t,riverX,box,ratio,seed:432,mode}),a=make("land",box),b=make("grain",box),c=make("land",[65,65,35,35]);
  for(let y=0;y<=100;y+=.5){a.row(y);b.row(y);c.row(y);for(let x=0;x<=100;x+=.5){
   const old=(x-y)*.13,land=a.grain(x,old),full=b.grain(x,old);
   ok(Number.isFinite(land)&&Number.isFinite(full),"finite");
   if(Math.abs(x-50)<=20||Math.abs(y-50)<=5.5)ok(land===old,"protected changed");
   if(x>=65&&y>=65)ok(land===c.grain(x,old),"crop-dependent grain");
  }}
 }
 return n;
}
console.log("PASS "+checkGrain()+" grain checks");
