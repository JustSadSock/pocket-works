// Shared wet boundary, drawn deck, and opt-in stock column routing test.
// Ordinary maps / saves do not acquire bridge geometry on hydration.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const side=(x,b)=>x<b.x?-1:1;
const modes=new Set(['bridge-v1','ford-v1']);
const deckHalf=14.65,deckSide=2.45;
export function buildRoadCrossing(state,F,config){
 const t=state.terrain,mode=config.alderCrossing;
 if(!modes.has(mode)||t.approvedAlder||t.historical||t.lab||config.campaign||t.hasRiver===false||!t.height||!t.road?.length||t.roadCrossing)return false;
 const x=F.riverX(t,t.ford),y=t.ford;
 if(!Number.isFinite(x)||x<80||x>F.W-80||y<80||y>F.H-80)return false;
 const road=t.road, signed=p=>p.x-F.riverX(t,p.y);
 const pair=road.findIndex((p,i)=>i+1<road.length&&signed(p)<=0&&signed(road[i+1])>0);
 if(pair<0||Math.abs(road[pair].y-y)>28)return false;
 // Rejoin both sides before the old road heads back across the actual channel.
 let left=pair,right=pair+1;
 while(left>0&&road[left].x>x-47)left--;
 while(right<road.length-1&&road[right].x<x+47)right++;
 if(road[left].x>=x-44||road[right].x<=x+44)return false;
 if(Math.abs(road[left].y-y)>90||Math.abs(road[right].y-y)>90)return false;
 const b={kind:mode==='bridge-v1'?'bridge':'ford',x,y,half:deckHalf,lateral:mode==='bridge-v1'?deckSide:3.4,version:1};
 const branch=[road[left],{x:x-35,y},{x:x+35,y},road[right]],path=[...road.slice(0,left),...branch,...road.slice(right+1)];
 const roadMask=t.roadMask.slice(),cellIndex=p=>Math.round(p.y/t.cell)*t.cols+Math.round(p.x/t.cell);
 for(const p of road.slice(left+1,right))roadMask[cellIndex(p)]=0;
 for(let i=1;i<branch.length;i++){
  const a=branch[i-1],b=branch[i],n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/4));
  for(let j=0;j<=n;j++){
   const f=j/n,gx=clamp(Math.round((a.x+(b.x-a.x)*f)/t.cell),0,t.cols-1),
    gy=clamp(Math.round((a.y+(b.y-a.y)*f)/t.cell),0,t.rows-1);
   roadMask[gy*t.cols+gx]=1;
  }
 }
 // Reject geometries where the complete wet span does not fit under the
 // visible deck across its entire width. Comparison uses the stock 11m bank.
 for(let dy=-b.lateral;dy<=b.lateral;dy+=.4)if(Math.abs(F.riverX(t,y+dy)-x)+11>deckHalf-.25)return false;
 state.terrain={...t,road:path,roadMask,roadCrossing:b};
 return true;
}
export const crossingAt=(terrain,x,y)=>{const b=terrain.roadCrossing;return !!b&&Math.abs(x-b.x)<=b.half&&Math.abs(y-b.y)<=b.lateral;};
// Only a requested deck corridor (explicit waypoint or direct path through
// gate) opts in. An order elsewhere is still a wade/normal stock movement.
export function planDeck(terrain,u,prior,order,point,t,W){
 const b=terrain.roadCrossing;
 if(!b||b.kind!=='bridge'||u.rout)return null;
 if(prior?.phase==='cross')return prior;
 if(!['move','run','advance'].includes(order.kind)||!point||order.target!=null||u.contact)return null;
 if(prior?.phase==='align')return prior;
 const dir=-side(u.x,b),dest=order.path.at(-1)??point,from=order.path.find(p=>Math.abs(p.x-b.x)<=b.half+3&&Math.abs(p.y-b.y)<=7);
 if((dest.x-b.x)*dir<30&&!from)return null;
 const f=(b.x-u.x)/(dest.x-u.x),projected=u.y+(dest.y-u.y)*f;
 if(!from&&(!(f>=0&&f<=1)||Math.abs(projected-b.y)>12))return null;
 const cols=t.horse?2:3,n=Math.max(1,Math.ceil(u.n)),depth=Math.ceil(n/cols)*(t.horse?2.7:1.0),d=depth*.5;
 const far=b.x+dir*(b.half+d+14),near=b.x-dir*(b.half+d+14);
 if(Math.min(near,far)<12||Math.max(near,far)>W-12)return null;
 return {phase:'approach',dir,near,far,cols,depth};
}
export function deckGeometry(u){
 const m=u.bridgeMotion;if(!m||m.phase!=='cross')return null;
 return {cols:m.cols,d:m.depth,w:4.05,gap:4.05/m.cols};
}
