// Fictional 0..100 pilot statistic, kept in centipoints for deterministic updates.
// This layer does not drive movement, targeting, confidence or casualty outcomes.
const limit=10000;
const bounded=value=>Math.min(limit,Math.max(0,value));
const close=(a,b,r)=>(a.x-b.x)**2+(a.y-b.y)**2<=r*r;
export const moraleStart=points=>{
 if(!Number.isFinite(points)||points<0||points>100)throw RangeError('Invalid seed morale');
 return Math.round(points*100);
};
export const moraleValue=u=>u.morale/100;

// Nearby loss is a one-off local effect. A friendly neighbor mitigates it,
// and modest isolated/threatened/recovery changes only tick once per second.
export function updateMorale({living,fallen,near,pulse}) {
 const loss=new Map();
 for(const dead of fallen)for(const u of near(dead,4)){
  if(u.exit!==null||u.team!==dead.team||!close(u,dead,4))continue;
  const flash=close(u,dead,2)?140:65;
  loss.set(u.id,(loss.get(u.id)??0)+flash);
 }
 if(!pulse&&!loss.size)return;
 for(const u of living){
  const wave=loss.get(u.id);
  if(!pulse&&!wave)continue;
  let friends=0,threats=0;
  for(const v of near(u,3.25)){
   if(u===v||v.exit!==null)continue;
   if(u.team===v.team){if(close(u,v,2.7))friends++;}
   else if(close(u,v,3.25))threats++;
   if(friends>=2&&threats>=2)break;
  }
  const supported=friends>=2;
  const shock=wave?Math.min(supported?200:320,Math.round(wave*(supported?.62:1))):0;
  const pressure=pulse&&threats?(supported?12:32)*(1+(threats>=2?.35:0)):0;
  const recovery=pulse&&supported&&!threats?12:0;
  u.morale=bounded(u.morale-shock-Math.round(pressure)+recovery);
 }
}
