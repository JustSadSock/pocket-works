import {clipCore,residentChildren,planTiles,ancestorTile} from "./adaptive-tiles.mjs";
export function checkClip(){
 let n=0;function ok(v){if(!v)throw Error("clip assertion "+n);n++}
 function call(m,t){let rect,trans=[];clipCore({getTransform:()=>m,setTransform:(...args)=>trans.push(args),beginPath:()=>{},rect:(...a)=>rect=a,clip:()=>{}},t);return {rect,trans}}
 const t={x:0,y:0,w:512,h:512},u={...t,x:512};
 for(const k of [.53,.81,1.37])for(const e of [.13,.49,.78]){
  const a=call({a:k,b:0,c:0,d:k,e,f:15},t),b=call({a:k,b:0,c:0,d:k,e,f:15},u);
  ok(a.rect[0]+a.rect[2]===b.rect[0]);ok(a.trans.length===2);
  const m={a:0,b:k,c:-k,d:0,e:600,f:e},c=call(m,t),d=call(m,u);
  ok(c.rect[1]+c.rect[3]===d.rect[1]);ok(c.trans.length===2);
 }
 const p=planTiles({sx:608,sy:192,ex:640,ey:224},1200,900,8,32*1048576),parent=p.visible[0],child=ancestorTile({x:608,y:192},16,1200,900);
 const c={tile:child},map=new Map([[child.id,c],[parent.id,{tile:parent}]]);
 ok(residentChildren(p,map,1200,900).get(parent.id)[0]===c);
 return n
}
console.log("PASS "+checkClip()+" clip and child checks");
