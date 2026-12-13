// Deterministic, intentionally game-specific random spread and hit ownership.
export function landingPoint(x,y,distance,a,b){
 const r=(.15+1.9*Math.min(1,Math.max(0,(distance-4)/16)))*Math.sqrt(a),w=2*Math.PI*b;
 return [x+Math.cos(w)*r,y+Math.sin(w)*r];
}
export function impactRecipient(x,y,units){
 let best=null,min=.87*.87;
 for(const actor of units){
  if(actor.exit!==null)continue;
  const dx=actor.x-x,dy=actor.y-y,d2=dx*dx+dy*dy;
  if(d2<min||(d2===min&&best&&actor.index<best.index)){best=actor;min=d2;}
 }
 return best;
}

// Local game cue: only a threatened, equipped figure braces for an already
// released shot. Relaying a volley to every figure creates the old wave.
export function volleyCues(arrows,t,pop,eligible){
 const cues=new Map();
 for(const q of arrows){
  if(q.until<=t+1e-9||q.until-t>.46||q.ox===undefined)continue;
  const u=impactRecipient(q.x,q.y,pop(q.x,q.y));
  if(!u||u.team===q.u.team||!eligible(u))continue;
  const old=cues.get(u.id);
  if(!old||q.until<old.until)cues.set(u.id,q);
 }
 return cues;
}
export function volleyFacesShot(shot,target){
 const angle=Math.atan2(shot.oy-target.y,shot.ox-target.x)-target.face;
 return Math.cos(angle)>=.54;
}
