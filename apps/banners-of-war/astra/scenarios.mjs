// Reproducible test inputs. Uses the app's builder, not a parallel simulator.
// The three field scenarios retain the stock deployments. In micro-tests we
// isolate particular regiments and pin both teams' orders via planRound's
// supplied-order precedence, so AI plan changes cannot move the test goal.
import {createCustom} from '../custom-battle.js';
import {E} from '../engine.js';

const infantry = ['spear','sword','pike','archer'];
const allTypes = [...infantry,'knight','lightHorse','horseArcher','crossbow','militia'];
const mass = Array(12).fill('militia');
const fields = {foot:infantry,mixed:allTypes,mass};
const pairs = {
  shields:['sword','archer'], volley:['archer','crossbow'], swords:['sword','sword'], spears:['sword','spear'],
  archers:['knight','archer'], infantry:['knight','sword'], pikes:['knight','pike'],
  rout:['militia','sword'], redirect:['sword','militia'], dense:['sword','militia']
};
export const scenarios = [...Object.keys(pairs),'combined',...Object.keys(fields)];
const at = (kind,target) => ({kind,target,path:[]});
const move = (x,y) => ({kind:'move',path:[{x,y}]});

export function fixture(name,variant=0) {
  if(!scenarios.includes(name)) throw Error('Unknown Astra fixture: '+name);
  const field = fields[name];
  const observer = !!field && name!=='foot';
  const rosters = [0,1].map(side => {
    if(field) return [...field];
    if(name==='combined') return side ? ['spear','pike','crossbow','lightHorse'] : ['sword','spear','archer','knight'];
    return Array(4).fill(pairs[name][side]);
  });
  const armies = rosters.map((roster,side)=>({
    roster,quality:'regular',
    size:name==='mass'?1.25:!field && variant%2 ? side?1.25:.75 : 1
  }));
  const before = createCustom({
    seed:'Astra field '+variant,armies,style:'aggressive',landscape:variant%2?'dry-ridge':'dry-plain',
    front:'close',rules:'coordinated',difficulty:name==='foot'?'recruit':'captain',fog:false,objective:'battle',
    seconds:360,observer,campaign:false,retinue:observer
  });
  before.astra = true;
  const orders = {};
  if(!observer) before.units = before.units.filter(u=>u.type!=='guard');
  if(field) return {before,orders,observer};
  const count = name==='combined'?4:name==='dense'?2:1;
  before.units = before.units.filter(u=>u.id%100<count||(name==='rout'&&u.id===1));
  const shift = variant%2?6:0;
  for(const u of before.units) {
    // Keep a reserve on the field: if the last friendly regiment routs,
    // victory ends playback on the very tick the flight starts.
    if(name==='rout'&&u.id===1) {
      Object.assign(u,{x:220,y:290,a:0});
      orders[u.id]={kind:'hold',path:[]};
      continue;
    }
    const i = u.id%100, red = !!u.side, target = red?i:100+i;
    const row = (i-(count-1)/2);
    const distance = name==='dense'||name==='redirect'?110:
      name==='shields'?50:name==='volley'?54:name==='combined'?[27,27,52,39][i]:E.types[pairs[name][0]].horse?36:14;
    u.x = 500+(red?1:-1)*distance;
    u.y = 450+row*(name==='dense'?21:38)+(red?shift:0);
    u.a = red?Math.PI:0;
    const spec = E.types[u.type];
    orders[u.id] = at(spec.range?'shoot':spec.horse?'charge':'attack',target);
    if(red&&['pikes','spears','infantry'].includes(name)) orders[u.id] = {kind:'brace',path:[]};
    if(name==='rout'&&!red) Object.assign(u,{morale:19,cohesion:42,fatigue:63});
    if(name==='shields')u.initial=u.n=100;
    if(name==='dense') {
      u.form = red?'block':'shield';
      u.cols = E.forms[u.form].cols;
      orders[u.id] = red ? {kind:'hold',path:[]} : move(470,u.y-row*8);
    }
    if(name==='redirect') {
      orders[u.id] = red ? {kind:'hold',path:[]} :
        {...move(470,u.y),stages:[{...move(405,u.y+64),when:'time',seconds:10}]};
    }
  }
  return {before,orders,observer};
}
