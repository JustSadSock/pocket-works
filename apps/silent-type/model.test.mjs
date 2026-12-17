import {test} from 'node:test';
import assert from 'node:assert/strict';
import {jobs,matches,solutions,swap,validRow} from './model.mjs';
test('every sheet is initially unsolved and has exactly one solution',()=>{
 for(const j of jobs){assert.deepEqual(solutions(j),[j.answer],j.title);assert.ok(j.clues.some(c=>!matches(j.initial,c)));assert.ok(validRow(j,j.answer));}
});
test('swaps preserve the cast, input array and ignore invalid indices',()=>{
 const row=['A','B','V'];
 assert.deepEqual(swap(row,0,2),['V','B','A']);assert.deepEqual(row,['A','B','V']);
 for(const [a,b] of [[0,0],[-1,2],[0,3],[0,2.1]])assert.deepEqual(swap(row,a,b),row);
 assert.equal(validRow(jobs[0],['V','A','A']),false);
});
test('left, exact distance and adjacent are distinct constraints',()=>{
 const r=['A','B','V','G'];
 assert.equal(matches(r,['left','A','V']),true);
 assert.equal(matches(r,['next','A','V']),false);
 assert.equal(matches(r,['step','A','V',2]),true);
 assert.equal(matches(r,['step','V','A',2]),false);
 assert.equal(matches(r,['notnext','A','G']),true);
});
