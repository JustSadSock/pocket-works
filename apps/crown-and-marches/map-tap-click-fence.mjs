// A map tap is consumed by pointerup. Chromium touch compatibility clicks
// can arrive after the selected object's panel has been inserted under it.
// Fence only the same trusted gesture, not a subsequent touch or keyboard action.
export class MapTapClickFence{
 constructor(){this.pending=null;}
 begin(){this.pending=null;}
 consume({pointerType,x,y,at}){this.pending=pointerType==='touch'?{x,y,at}:null;}
 blocks({trusted,detail,x,y,at}){
  const p=this.pending;
  if(!p)return false;
  if(at-p.at>750||at<p.at){this.pending=null;return false;}
  if(!trusted||detail===0||Math.hypot(x-p.x,y-p.y)>8)return false;
  this.pending=null;return true;
 }
}
