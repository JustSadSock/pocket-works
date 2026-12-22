import {test} from 'node:test';
import assert from 'node:assert/strict';
import {battleEpisodes,episodeFrame} from './turning-point.js';

const unit={id:0,side:0,n:80,x:0,y:0,order:{kind:'hold'}};
const snapshot=(round,changes={})=>({round,time:(round-1)*30,units:[{...unit,...changes}]});
test('new rout ranks above attrition and continued orders stay distinct',()=>{
 const history=[{before:snapshot(1),orders:{0:{kind:'advance'}}},{before:snapshot(2,{n:55})}];
 const before=structuredClone(history);
 const [rout,loss]=battleEpisodes(history,snapshot(3,{n:54,rout:true}));
 assert.deepEqual([rout.index,rout.event,rout.issued,rout.order.kind],[1,'rout',false,'hold']);
 assert.deepEqual([loss.loss,loss.issued,loss.order.kind],[25,true,'advance']);
 assert.deepEqual(history,before);
});
test('ignore enemy changes, missing snapshots and quiet turns',()=>{
 const start=snapshot(1),end=snapshot(2);
 start.units.push({...unit,side:1,id:1});
 end.units.push({...unit,side:1,id:1,n:0});
 assert.deepEqual(battleEpisodes([{before:start}],end),[]);
 assert.deepEqual(battleEpisodes([{before:start},{}],snapshot(3,{n:10})),[]);
});
test('verify the endpoint before reporting arrival',()=>{
 const history=[{before:snapshot(1),orders:{0:{kind:'move',path:[{x:40,y:0}]}}}];
 const end=snapshot(2,{order:{kind:'move',path:[]},x:10});
 assert.deepEqual(battleEpisodes(history,end),[]);
 end.units[0].x=40;
 assert.equal(battleEpisodes(history,end)[0].event,'arrival');
});
test('replay starts before the selected change even with uneven frame times',()=>{
 const frames=[30,31,35,38,39,44].map(time=>({time,units:[{...unit,n:time>=38?78:80,rout:time===44}]}));
 assert.equal(episodeFrame(frames,{u:unit,event:'rout'}),4);
 assert.equal(episodeFrame(frames,{u:unit,event:'loss'}),1);
 assert.equal(episodeFrame(frames,{u:unit,event:'out'}),0);
});
