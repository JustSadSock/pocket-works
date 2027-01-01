import assert from 'node:assert/strict';
import {assessPikoAwards} from '../pocketnet/piko-awards.mjs';
const state = {
  match:2,phase:'play',rev:5,
  seats:['a','b','c'].map(id=>({id,profile:{id:'user-'+id}})),
  game:{players:[{score:98},{score:0},{score:2,dream:{count:19}}],
    winner:-1,owner:0,bank:4,bankNo:8,pot:[1,2],turn:1,passed:[2]}
};
const next=structuredClone(state);
const ids=actor=>assessPikoAwards(state,next,actor).map(a=>[a.playerId,a.achievementId]);
next.game.players[2].dream.count=20;
assert.deepEqual(ids('a'),[]);
assert.deepEqual(ids('c'),[['c','piko.angler']]);
state.game.players[2].dream.count=89;
next.game.players[2].dream.count=90;
assert.deepEqual(ids('c'),[['c','piko.whale']]);
assert.deepEqual(assessPikoAwards(next,next,'c'),[]);
next.seats[2].guest=true;
assert.deepEqual(ids('c'),[]);
next.rev++;
next.effect={type:'set',index:1,power:-1};
Object.assign(next.game,{lastSize:4,owner:1,pot:[1,2,4,5,6,7]});
assert.deepEqual(ids('b'),[['b','piko.four']]);
assert.deepEqual(ids('a'),[]);
Object.assign(next.game,{bankNo:9,bank:0,owner:-1,pot:[]});
next.effect={type:'use',power:6,index:1};
assert.deepEqual(ids('b'),[]);
next.effect={type:'end',power:-1,index:1};
next.game.players[0].score=102;
next.phase='finished';
next.game.winner=0;
assert.deepEqual(ids('b'),[['a','piko.bank'],['a','piko.champion']]);
next.game.players[0].bot=true;
assert.deepEqual(ids('b'),[]);
console.log('Piko award transition checks passed.');
