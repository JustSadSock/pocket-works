import test from 'node:test';
import assert from 'node:assert/strict';
import {create,step,actions,help} from '../game.js';
import {locations} from '../levels.js';
import {routes} from './routes.js';

const keys='lrudaxLRUDAX';
const commands=['left','right','up','down','act','alt'];
const tile=(s,p)=>s.map[p.y][p.x];

function check(s) {
  assert.equal(s.players.length,2);
  const homes=s.players.map(p=>p.house).filter(h=>h!==-1).concat(s.houses.map(h=>h.id));
  assert.deepEqual(homes.sort(),[0,1], 'exactly two persistent homes');
  assert.equal(s.map.join('').split('*').length-1,s.pearls);
  const cells=new Set();
  for(const p of [...s.players,...s.enemies]){
    assert.ok(!' #L'.includes(tile(s,p)), 'occupied cells must be traversable');
    assert.ok(!cells.has(p.x+16*p.y), 'no two characters on one tile');
    cells.add(p.x+16*p.y);
  }
  for(const p of s.players){
    if(tile(s,p)==='~') assert.ok(s.houses.some(h=>p.x===h.x&&p.y===h.y),'a bridge supports every crossing');
    if(tile(s,p)===':') assert.equal(p.house,-1);
  }
}

function replay(start,path,record) {
  let s=start;
  for(const c of path) {
    const k=keys.indexOf(c), i=Number(k>5), command=commands[k%6];
    assert.ok(k>=0);
    if(k%6>=4) assert.ok(actions(s,i)[command], 'every interaction has a prompt');
    const snapshot=JSON.stringify(s);
    const next=step(s,i,command);
    assert.notEqual(s,next,'rejected command '+c+' at '+s.turn);
    assert.equal(JSON.stringify(s),snapshot,'undo history is immutable');
    check(next);
    record?.(next,i);
    s=next;
  }
  return s;
}

test('campaign is complete with unique titles and geometry',()=>{
  assert.equal(locations.length,96);
  assert.equal(routes.length,locations.length);
  for(const f of [v=>v.title,v=>v.rows.join('/')]) assert.equal(new Set(locations.map(f)).size,96);
});

for(let chapter=0;chapter<8;chapter++) {
  test('chapter '+(chapter+1)+' · two-seat full route including optional stars',t=>{
    const events=new Set(), inputs=[0,0];
    let stars=0;
    for(let j=0;j<12;j++) {
      const index=chapter*12+j;
      const s=create(index);
      assert.equal(s.won,false);
      assert.ok(s.title&&s.goal&&s.hint&&help(s));
      assert.ok(s.map.length>=5&&s.map.length<=10);
      assert.ok(s.map.every(row=>row.length===s.map[0].length&&row.length<=12));
      for(const c of s.map.join('')) assert.ok(' .#~=!:*+|oaAbB<>^v/\\LOX'.includes(c),c);
      check(s);
      if(s.lip) {
        const [x,y,dx,dy]=s.lip;
        assert.ok('=^v<>'.includes(s.map[y][x]));
        assert.equal(s.map[y+dy][x+dx],' ');
        assert.equal(s.map[y+2*dy][x+2*dx],'.');
      }
      const route=routes[index];
      assert.match(route,/[lrud]/);
      assert.match(route,/[LRUD]/);
      const finished=replay(s,route,(next,i)=>{inputs[i]++;events.add(next.event)});
      assert.equal(finished.won,true,s.title);
      assert.equal(finished.lip,null,s.title+' must cross by launch');
      assert.equal(finished.stitches,0);
      assert.equal(finished.lit.length,s.targets.length);
      assert.equal(finished.secret,s.map.join('').includes('+'));
      if(finished.secret) stars++;
      assert.ok(finished.enemies.every(e=>!['seal','bell','collector'].includes(e.kind)));
      assert.deepEqual(finished.players.map(p=>tile(finished,p)),['A','B']);
      assert.equal(step(finished,0,'left'),finished,'completion is terminal');
      const halves=Math.floor(route.length/2);
      const resumed=JSON.parse(JSON.stringify(replay(create(index),route.slice(0,halves))));
      assert.deepEqual(replay(resumed,route.slice(halves)),finished,'resume at mid-route');
    }
    t.diagnostic('inputs '+inputs.join('/')+', stars '+stars+', events '+[...events].join(', '));
  });
}

