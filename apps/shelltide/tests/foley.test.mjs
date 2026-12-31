import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {cues} from '../foley.js'

test('foley | each cut fits its own PCM window, with silence and headroom',async()=>{
  const bank=await readFile(new URL('../assets/foley.wav',import.meta.url))
  assert.equal(bank.toString('ascii',0,4),'RIFF')
  assert.equal(bank.readUInt16LE(20),1)
  assert.equal(bank.readUInt16LE(22),1)
  assert.equal(bank.readUInt32LE(24),24000)
  assert.equal(bank.readUInt16LE(34),16)
  const first=bank.indexOf('data')+8
  const pcm=new Int16Array(bank.buffer,bank.byteOffset+first,(bank.length-first)/2)
  let prev=0
  for(const [name,[start,frames]] of Object.entries(cues)){
    assert.ok(start>=prev&&start+frames<=pcm.length&&frames>790,name)
    assert.ok(pcm.subarray(prev,start).every(v=>!v),name)
    let peak=0
    for(let j=start;j<start+frames;j++)peak=Math.max(peak,Math.abs(pcm[j]))
    assert.ok(peak>3600&&peak<31100,name)
    prev=start+frames
  }
  assert.ok(pcm.length-prev>=900)
  assert.equal(Object.keys(cues).length,38)
})

test('foley | every requested sample is present, including the two casts',async()=>{
  const src=await readFile(new URL('../soundstage.js',import.meta.url),'utf8')
  for(const key of Object.keys(cues))assert.ok(src.includes("'"+key+"'"),key)
  for(const [,name] of src.matchAll(/play\('([A-Za-z]+)'/g))assert.ok(cues[name],name)
  const cache=await readFile(new URL('../sw.js',import.meta.url),'utf8')
  for(const resource of ['assets/foley.wav','foley.js','soundstage.js'])assert.ok(cache.includes("'./"+resource+"'"))
})
