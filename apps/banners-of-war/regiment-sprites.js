import {regimentSpriteAtlas as atlas} from './regiment-sprite-atlas.js';

// Horizontal sprite coordinates match the existing local +x unit transform.
// Only the regular medieval roster opts in; research and historical profiles
// keep their explicit renderer/art until a profile-specific source is authored.
export const DETAIL_ZOOM=1.35;
const RELEASE_DURATION=15/24;
const assetRoot=new URL('./assets/regiment-sprites/',import.meta.url);
const hash=(n)=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);return (n^(n>>>12))>>>0};
const keyFor=(u,index)=>u.type==="militia"?(hash(u.id*991+index)%3===0?'militia-axe':'militia-fork'):u.type;

export function artIntent(u,t,{replay,at,shot}){
 if(replay&&u.type==='archer'&&shot&&shot.id===u.id&&at>=shot.time&&at-shot.time<RELEASE_DURATION)return 'release';
 const moving=replay&&u.v>.17;
 if(moving)return t.horse?u.v>3.25?'run':'walk':u.order?.kind==='run'&&u.v>.95?'run':'walk';
 if(!moving&&!u.rout&&(u.form==='shield'||u.order?.kind==='brace'))return 'brace';
 return 'idle';
}
export function artFrame(intent,frames,at,fps,id,index,shotTime){
 if(intent==='release')return Math.min(frames-1,Math.max(0,Math.floor((at-shotTime)*fps+1e-7)));
 const seeds=hash(id*8191+index*109)%1021;
 return (Math.floor(Math.max(0,at)*fps)+seeds)%frames;
}

export function createRegimentSprites({wake,makeImage=()=>new Image()}){
 const images=new Map();
 function acquire(data){
  if(!data)return null;
  const [file,n,cols,px,pivotX,pivotY,fps,span]=data;
  let clip=images.get(file);
  if(!clip){
   const img=makeImage();clip={img,n,cols,px,pivotX,pivotY,fps,span,ready:false};images.set(file,clip);
   img.onload=()=>{clip.ready=img.naturalWidth===cols*px&&img.naturalHeight===Math.ceil(n/cols)*px;if(clip.ready)wake()};
   img.onerror=()=>{/* Keep original silhouettes; no retry per painted fighter. */};
   img.decoding='async';img.src=new URL(file,assetRoot).href;
  }
  return clip.ready?clip:null;
 }
 const shots=new Map();let frameArgs={replay:false,at:0};
 function begin(s,replay,present,interpolationShots=[]){
  const at=s.time;frameArgs={replay,at};shots.clear();
  if(!present||!replay)return;
  for(const q of [...(s.shots||[]),...interpolationShots]){
   if(at<q.time||at-q.time>=RELEASE_DURATION)continue;
   if(!shots.has(q.id)||shots.get(q.id).time<q.time)shots.set(q.id,q);
  }
 }
 function regiment(u,t,k,excluded){
  if(excluded||k<DETAIL_ZOOM||u.profile||u.customSpec?.mount||t.mount)return null;
  const args=frameArgs,shot=shots.get(u.id),intent=artIntent(u,t,{...args,shot});
  const variants=u.type==='militia'?['militia-fork','militia-axe']:[u.type];
  const bank=new Map();
  for(const key of variants){
   const a=atlas[key];if(!a)continue;
   const next=a[intent]?intent:intent==='run'&&a.walk?'walk':'idle';
   const clip=acquire(a[next]);if(clip){bank.set(key,[clip,next]);continue}
   const stand=next!=='idle'&&acquire(a.idle);
   if(stand)bank.set(key,[stand,'idle']);
  }
  if(!bank.size)return null;
  return (ctx,x,y,index)=>{
   const selected=bank.get(keyFor(u,index));if(!selected)return false;
   const [c,mode]=selected,f=artFrame(mode,c.n,args.at,c.fps,u.id,index,shot?.time);
   // A compact team mark complements flags; the original asset is not recolored.
   ctx.fillStyle=u.side?"#a94e4388":"#477f9f88";
   ctx.fillRect(x-(t.horse?.82:.26),y+(t.horse?.26:.19),t.horse?1.42:.46,t.horse?.11:.09);
   const step=c.span/c.px;
   ctx.drawImage(c.img,(f%c.cols)*c.px,Math.floor(f/c.cols)*c.px,c.px,c.px,x-c.pivotX*step,y-c.pivotY*step,c.span,c.span);
   return true;
  };
 }
 return {begin,regiment};
}