test('a companion can free a trapped player or protect a crossing with a roof',()=>{
  const trapped=replay(create(25),'UULAaruLu');
  assert.equal(trapped.players[0].stuck,true);
  assert.equal(step(trapped,0,'left'),trapped);
  assert.equal(actions(trapped,1).alt,'Выручить');
  const free=step(trapped,1,'alt');
  assert.equal(free.event,'rescue');
  assert.ok(!free.players[0].stuck);
  assert.equal(replay(free,'uullRRURUR').won,true);
  const shielded=replay(create(28),'UURRLLLULLA');
  assert.ok(shielded.houses.some(h=>tile(shielded,h)==='X'));
  assert.equal(replay(shielded,'Ruauu').players[0].stuck,false);
});

test('crossed homes, reverse-current anchor and final double bridge',()=>{
  const exchanged=replay(create(3),'LUUruux');
  assert.equal(exchanged.event,'swap');
  assert.deepEqual(exchanged.players.map(p=>p.house),[1,0]);
  const current=create(12);
  const anchored=step(current,0,'up');
  assert.equal(anchored.players[0].y,current.players[0].y-1);
  const free=step(step(anchored,1,'right'),1,'up');
  assert.ok(free.players[1].y<current.players[1].y-1);
  const delivered=replay(create(95),routes[95]);
  assert.deepEqual(delivered.houses.map(h=>tile(delivered,h)),['~','~']);
});

test('all available inputs at each route step keep invariants, idle player cannot win',t=>{
  let branches=0;
  for(let i=0;i<96;i++){
    const s=create(i);
    let at=s;
    for(const c of routes[i]){
      for(let seat=0;seat<2;seat++) {
        const prompts=actions(at,seat);
        for(const command of commands){
          const branch=step(at,seat,command);
          if(command==='act'||command==='alt') assert.equal(branch!==at,!!prompts[command]);
          check(branch);
          branches++;
        }
      }
      const k=keys.indexOf(c);
      at=step(at,Number(k>5),commands[k%6]);
    }
    // Can this witness be decomposed into two separate single-player runs?
    // Try both serial schedules, ignoring rejected commands just like a pad.
    // Intro boards 1, 2 and 6 deliberately teach one step at a time.
    const route=routes[i];
    const left=route.replace(/[A-Z]/g,''),right=route.replace(/[a-z]/g,'');
    if (i>=6) for (const path of [left+right,right+left]) {
      let grouped=s;
      for(const c of path) {
        const k=keys.indexOf(c);
        grouped=step(grouped,Number(k>5),commands[k%6]);
      }
      assert.equal(grouped.won,false,'serial witness for '+s.title);
    }
    assert.equal(step(s,2,'left'),s);
    assert.equal(step(s,0,'bad'),s);
    for(let slot=0;slot<2;slot++) {
      let t=s;
      for(const c of routes[i]) t=step(t,slot,commands[keys.indexOf(c)%6]);
      assert.ok(!t.won);
    }
  }
  t.diagnostic(branches+' alternate one-step inputs checked');
});

test('no single handoff can clear the three narrow crossings',t=>{
  // Exhaust both input orders, including moves that were never in the witnesses.
  // These boards have static hazards, no timed patrols or launch pads. Position,
  // carried / placed houses, pickups, nets and enemies determine all transitions.
  const serial=[[7,'ruuaruuluLLUURUURURR'],[11,'uurauuruurrrURAUUULLLLUU'],[31,'LULLUUUULUUurrrrururuuuur']];
  for (const [number,exploit] of serial) {
    const seed=create(number-1);
    assert.equal(seed.lip,null);
    assert.ok(seed.enemies.every(e=>['urchin','eel'].includes(e.kind)));
    const replayed=[...exploit].reduce((s,c)=>{
      const k=keys.indexOf(c);
      return step(s,+(k>5),commands[k%6]);
    },seed);
    assert.ok(!replayed.won);
    const key=(s,i)=>JSON.stringify([i,s.players,s.houses,s.map,s.enemies]);
    for (let lead=0;lead<2;lead++){
      const queue=[[seed,lead]];
      const seen=new Set([key(seed,lead)]);
      function add(s,i){
        const k=key(s,i);
        if(!seen.has(k)){seen.add(k);queue.push([s,i]);}
      }
      for (const [s,i] of queue) {
        assert.ok(!s.won,'serial solution on board '+number);
        // The first actor cannot be moved by the second. A useful single
        // handoff must therefore occur while the first is on the right pier.
        if (i===lead && tile(s,s.players[i])==='AB'[i]) add(s,1-i);
        for(const c of commands){
          const next=step(s,i,c);
          if(s!==next)add(next,i);
        }
      }
      t.diagnostic('pier '+number+', lead '+lead+' · '+seen.size+' states');
    }
  }
});
