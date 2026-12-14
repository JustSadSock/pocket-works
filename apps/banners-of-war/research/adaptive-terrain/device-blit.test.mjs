import {canDeviceBlit,clipDeviceCores,drawDeviceBitmap,AdaptiveTiles,tilesFor} from "./adaptive-tiles.mjs";
export function checkDeviceBlit(){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},ops=[];
 const m={a:2.35,b:0,c:0,d:1.85,e:-12.7,f:8.2},ctx={globalCompositeOperation:"source-over",filter:"none",shadowBlur:0,shadowOffsetX:0,shadowOffsetY:0,beginPath(){ops.push("begin")},rect(...v){ops.push(v)},clip(){ops.push("clip")},drawImage(...v){ops.push(v)}};
 ok(canDeviceBlit(ctx,m),"positive landscape");for(const q of [{...m,b:.01},{...m,c:1},{...m,a:0},{...m,d:-2},{...m,e:NaN}])ok(!canDeviceBlit(ctx,q),"guard");
 ok(!canDeviceBlit({...ctx,filter:"blur(1px)"},m),"filter guard");
 ok(!canDeviceBlit({...ctx,shadowBlur:2},m),"shadow guard");
 ok(!canDeviceBlit({...ctx,globalCompositeOperation:"multiply"},m),"composite guard");
 const t={x:32,y:64,w:32,h:32,level:16},u={x:64,y:64,w:32,h:32,level:16};
 clipDeviceCores(ctx,[t,u],m);
 ok(ops[1][0]+ops[1][2]===ops[2][0],"exact adjacent boundary");
 ok(ops[1][1]===Math.round(64*m.d+m.f),"exact top boundary");
 const bitmap={};drawDeviceBitmap(ctx,{tile:t,bitmap},m);
 const draw=ops.at(-1);
 ok(draw[0]===bitmap&&draw[1]===m.a*(t.x-.25)+m.e&&draw[3]===m.a*(t.w+.5),"gutter preserved");
 // Compare queue, cache residency and target order using the real manager.
 const fake=()=>{let depth=0,transform=m,transforms=0,alpha=1;const stack=[];return {...ctx,getTransform(){return transform},get globalAlpha(){return alpha},set globalAlpha(a){alpha=a},save(){stack.push([transform,alpha]);depth++},restore(){[transform,alpha]=stack.pop();depth--},setTransform(...args){transforms++;transform=args.length===1?args[0]:{a:args[0],b:args[1],c:args[2],d:args[3],e:args[4],f:args[5]}},get transforms(){return transforms},get depth(){return depth}}};
 const rect={sx:0,sy:0,ex:120,ey:100};
 const build=device=>{const a=new AdaptiveTiles({deviceBlit:device,budget:32*1048576,limit:8});a.state={};a.width=160;a.height=128;a.level=8;for(const t of tilesFor({sx:0,sy:0,ex:160,ey:128},160,128,8))a.cache.insert(t,{width:t.w*8+8,height:t.h*8+8,close(){}},new Set(),0);return a};
 const A=build(false),B=build(true),a=fake(),b=fake(),aa=A.draw(a,rect,8,1000),bb=B.draw(b,rect,8,1000);
 ok(JSON.stringify(aa)===JSON.stringify(bb),"same draw receipt");
 ok(JSON.stringify(A.queue)===JSON.stringify(B.queue),"same queue");
 ok(JSON.stringify([...A.pinned])===JSON.stringify([...B.pinned]),"same pins");
 ok(a.depth===0&&b.depth===0&&b.getTransform()===m,"balanced state");
 ok(b.transforms<a.transforms&&B.metrics.deviceFrames===1,"fewer transforms");
 A.dispose();B.dispose();return n;
}
console.log("PASS "+checkDeviceBlit()+" device blit checks");